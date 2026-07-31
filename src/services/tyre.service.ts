import type { Request } from "express";
import { Tyre } from "../models/tyre.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import { NotFoundError, ConflictError } from "../utils/AppError.js";
import { writeAudit } from "./audit.service.js";
import { parsePagination, buildPaginationMeta } from "../helpers/pagination.helper.js";

type Actor = { id?: string; requestId?: string; ip?: string };

function healthFromKm(kmRun: number, expectedLifeKm: number, retreadCount: number) {
  const base = Math.max(0, 100 - (kmRun / Math.max(expectedLifeKm, 1)) * 100);
  return Math.max(0, Math.min(100, Math.round(base - retreadCount * 5)));
}

export async function listTyres(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.vehicleId) filter.currentVehicleId = req.query.vehicleId;
  if (req.query.q) {
    const q = new RegExp(String(req.query.q), "i");
    filter.$or = [{ tyreNumber: q }, { brand: q }, { size: q }, { pattern: q }];
  }
  const [items, total] = await Promise.all([
    Tyre.find(filter)
      .populate("currentVehicleId", "registrationNumber")
      .populate("branchId", "name code")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Tyre.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getTyre(id: string, organizationId: string) {
  const tyre = await Tyre.findOne({ _id: id, organizationId, deletedAt: null })
    .populate("currentVehicleId", "registrationNumber")
    .populate("branchId", "name code");
  if (!tyre) throw new NotFoundError("Tyre not found");
  return tyre;
}

export async function createTyre(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  try {
    const expectedLifeKm = Number(data.expectedLifeKm || 80000);
    const kmRun = Number(data.kmRun || 0);
    const tyre = await Tyre.create({
      ...data,
      organizationId,
      healthScore: healthFromKm(kmRun, expectedLifeKm, Number(data.retreadCount || 0)),
      history: [
        {
          type: "mount",
          notes: "Tyre onboarded",
          by: actor.id,
          at: new Date(),
          cost: data.cost,
        },
      ],
    });
    await writeAudit({
      organizationId,
      actorId: actor.id,
      module: "tyre",
      entityType: "tyre",
      entityId: tyre._id.toString(),
      action: "create",
      after: tyre.toObject(),
    });
    return tyre;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ConflictError("Tyre number already exists");
    throw err;
  }
}

export async function updateTyre(
  id: string,
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const before = await Tyre.findOne({ _id: id, organizationId, deletedAt: null });
  if (!before) throw new NotFoundError("Tyre not found");
  if (data.kmRun != null || data.expectedLifeKm != null || data.retreadCount != null) {
    data.healthScore = healthFromKm(
      Number(data.kmRun ?? before.kmRun),
      Number(data.expectedLifeKm ?? before.expectedLifeKm),
      Number(data.retreadCount ?? before.retreadCount),
    );
  }
  const tyre = await Tyre.findByIdAndUpdate(id, { $set: data }, { new: true });
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "tyre",
    entityType: "tyre",
    entityId: id,
    action: "update",
    before: before.toObject(),
    after: tyre?.toObject(),
  });
  return tyre;
}

export async function recordEvent(
  id: string,
  organizationId: string,
  event: {
    type: "mount" | "rotation" | "replacement" | "retread" | "repair" | "scrap" | "inspect";
    fromPosition?: string;
    toPosition?: string;
    vehicleId?: string;
    odometerKm?: number;
    cost?: number;
    notes?: string;
    photos?: { url: string; publicId?: string }[];
  },
  actor: Actor,
) {
  const tyre = await Tyre.findOne({ _id: id, organizationId, deletedAt: null });
  if (!tyre) throw new NotFoundError("Tyre not found");

  tyre.history.push({
    ...event,
    by: actor.id as never,
    at: new Date(),
  } as never);

  if (event.type === "rotation" || event.type === "mount" || event.type === "replacement") {
    if (event.toPosition) tyre.currentPosition = event.toPosition as typeof tyre.currentPosition;
    if (event.vehicleId) {
      tyre.currentVehicleId = event.vehicleId as never;
      tyre.status = "fitted";
    }
  }
  if (event.type === "retread") {
    tyre.retreadCount += 1;
    tyre.status = "retreading";
  }
  if (event.type === "repair") tyre.status = "repair";
  if (event.type === "scrap") {
    tyre.status = "scrapped";
    tyre.currentPosition = "scrap";
    tyre.currentVehicleId = undefined;
  }
  if (event.odometerKm != null && tyre.kmRun < event.odometerKm) {
    // incremental life tracking when fitted
  }
  tyre.healthScore = healthFromKm(tyre.kmRun, tyre.expectedLifeKm || 80000, tyre.retreadCount);
  await tyre.save();

  if (event.vehicleId && (event.type === "replacement" || event.type === "mount")) {
    await Vehicle.findByIdAndUpdate(event.vehicleId, {
      $push: {
        // no embedded tyre history on vehicle — audit covers it
      },
    }).catch(() => undefined);
  }

  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "tyre",
    entityType: "tyre_event",
    entityId: id,
    action: event.type,
    after: event,
  });
  return tyre;
}

export async function tyreDashboard(organizationId: string) {
  const [total, fitted, stock, scrapped, lowHealth] = await Promise.all([
    Tyre.countDocuments({ organizationId, deletedAt: null }),
    Tyre.countDocuments({ organizationId, deletedAt: null, status: "fitted" }),
    Tyre.countDocuments({ organizationId, deletedAt: null, status: "in_stock" }),
    Tyre.countDocuments({ organizationId, deletedAt: null, status: "scrapped" }),
    Tyre.countDocuments({ organizationId, deletedAt: null, healthScore: { $lte: 40 } }),
  ]);
  const costAgg = await Tyre.aggregate([
    { $match: { organizationId: new (await import("mongoose")).default.Types.ObjectId(organizationId), deletedAt: null } },
    { $group: { _id: null, totalCost: { $sum: "$cost" }, avgHealth: { $avg: "$healthScore" } } },
  ]);
  return {
    total,
    fitted,
    stock,
    scrapped,
    lowHealth,
    totalCost: costAgg[0]?.totalCost || 0,
    avgHealth: Number((costAgg[0]?.avgHealth || 0).toFixed?.(1) ?? 0),
  };
}
