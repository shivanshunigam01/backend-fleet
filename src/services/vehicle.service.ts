import type { Request } from "express";
import { Vehicle } from "../models/vehicle.model.js";
import { VehicleTransfer } from "../models/vehicleTransfer.model.js";
import { VehicleVerification } from "../models/vehicleVerification.model.js";
import { LocationHistory } from "../models/locationHistory.model.js";
import { AuditLog } from "../models/auditLog.model.js";
import { NotFoundError, ConflictError, ValidationAppError } from "../utils/AppError.js";
import { writeAudit } from "./audit.service.js";
import { parsePagination, buildPaginationMeta } from "../helpers/pagination.helper.js";
import { reverseGeocode } from "./location.service.js";

type Actor = { id?: string; requestId?: string; ip?: string };

function daysUntil(date?: Date | null) {
  if (!date) return null;
  return Math.ceil((new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

export function computeHealthScore(vehicle: {
  insuranceExpiry?: Date | null;
  fitnessExpiry?: Date | null;
  permitExpiry?: Date | null;
  pucExpiry?: Date | null;
  status?: string;
}) {
  let score = 100;
  const checks = [
    vehicle.insuranceExpiry,
    vehicle.fitnessExpiry,
    vehicle.permitExpiry,
    vehicle.pucExpiry,
  ];
  for (const d of checks) {
    const days = daysUntil(d);
    if (days === null) score -= 5;
    else if (days < 0) score -= 25;
    else if (days <= 15) score -= 15;
    else if (days <= 30) score -= 8;
  }
  if (vehicle.status === "breakdown") score -= 20;
  if (vehicle.status === "maintenance") score -= 10;
  return Math.max(0, Math.min(100, score));
}

export async function listVehicles(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.branchId) filter.currentBranchId = req.query.branchId;
  if (req.query.vehicleType) filter.vehicleType = req.query.vehicleType;
  if (req.query.fuelType) filter.fuelType = req.query.fuelType;
  if (req.query.vendor) filter.vendor = new RegExp(String(req.query.vendor), "i");
  if (req.query.driverId) filter.assignedDriverId = req.query.driverId;
  if (req.query.expiry === "soon") {
    const in30 = new Date(Date.now() + 30 * 86400000);
    filter.$or = [
      { insuranceExpiry: { $lte: in30 } },
      { fitnessExpiry: { $lte: in30 } },
      { permitExpiry: { $lte: in30 } },
      { pucExpiry: { $lte: in30 } },
    ];
  }
  if (req.query.q) {
    const q = new RegExp(String(req.query.q), "i");
    filter.$or = [
      { registrationNumber: q },
      { vehicleNumber: q },
      { brand: q },
      { model: q },
      { vin: q },
      { chassisNumber: q },
      { gpsDeviceId: q },
    ];
  }

  const [items, total] = await Promise.all([
    Vehicle.find(filter)
      .populate("currentBranchId", "name code")
      .populate("assignedDriverId", "name mobile employeeId")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Vehicle.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getVehicle(id: string, organizationId: string) {
  const vehicle = await Vehicle.findOne({ _id: id, organizationId, deletedAt: null })
    .populate("currentBranchId", "name code")
    .populate("homeBranchId", "name code")
    .populate("assignedDriverId", "name mobile employeeId status");
  if (!vehicle) throw new NotFoundError("Vehicle not found");
  return vehicle;
}

export async function createVehicle(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  try {
    const healthScore = computeHealthScore(data as never);
    const vehicle = await Vehicle.create({ ...data, organizationId, healthScore });
    await writeAudit({
      organizationId,
      actorId: actor.id,
      module: "fleet",
      entityType: "vehicle",
      entityId: vehicle._id.toString(),
      action: "create",
      after: vehicle.toObject(),
      ip: actor.ip,
      requestId: actor.requestId,
    });
    return vehicle;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      throw new ConflictError("Registration number already exists");
    }
    throw err;
  }
}

export async function updateVehicle(
  id: string,
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const before = await Vehicle.findOne({ _id: id, organizationId, deletedAt: null });
  if (!before) throw new NotFoundError("Vehicle not found");
  const merged = { ...before.toObject(), ...data };
  data.healthScore = computeHealthScore(merged as never);
  const vehicle = await Vehicle.findByIdAndUpdate(id, { $set: data }, { new: true });
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fleet",
    entityType: "vehicle",
    entityId: id,
    action: "update",
    before: before.toObject(),
    after: vehicle?.toObject(),
    ip: actor.ip,
    requestId: actor.requestId,
  });
  return vehicle;
}

export async function softDeleteVehicle(id: string, organizationId: string, actor: Actor) {
  const vehicle = await Vehicle.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $set: { deletedAt: new Date(), status: "inactive" } },
    { new: true },
  );
  if (!vehicle) throw new NotFoundError("Vehicle not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fleet",
    entityType: "vehicle",
    entityId: id,
    action: "delete",
  });
  return vehicle;
}

