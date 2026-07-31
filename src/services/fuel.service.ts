import type { Request } from "express";
import mongoose from "mongoose";
import { FuelStation } from "../models/fuelStation.model.js";
import { FuelCard } from "../models/fuelCard.model.js";
import { FuelEntry } from "../models/fuelEntry.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import { NotFoundError, ConflictError, ValidationAppError } from "../utils/AppError.js";
import { writeAudit } from "./audit.service.js";
import { parsePagination, buildPaginationMeta } from "../helpers/pagination.helper.js";
import { reverseGeocode } from "./location.service.js";
import { sendEmail } from "../helpers/email.helper.js";
import * as whatsapp from "../whatsapp/aisensy.service.js";
import { env } from "../config/env.js";

type Actor = { id?: string; requestId?: string; ip?: string };

async function alertLow(subject: string, html: string, phone?: string) {
  if (env.adminEmail) {
    try {
      await sendEmail({ to: env.adminEmail, subject, html });
    } catch {
      /* ignore */
    }
  }
  if (phone) await whatsapp.sendReminder(phone, subject);
}

// ——— Stations ———
export async function listStations(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.q) {
    const q = new RegExp(String(req.query.q), "i");
    filter.$or = [{ name: q }, { code: q }, { gstNumber: q }];
  }
  const [items, total] = await Promise.all([
    FuelStation.find(filter).sort(sort).skip(skip).limit(limit),
    FuelStation.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function createStation(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  if (data.lat && data.lng && !data.geoAddress) {
    try {
      const rev = await reverseGeocode(Number(data.lat), Number(data.lng));
      if (rev) data.geoAddress = rev.formatted;
    } catch {
      /* optional */
    }
  }
  const station = await FuelStation.create({ ...data, organizationId });
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fuel",
    entityType: "fuel_station",
    entityId: station._id.toString(),
    action: "create",
    after: station.toObject(),
  });
  return station;
}

export async function updateStation(
  id: string,
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const station = await FuelStation.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $set: data },
    { new: true },
  );
  if (!station) throw new NotFoundError("Fuel station not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fuel",
    entityType: "fuel_station",
    entityId: id,
    action: "update",
    after: station.toObject(),
  });
  return station;
}

// ——— Cards ———
export async function listCards(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) filter.cardNumber = new RegExp(String(req.query.q), "i");
  const [items, total] = await Promise.all([
    FuelCard.find(filter)
      .populate("vehicleId", "registrationNumber")
      .populate("driverId", "name")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    FuelCard.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function createCard(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  try {
    const card = await FuelCard.create({ ...data, organizationId });
    await writeAudit({
      organizationId,
      actorId: actor.id,
      module: "fuel",
      entityType: "fuel_card",
      entityId: card._id.toString(),
      action: "create",
      after: card.toObject(),
    });
    return card;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ConflictError("Card number already exists");
    throw err;
  }
}

export async function updateCard(
  id: string,
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const card = await FuelCard.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $set: data },
    { new: true },
  );
  if (!card) throw new NotFoundError("Fuel card not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fuel",
    entityType: "fuel_card",
    entityId: id,
    action: "update",
  });
  return card;
}

// ——— Entries ———
export async function listEntries(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.vehicleId) filter.vehicleId = req.query.vehicleId;
  if (req.query.driverId) filter.driverId = req.query.driverId;
  if (req.query.branchId) filter.branchId = req.query.branchId;
  if (req.query.alerts === "1") {
    filter.$or = [
      { "flags.theftSuspected": true },
      { "flags.abnormal": true },
      { "flags.mileageDrop": true },
      { "flags.duplicate": true },
    ];
  }
  const [items, total] = await Promise.all([
    FuelEntry.find(filter)
      .populate("vehicleId", "registrationNumber")
      .populate("driverId", "name mobile")
      .populate("fuelStationId", "name")
      .populate("fuelCardId", "cardNumber")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    FuelEntry.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function createEntry(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  const vehicleId = String(data.vehicleId || "");
  const vehicle = await Vehicle.findOne({ _id: vehicleId, organizationId, deletedAt: null });
  if (!vehicle) throw new NotFoundError("Vehicle not found");

  const currentOdo = Number(data.currentOdometerKm);
  const previousOdo =
    data.previousOdometerKm != null ? Number(data.previousOdometerKm) : Number(vehicle.odometerKm || 0);
  if (currentOdo < previousOdo) {
    throw new ValidationAppError("Current odometer cannot be less than previous");
  }

  const litres = Number(data.litres);
  const rate = Number(data.rate);
  const amount = data.amount != null ? Number(data.amount) : litres * rate;
  const distance = currentOdo - previousOdo;
  const mileage = litres > 0 && distance > 0 ? Number((distance / litres).toFixed(2)) : null;

  let address = data.address as string | undefined;
  let city = data.city as string | undefined;
  let state = data.state as string | undefined;
  if (data.lat && data.lng && !address) {
    try {
      const rev = await reverseGeocode(Number(data.lat), Number(data.lng));
      if (rev) {
        address = rev.formatted;
        city = rev.city;
        state = rev.state;
      }
    } catch {
      /* optional */
    }
  }

  // Smart validation
  const flags = { mileageDrop: false, theftSuspected: false, duplicate: false, abnormal: false };
  const alertNotes: string[] = [];

  const since = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const dup = await FuelEntry.findOne({
    organizationId,
    vehicleId,
    deletedAt: null,
    filledAt: { $gte: since },
    litres,
    amount,
  });
  if (dup) {
    flags.duplicate = true;
    alertNotes.push("Possible duplicate entry within 2 hours");
  }

  const lastEntries = await FuelEntry.find({
    organizationId,
    vehicleId,
    deletedAt: null,
    mileageKmPerLitre: { $gt: 0 },
  })
    .sort({ filledAt: -1 })
    .limit(5);
  const avg =
    lastEntries.length > 0
      ? lastEntries.reduce((s, e) => s + Number(e.mileageKmPerLitre || 0), 0) / lastEntries.length
      : null;

  if (mileage != null && avg != null) {
    if (mileage < avg * 0.65) {
      flags.mileageDrop = true;
      flags.abnormal = true;
      alertNotes.push(`Mileage drop: ${mileage} vs avg ${avg.toFixed(2)} km/l`);
    }
    if (mileage < avg * 0.45 && litres > 20) {
      flags.theftSuspected = true;
      alertNotes.push("Suspected fuel theft / abnormal consumption");
    }
  }
  if (litres > 400) {
    flags.abnormal = true;
    alertNotes.push("Abnormally high litres filled");
  }

  const entry = await FuelEntry.create({
    ...data,
    organizationId,
    litres,
    rate,
    amount,
    previousOdometerKm: previousOdo,
    currentOdometerKm: currentOdo,
    mileageKmPerLitre: mileage,
    address,
    city,
    state,
    flags,
    alertNotes,
    filledAt: data.filledAt ? new Date(String(data.filledAt)) : new Date(),
  } as never);

  await Vehicle.findByIdAndUpdate(vehicleId, { $set: { odometerKm: currentOdo } });

  if (data.fuelCardId) {
    await FuelCard.findOneAndUpdate(
      { _id: data.fuelCardId, organizationId },
      { $inc: { balance: -amount } },
    );
  }

  if (flags.theftSuspected || flags.abnormal) {
    await alertLow(
      `Fuel alert — ${vehicle.registrationNumber}`,
      `<p>${alertNotes.join("<br/>")}</p><p>Litres: ${litres}, Mileage: ${mileage}</p>`,
    );
  }

  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fuel",
    entityType: "fuel_entry",
    entityId: String((entry as { _id: unknown })._id),
    action: "create",
    after: (entry as { toObject: () => unknown }).toObject(),
  });
  return entry;
}

