import type { Request } from "express";
import { Trip } from "../models/trip.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import { Driver } from "../models/driver.model.js";
import { NotFoundError, ConflictError, ValidationAppError } from "../utils/AppError.js";
import { writeAudit } from "./audit.service.js";
import { parsePagination, buildPaginationMeta } from "../helpers/pagination.helper.js";
import { distanceKm, estimateEtaMinutes, reverseGeocode } from "./location.service.js";
import {
  notifyTripAssigned,
  notifyTripStarted,
  notifyTripCompleted,
  notifyDriverAssigned,
} from "./notification.service.js";

type Actor = { id?: string; requestId?: string; ip?: string };

async function nextTripNumber(organizationId: string) {
  const count = await Trip.countDocuments({ organizationId });
  const year = new Date().getFullYear();
  return `TRP-${year}-${String(count + 1).padStart(5, "0")}`;
}

export async function listTrips(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.vehicleId) filter.vehicleId = req.query.vehicleId;
  if (req.query.driverId) filter.driverId = req.query.driverId;
  if (req.query.branchId) filter.branchId = req.query.branchId;
  if (req.query.q) {
    const q = new RegExp(String(req.query.q), "i");
    filter.$or = [{ tripNumber: q }, { clientName: q }, { routeName: q }];
  }
  const [items, total] = await Promise.all([
    Trip.find(filter)
      .populate("vehicleId", "registrationNumber status currentLocation")
      .populate("driverId", "name mobile status")
      .populate("branchId", "name code")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Trip.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getTrip(id: string, organizationId: string) {
  const trip = await Trip.findOne({ _id: id, organizationId, deletedAt: null })
    .populate("vehicleId")
    .populate("driverId")
    .populate("branchId", "name code geo address");
  if (!trip) throw new NotFoundError("Trip not found");
  return trip;
}

export async function createTrip(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  const tripNumber = (data.tripNumber as string) || (await nextTripNumber(organizationId));
  try {
    if (data.pickup && typeof data.pickup === "object") {
      const p = data.pickup as { lat?: number; lng?: number; address?: string };
      if (p.lat && p.lng && !p.address) {
        try {
          const rev = await reverseGeocode(p.lat, p.lng);
          if (rev) Object.assign(p, { address: rev.formatted, city: rev.city, state: rev.state });
        } catch {
          /* optional */
        }
      }
    }
    if (
      data.pickup &&
      data.drop &&
      typeof data.pickup === "object" &&
      typeof data.drop === "object"
    ) {
      const a = data.pickup as { lat?: number; lng?: number };
      const b = data.drop as { lat?: number; lng?: number };
      if (a.lat && a.lng && b.lat && b.lng) {
        const dist = distanceKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng });
        data.estimatedDistanceKm = Number((data.estimatedDistanceKm as number) || dist.toFixed(1));
        data.estimatedMinutes =
          Number(data.estimatedMinutes) || estimateEtaMinutes(Number(data.estimatedDistanceKm));
      }
    }

    const trip = await Trip.create({
      ...data,
      organizationId,
      tripNumber,
      timeline: [{ status: "scheduled", note: "Trip created", by: actor.id, at: new Date() }],
    });
    await writeAudit({
      organizationId,
      actorId: actor.id,
      module: "trip",
      entityType: "trip",
      entityId: trip._id.toString(),
      action: "create",
      after: trip.toObject(),
      ip: actor.ip,
      requestId: actor.requestId,
    });
    return trip;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ConflictError("Trip number already exists");
    throw err;
  }
}

export async function updateTrip(
  id: string,
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const before = await Trip.findOne({ _id: id, organizationId, deletedAt: null });
  if (!before) throw new NotFoundError("Trip not found");
  const trip = await Trip.findByIdAndUpdate(id, { $set: data }, { new: true });
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "trip",
    entityType: "trip",
    entityId: id,
    action: "update",
    before: before.toObject(),
    after: trip?.toObject(),
  });
  return trip;
}