export async function listAvailability(organizationId: string, branchId?: string) {
  const filter: Record<string, unknown> = {
    organizationId,
    deletedAt: null,
    status: "available",
  };
  if (branchId) filter.currentBranchId = branchId;
  return Vehicle.find(filter)
    .select("registrationNumber vehicleType brand model currentBranchId assignedDriverId status")
    .populate("currentBranchId", "name code");
}

export async function addDocument(
  id: string,
  organizationId: string,
  doc: Record<string, unknown>,
  actor: Actor,
) {
  const vehicle = await Vehicle.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $push: { documents: { ...doc, uploadedBy: actor.id } } },
    { new: true },
  );
  if (!vehicle) throw new NotFoundError("Vehicle not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fleet",
    entityType: "vehicle_document",
    entityId: id,
    action: "create",
    after: doc,
  });
  return vehicle;
}

export async function replaceDocument(
  id: string,
  organizationId: string,
  docId: string,
  doc: Record<string, unknown>,
  actor: Actor,
) {
  const vehicle = await Vehicle.findOne({ _id: id, organizationId, deletedAt: null });
  if (!vehicle) throw new NotFoundError("Vehicle not found");
  const existing = vehicle.documents.id(docId as never);
  if (!existing) throw new NotFoundError("Document not found");
  Object.assign(existing, doc, { uploadedBy: actor.id });
  await vehicle.save();
  return vehicle;
}

export async function deleteDocument(id: string, organizationId: string, docId: string, actor: Actor) {
  const vehicle = await Vehicle.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $pull: { documents: { _id: docId } } },
    { new: true },
  );
  if (!vehicle) throw new NotFoundError("Vehicle not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fleet",
    entityType: "vehicle_document",
    entityId: id,
    action: "delete",
    before: { docId },
  });
  return vehicle;
}

export async function requestTransfer(
  organizationId: string,
  data: {
    vehicleId: string;
    toBranchId: string;
    reason: string;
    remarks?: string;
  },
  actor: Actor,
) {
  const vehicle = await getVehicle(data.vehicleId, organizationId);
  const transfer = await VehicleTransfer.create({
    organizationId,
    vehicleId: data.vehicleId,
    fromBranchId: vehicle.currentBranchId,
    toBranchId: data.toBranchId,
    reason: data.reason,
    remarks: data.remarks,
    requestedBy: actor.id,
    status: "pending",
  });
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fleet",
    entityType: "vehicle_transfer",
    entityId: transfer._id.toString(),
    action: "create",
    after: transfer.toObject(),
  });
  return transfer;
}

