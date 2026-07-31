import type { Request } from "express";
import { Driver } from "../models/driver.model.js";
import { Trip } from "../models/trip.model.js";
import { NotFoundError, ConflictError } from "../utils/AppError.js";
import { writeAudit } from "./audit.service.js";
import { parsePagination, buildPaginationMeta } from "../helpers/pagination.helper.js";

type Actor = { id?: string; requestId?: string; ip?: string };

export async function listDrivers(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.branchId) filter.currentBranchId = req.query.branchId;
  if (req.query.q) {
    const q = new RegExp(String(req.query.q), "i");
    filter.$or = [
      { name: q },
      { employeeId: q },
      { mobile: q },
      { licenseNumber: q },
      { email: q },
    ];
  }
  const [items, total] = await Promise.all([
    Driver.find(filter)
      .populate("currentBranchId", "name code")
      .populate("assignedVehicleId", "registrationNumber status")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Driver.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getDriver(id: string, organizationId: string) {
  const driver = await Driver.findOne({ _id: id, organizationId, deletedAt: null })
    .populate("currentBranchId", "name code")
    .populate("assignedVehicleId", "registrationNumber status brand model");
  if (!driver) throw new NotFoundError("Driver not found");
  return driver;
}

export async function createDriver(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  try {
    const driver = await Driver.create({ ...data, organizationId });
    await writeAudit({
      organizationId,
      actorId: actor.id,
      module: "driver",
      entityType: "driver",
      entityId: driver._id.toString(),
      action: "create",
      after: driver.toObject(),
      ip: actor.ip,
      requestId: actor.requestId,
    });
    return driver;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      throw new ConflictError("Driver with same employee ID or license already exists");
    }
    throw err;
  }
}

export async function updateDriver(
  id: string,
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const before = await Driver.findOne({ _id: id, organizationId, deletedAt: null });
  if (!before) throw new NotFoundError("Driver not found");
  const driver = await Driver.findByIdAndUpdate(id, { $set: data }, { new: true });
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "driver",
    entityType: "driver",
    entityId: id,
    action: "update",
    before: before.toObject(),
    after: driver?.toObject(),
    ip: actor.ip,
    requestId: actor.requestId,
  });
  return driver;
}

export async function softDeleteDriver(id: string, organizationId: string, actor: Actor) {
  const driver = await Driver.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $set: { deletedAt: new Date(), status: "inactive" } },
    { new: true },
  );
  if (!driver) throw new NotFoundError("Driver not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "driver",
    entityType: "driver",
    entityId: id,
    action: "delete",
  });
  return driver;
}

export async function addDocument(
  id: string,
  organizationId: string,
  doc: Record<string, unknown>,
  actor: Actor,
) {
  const driver = await Driver.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $push: { documents: { ...doc, uploadedBy: actor.id } } },
    { new: true },
  );
  if (!driver) throw new NotFoundError("Driver not found");
  return driver;
}

export async function deleteDocument(id: string, organizationId: string, docId: string) {
  const driver = await Driver.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $pull: { documents: { _id: docId } } },
    { new: true },
  );
  if (!driver) throw new NotFoundError("Driver not found");
  return driver;
}

export async function driverDashboard(id: string, organizationId: string) {
  const driver = await getDriver(id, organizationId);
  const [assigned, completed, upcomingExpiry] = await Promise.all([
    Trip.countDocuments({
      organizationId,
      driverId: id,
      status: { $in: ["assigned", "started", "en_route", "delayed"] },
      deletedAt: null,
    }),
    Trip.countDocuments({ organizationId, driverId: id, status: "completed", deletedAt: null }),
    driver.licenseExpiry
      ? Math.ceil((new Date(driver.licenseExpiry).getTime() - Date.now()) / 86400000)
      : null,
  ]);
  const recentTrips = await Trip.find({ organizationId, driverId: id, deletedAt: null })
    .sort({ createdAt: -1 })
    .limit(10)
    .populate("vehicleId", "registrationNumber");

  return {
    driver,
    stats: {
      assignedTrips: assigned,
      completedTrips: completed,
      licenseExpiryDays: upcomingExpiry,
      performanceScore: driver.performanceScore,
      violationCount: driver.violationCount,
      status: driver.status,
      attendanceToday: driver.status === "leave" ? "on_leave" : "present",
    },
    recentTrips,
    documents: driver.documents,
    timeline: recentTrips.map((t) => ({
      id: t._id,
      title: `${t.tripNumber} · ${t.status}`,
      at: t.updatedAt || t.createdAt,
    })),
  };
}

export async function listAvailableDrivers(organizationId: string, branchId?: string) {
  const filter: Record<string, unknown> = {
    organizationId,
    deletedAt: null,
    status: "available",
  };
  if (branchId) filter.currentBranchId = branchId;
  return Driver.find(filter).select("name mobile employeeId licenseNumber currentBranchId status");
}