export async function updateTripStatus(
  id: string,
  organizationId: string,
  status: string,
  actor: Actor,
  note?: string,
) {
  const trip = await Trip.findOne({ _id: id, organizationId, deletedAt: null })
    .populate("driverId", "name email mobile")
    .populate("vehicleId", "registrationNumber");
  if (!trip) throw new NotFoundError("Trip not found");

  const allowed = ["scheduled", "assigned", "started", "en_route", "completed", "cancelled", "delayed"];
  if (!allowed.includes(status)) throw new ValidationAppError("Invalid trip status");

  trip.status = status as typeof trip.status;
  trip.timeline.push({ status, note: note || `Status → ${status}`, by: actor.id as never, at: new Date() });

  if (status === "started") {
    trip.startedAt = new Date();
    if (trip.vehicleId) {
      await Vehicle.findByIdAndUpdate(trip.vehicleId, { $set: { status: "running" } });
    }
    if (trip.driverId) {
      await Driver.findByIdAndUpdate(trip.driverId, { $set: { status: "driving" } });
    }
  }
  if (status === "completed") {
    trip.completedAt = new Date();
    if (trip.startedAt) {
      trip.actualMinutes = Math.round((Date.now() - new Date(trip.startedAt).getTime()) / 60000);
    }
    if (trip.vehicleId) {
      await Vehicle.findByIdAndUpdate(trip.vehicleId, { $set: { status: "available", assignedDriverId: null } });
    }
    if (trip.driverId) {
      await Driver.findByIdAndUpdate(trip.driverId, {
        $set: { status: "available", assignedVehicleId: null },
      });
    }
  }
  if (status === "cancelled") {
    if (trip.vehicleId) {
      await Vehicle.findByIdAndUpdate(trip.vehicleId, { $set: { status: "available" } });
    }
    if (trip.driverId) {
      await Driver.findByIdAndUpdate(trip.driverId, { $set: { status: "available" } });
    }
  }

  await trip.save();

  const driver = trip.driverId as unknown as { email?: string; mobile?: string; name?: string } | null;
  if (status === "assigned") {
    await notifyTripAssigned({
      tripNumber: trip.tripNumber,
      status,
      email: driver?.email,
      phone: driver?.mobile,
      driverName: driver?.name,
    });
  } else if (status === "started") {
    await notifyTripStarted({
      tripNumber: trip.tripNumber,
      status,
      email: driver?.email,
      phone: driver?.mobile,
    });
  } else if (status === "completed") {
    await notifyTripCompleted({
      tripNumber: trip.tripNumber,
      status,
      email: driver?.email,
      phone: driver?.mobile,
    });
  }

  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "trip",
    entityType: "trip",
    entityId: id,
    action: "status_change",
    after: { status },
  });
  return trip;
}

export async function softDeleteTrip(id: string, organizationId: string, actor: Actor) {
  const trip = await Trip.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $set: { deletedAt: new Date(), status: "cancelled" } },
    { new: true },
  );
  if (!trip) throw new NotFoundError("Trip not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "trip",
    entityType: "trip",
    entityId: id,
    action: "delete",
  });
  return trip;
}