export async function decideTransfer(
  transferId: string,
  organizationId: string,
  decision: "approved" | "rejected" | "completed" | "cancelled",
  actor: Actor,
  remarks?: string,
) {
  const transfer = await VehicleTransfer.findOne({ _id: transferId, organizationId });
  if (!transfer) throw new NotFoundError("Transfer not found");
  if (remarks) transfer.remarks = remarks;

  if (decision === "rejected" || decision === "cancelled") {
    transfer.status = decision;
    transfer.approvedBy = actor.id as never;
    transfer.approvedAt = new Date();
  } else if (decision === "approved" || decision === "completed") {
    transfer.status = "completed";
    transfer.approvedBy = actor.id as never;
    transfer.approvedAt = new Date();
    transfer.completedAt = new Date();
    await Vehicle.findOneAndUpdate(
      { _id: transfer.vehicleId, organizationId },
      { $set: { currentBranchId: transfer.toBranchId, homeBranchId: transfer.toBranchId } },
    );
  } else {
    throw new ValidationAppError("Invalid transfer decision");
  }

  await transfer.save();
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fleet",
    entityType: "vehicle_transfer",
    entityId: transferId,
    action: "update",
    after: transfer.toObject(),
  });
  return transfer;
}

export async function listTransfers(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId };
  if (req.query.vehicleId) filter.vehicleId = req.query.vehicleId;
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    VehicleTransfer.find(filter)
      .populate("vehicleId", "registrationNumber")
      .populate("fromBranchId", "name code")
      .populate("toBranchId", "name code")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    VehicleTransfer.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function createVerification(
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const vehicleId = String(data.vehicleId || "");
  await getVehicle(vehicleId, organizationId);
  const payload: Record<string, unknown> = {
    ...data,
    organizationId,
  };
  if (data.supervisorApproved) payload.supervisorId = actor.id;
  const verification = await VehicleVerification.create(payload as never);
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "fleet",
    entityType: "vehicle_verification",
    entityId: String((verification as { _id: unknown })._id),
    action: "create",
    after: (verification as { toObject: () => unknown }).toObject(),
  });
  return verification;
}