export async function fuelDashboard(organizationId: string) {
  const orgOid = new mongoose.Types.ObjectId(organizationId);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [mtd, alerts, byVehicle, monthly] = await Promise.all([
    FuelEntry.aggregate([
      { $match: { organizationId: orgOid, deletedAt: null, filledAt: { $gte: monthStart } } },
      {
        $group: {
          _id: null,
          litres: { $sum: "$litres" },
          amount: { $sum: "$amount" },
          count: { $sum: 1 },
          avgMileage: { $avg: "$mileageKmPerLitre" },
        },
      },
    ]),
    FuelEntry.countDocuments({
      organizationId,
      deletedAt: null,
      $or: [{ "flags.theftSuspected": true }, { "flags.abnormal": true }],
    }),
    FuelEntry.aggregate([
      { $match: { organizationId: orgOid, deletedAt: null, filledAt: { $gte: monthStart } } },
      {
        $group: {
          _id: "$vehicleId",
          litres: { $sum: "$litres" },
          amount: { $sum: "$amount" },
          avgMileage: { $avg: "$mileageKmPerLitre" },
        },
      },
      { $sort: { litres: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "vehicles",
          localField: "_id",
          foreignField: "_id",
          as: "vehicle",
        },
      },
    ]),
    FuelEntry.aggregate([
      { $match: { organizationId: orgOid, deletedAt: null } },
      {
        $group: {
          _id: { y: { $year: "$filledAt" }, m: { $month: "$filledAt" } },
          litres: { $sum: "$litres" },
          amount: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.y": 1, "_id.m": 1 } },
      { $limit: 12 },
    ]),
  ]);

  const stats = mtd[0] || { litres: 0, amount: 0, count: 0, avgMileage: 0 };
  const mileages = byVehicle
    .map((v) => ({
      vehicleId: v._id,
      registrationNumber: v.vehicle?.[0]?.registrationNumber || "—",
      litres: v.litres,
      amount: v.amount,
      avgMileage: v.avgMileage,
    }))
    .filter((v) => v.avgMileage);

  const best = [...mileages].sort((a, b) => (b.avgMileage || 0) - (a.avgMileage || 0))[0];
  const worst = [...mileages].sort((a, b) => (a.avgMileage || 0) - (b.avgMileage || 0))[0];

  return {
    mtdLitres: stats.litres,
    mtdAmount: stats.amount,
    mtdEntries: stats.count,
    averageMileage: Number(Number(stats.avgMileage || 0).toFixed(2)),
    bestMileage: best,
    worstMileage: worst,
    alerts,
    byVehicle: mileages,
    monthlyTrend: monthly.map((m) => ({
      label: `${m._id.y}-${String(m._id.m).padStart(2, "0")}`,
      litres: m.litres,
      amount: m.amount,
    })),
  };
}

export async function fuelAnalytics(organizationId: string, groupBy: "vehicle" | "driver" | "branch" = "vehicle") {
  const orgOid = new mongoose.Types.ObjectId(organizationId);
  const field =
    groupBy === "driver" ? "$driverId" : groupBy === "branch" ? "$branchId" : "$vehicleId";
  const rows = await FuelEntry.aggregate([
    { $match: { organizationId: orgOid, deletedAt: null } },
    {
      $group: {
        _id: field,
        litres: { $sum: "$litres" },
        amount: { $sum: "$amount" },
        avgMileage: { $avg: "$mileageKmPerLitre" },
        count: { $sum: 1 },
      },
    },
    { $sort: { litres: -1 } },
    { $limit: 50 },
  ]);
  return { groupBy, rows };
}