export async function tripDashboard(organizationId: string) {
  const counts = await Trip.aggregate([
    {
      $match: {
        organizationId: new (await import("mongoose")).default.Types.ObjectId(organizationId),
        deletedAt: null,
      },
    },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  const recent = await Trip.find({ organizationId, deletedAt: null })
    .sort({ createdAt: -1 })
    .limit(8)
    .populate("vehicleId", "registrationNumber")
    .populate("driverId", "name");
  return { byStatus, recent };
}

/** Dispatch: allocate vehicle + driver to trip with conflict checks */
export async function dispatchAllocate(
  tripId: string,
  organizationId: string,
  payload: { vehicleId: string; driverId: string; helperName?: string },
  actor: Actor,
) {
  const trip = await Trip.findOne({ _id: tripId, organizationId, deletedAt: null });
  if (!trip) throw new NotFoundError("Trip not found");

  const vehicle = await Vehicle.findOne({
    _id: payload.vehicleId,
    organizationId,
    deletedAt: null,
  });
  if (!vehicle) throw new NotFoundError("Vehicle not found");
  if (!["available", "allocated"].includes(vehicle.status)) {
    throw new ValidationAppError(`Vehicle is not available (status: ${vehicle.status})`);
  }

  const activeVehicleTrip = await Trip.findOne({
    organizationId,
    vehicleId: payload.vehicleId,
    deletedAt: null,
    status: { $in: ["assigned", "started", "en_route", "delayed"] },
    _id: { $ne: tripId },
  });
  if (activeVehicleTrip) {
    throw new ConflictError("Vehicle already assigned to another active trip", "VEHICLE_BUSY");
  }

  const driver = await Driver.findOne({
    _id: payload.driverId,
    organizationId,
    deletedAt: null,
  });
  if (!driver) throw new NotFoundError("Driver not found");
  if (!["available", "assigned"].includes(driver.status)) {
    throw new ValidationAppError(`Driver is not available (status: ${driver.status})`);
  }

  const activeDriverTrip = await Trip.findOne({
    organizationId,
    driverId: payload.driverId,
    deletedAt: null,
    status: { $in: ["assigned", "started", "en_route", "delayed"] },
    _id: { $ne: tripId },
  });
  if (activeDriverTrip) {
    throw new ConflictError("Driver already assigned to another active trip", "DRIVER_BUSY");
  }

  trip.vehicleId = vehicle._id as never;
  trip.driverId = driver._id as never;
  trip.helperName = payload.helperName;
  trip.status = "assigned";
  trip.timeline.push({
    status: "assigned",
    note: `Dispatched vehicle ${vehicle.registrationNumber} + driver ${driver.name}`,
    by: actor.id as never,
    at: new Date(),
  });
  await trip.save();

  await Vehicle.findByIdAndUpdate(vehicle._id, {
    $set: { status: "allocated", assignedDriverId: driver._id },
  });
  await Driver.findByIdAndUpdate(driver._id, {
    $set: { status: "assigned", assignedVehicleId: vehicle._id },
  });

  await notifyTripAssigned({
    tripNumber: trip.tripNumber,
    status: "assigned",
    email: driver.email,
    phone: driver.mobile,
    driverName: driver.name,
  });
  await notifyDriverAssigned({
    email: driver.email,
    phone: driver.mobile,
    driverName: driver.name,
    vehicleReg: vehicle.registrationNumber,
    tripNumber: trip.tripNumber,
  });

  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "dispatch",
    entityType: "trip",
    entityId: tripId,
    action: "allocate",
    after: { vehicleId: payload.vehicleId, driverId: payload.driverId },
  });

  return getTrip(tripId, organizationId);
}

export async function dispatchBoard(organizationId: string) {
  const [scheduled, assigned, enRoute, availableVehicles, availableDrivers] = await Promise.all([
    Trip.find({ organizationId, deletedAt: null, status: { $in: ["scheduled", "delayed"] } })
      .populate("vehicleId", "registrationNumber")
      .populate("driverId", "name")
      .sort({ scheduledStartAt: 1 })
      .limit(50),
    Trip.find({ organizationId, deletedAt: null, status: "assigned" })
      .populate("vehicleId", "registrationNumber")
      .populate("driverId", "name")
      .limit(50),
    Trip.find({
      organizationId,
      deletedAt: null,
      status: { $in: ["started", "en_route"] },
    })
      .populate("vehicleId", "registrationNumber currentLocation")
      .populate("driverId", "name mobile")
      .limit(50),
    Vehicle.find({ organizationId, deletedAt: null, status: "available" })
      .select("registrationNumber vehicleType brand model currentBranchId")
      .limit(100),
    Driver.find({ organizationId, deletedAt: null, status: "available" })
      .select("name mobile employeeId licenseNumber")
      .limit(100),
  ]);
  return { scheduled, assigned, enRoute, availableVehicles, availableDrivers };
}

export async function addExpense(
  tripId: string,
  organizationId: string,
  expense: { category: string; amount: number; note?: string },
  actor: Actor,
) {
  const trip = await Trip.findOne({ _id: tripId, organizationId, deletedAt: null });
  if (!trip) throw new NotFoundError("Trip not found");
  trip.expenses.push({ ...expense, at: new Date() } as never);
  trip.timeline.push({
    status: trip.status,
    note: `Expense ${expense.category}: ₹${expense.amount}`,
    by: actor.id as never,
    at: new Date(),
  });
  await trip.save();
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "trip",
    entityType: "trip_expense",
    entityId: tripId,
    action: "create",
    after: expense,
  });
  return trip;
}