export async function listVerifications(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId };
  if (req.query.vehicleId) filter.vehicleId = req.query.vehicleId;
  const [items, total] = await Promise.all([
    VehicleVerification.find(filter)
      .populate("vehicleId", "registrationNumber")
      .populate("driverId", "name")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    VehicleVerification.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getTimeline(vehicleId: string, organizationId: string) {
  await getVehicle(vehicleId, organizationId);
  const [audits, transfers, verifications, locations] = await Promise.all([
    AuditLog.find({ organizationId, entityType: "vehicle", entityId: vehicleId })
      .sort({ createdAt: -1 })
      .limit(50),
    VehicleTransfer.find({ organizationId, vehicleId }).sort({ createdAt: -1 }).limit(20),
    VehicleVerification.find({ organizationId, vehicleId }).sort({ createdAt: -1 }).limit(20),
    LocationHistory.find({ organizationId, entityType: "vehicle", entityId: vehicleId })
      .sort({ recordedAt: -1 })
      .limit(30),
  ]);
  return { audits, transfers, verifications, locations };
}

export async function getHealth(organizationId: string) {
  const vehicles = await Vehicle.find({ organizationId, deletedAt: null }).select(
    "registrationNumber status healthScore insuranceExpiry fitnessExpiry permitExpiry pucExpiry brand model",
  );
  const alerts: Array<Record<string, unknown>> = [];
  for (const v of vehicles) {
    const score = computeHealthScore(v);
    if (v.healthScore !== score) {
      v.healthScore = score;
      await v.save();
    }
    for (const [key, label] of [
      ["insuranceExpiry", "Insurance"],
      ["fitnessExpiry", "Fitness"],
      ["permitExpiry", "Permit"],
      ["pucExpiry", "PUC"],
    ] as const) {
      const days = daysUntil(v[key] as Date | undefined);
      if (days !== null && days <= 30) {
        alerts.push({
          vehicleId: v._id,
          registrationNumber: v.registrationNumber,
          type: label,
          days,
          severity: days < 0 ? "critical" : days <= 15 ? "high" : "medium",
        });
      }
    }
  }
  return {
    vehicles: vehicles.sort((a, b) => (a.healthScore || 0) - (b.healthScore || 0)),
    alerts: alerts.sort((a, b) => Number(a.days) - Number(b.days)),
  };
}

export async function fleetDashboard(organizationId: string) {
  const mongoose = await import("mongoose");
  const orgOid = new mongoose.default.Types.ObjectId(organizationId);
  const in30 = new Date(Date.now() + 30 * 86400000);

  const [total, expiring, transfersPending, statusCounts] = await Promise.all([
    Vehicle.countDocuments({ organizationId, deletedAt: null }),
    Vehicle.countDocuments({
      organizationId,
      deletedAt: null,
      $or: [
        { insuranceExpiry: { $lte: in30 } },
        { fitnessExpiry: { $lte: in30 } },
        { permitExpiry: { $lte: in30 } },
        { pucExpiry: { $lte: in30 } },
      ],
    }),
    VehicleTransfer.countDocuments({ organizationId, status: "pending" }),
    Vehicle.aggregate([
      { $match: { organizationId: orgOid, deletedAt: null } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  return {
    total,
    expiringDocuments: expiring,
    transfersPending,
    byStatus: Object.fromEntries(statusCounts.map((s) => [s._id, s.count])),
  };
}

export async function updateLocation(
  vehicleId: string,
  organizationId: string,
  payload: {
    lat: number;
    lng: number;
    speed?: number;
    heading?: number;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    pincode?: string;
  },
  actor: Actor,
) {
  let address = payload.address;
  let city = payload.city;
  let state = payload.state;
  let country = payload.country;
  let pincode = payload.pincode;
  if (!address) {
    try {
      const rev = await reverseGeocode(payload.lat, payload.lng);
      if (rev) {
        address = rev.formatted;
        city = rev.city;
        state = rev.state;
        country = rev.country;
        pincode = rev.pincode;
      }
    } catch {
      // Geoapify optional
    }
  }
  const loc = {
    lat: payload.lat,
    lng: payload.lng,
    address,
    city,
    state,
    country,
    pincode,
    speed: payload.speed,
    heading: payload.heading,
    timestamp: new Date(),
  };
  const vehicle = await Vehicle.findOneAndUpdate(
    { _id: vehicleId, organizationId, deletedAt: null },
    { $set: { currentLocation: loc } },
    { new: true },
  );
  if (!vehicle) throw new NotFoundError("Vehicle not found");
  await LocationHistory.create({
    organizationId,
    entityType: "vehicle",
    entityId: vehicleId,
    ...loc,
    recordedAt: loc.timestamp,
  });
  return vehicle;
}

export async function getLocationHistory(
  req: Request,
  organizationId: string,
  vehicleId: string,
) {
  const { page, limit, skip } = parsePagination(req);
  const filter = { organizationId, entityType: "vehicle" as const, entityId: vehicleId };
  const [items, total] = await Promise.all([
    LocationHistory.find(filter).sort({ recordedAt: -1 }).skip(skip).limit(limit),
    LocationHistory.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function assignDriver(
  vehicleId: string,
  organizationId: string,
  driverId: string | null,
  actor: Actor,
) {
  if (driverId) {
    const conflict = await Vehicle.findOne({
      organizationId,
      assignedDriverId: driverId,
      deletedAt: null,
      _id: { $ne: vehicleId },
      status: { $in: ["allocated", "running"] },
    });
    if (conflict) {
      throw new ValidationAppError("Driver already assigned to another active vehicle", {
        vehicleId: conflict._id,
      });
    }
  }
  return updateVehicle(
    vehicleId,
    organizationId,
    {
      assignedDriverId: driverId,
      status: driverId ? "allocated" : "available",
    },
    actor,
  );
}
