import type { Request, Response } from "express";
import * as vehicleService from "../services/vehicle.service.js";
import * as driverService from "../services/driver.service.js";
import * as tripService from "../services/trip.service.js";
import * as gpsService from "../services/gps.service.js";
import { sendSuccess, sendCreated, sendPaginated } from "../utils/response.js";
import { uploadToCloudinary } from "../helpers/cloudinary.helper.js";
import { NotFoundError } from "../utils/AppError.js";

const id = (req: Request) => String(req.params.id);
const org = (req: Request) => req.auth?.companyId!;
const actor = (req: Request) => ({
  id: req.auth?.userId,
  requestId: req.requestId,
  ip: req.ip,
});

// ——— Vehicles ———
export async function fleetDashboard(req: Request, res: Response) {
  return sendSuccess(res, await vehicleService.fleetDashboard(org(req)));
}

export async function listVehicles(req: Request, res: Response) {
  const { items, meta } = await vehicleService.listVehicles(req, org(req));
  return sendPaginated(res, items, meta);
}

export async function getVehicle(req: Request, res: Response) {
  return sendSuccess(res, await vehicleService.getVehicle(id(req), org(req)));
}

export async function createVehicle(req: Request, res: Response) {
  return sendCreated(res, await vehicleService.createVehicle(org(req), req.body, actor(req)), "Vehicle created");
}

export async function updateVehicle(req: Request, res: Response) {
  return sendSuccess(res, await vehicleService.updateVehicle(id(req), org(req), req.body, actor(req)), "Vehicle updated");
}

export async function deleteVehicle(req: Request, res: Response) {
  return sendSuccess(res, await vehicleService.softDeleteVehicle(id(req), org(req), actor(req)), "Vehicle deleted");
}

export async function listAvailability(req: Request, res: Response) {
  return sendSuccess(res, await vehicleService.listAvailability(org(req), req.query.branchId as string | undefined));
}

export async function uploadVehicleDoc(req: Request, res: Response) {
  if (!req.file) throw new NotFoundError("No file uploaded");
  const uploaded = await uploadToCloudinary(req.file.path, {
    folder: `${org(req)}/vehicles/${id(req)}/docs`,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
  });
  const vehicle = await vehicleService.addDocument(
    id(req),
    org(req),
    {
      type: req.body.type || "other",
      label: req.body.label,
      number: req.body.number,
      expiryDate: req.body.expiryDate || undefined,
      url: uploaded.url,
      publicId: uploaded.publicId,
      mimeType: uploaded.mimeType,
      size: uploaded.size,
      originalName: uploaded.originalName,
    },
    actor(req),
  );
  return sendCreated(res, vehicle, "Document uploaded");
}

export async function deleteVehicleDoc(req: Request, res: Response) {
  return sendSuccess(
    res,
    await vehicleService.deleteDocument(id(req), org(req), String(req.params.docId), actor(req)),
    "Document deleted",
  );
}

export async function requestTransfer(req: Request, res: Response) {
  return sendCreated(res, await vehicleService.requestTransfer(org(req), req.body, actor(req)), "Transfer requested");
}

export async function decideTransfer(req: Request, res: Response) {
  return sendSuccess(
    res,
    await vehicleService.decideTransfer(
      id(req),
      org(req),
      req.body.decision,
      actor(req),
      req.body.remarks,
    ),
  );
}

export async function listTransfers(req: Request, res: Response) {
  const { items, meta } = await vehicleService.listTransfers(req, org(req));
  return sendPaginated(res, items, meta);
}

export async function createVerification(req: Request, res: Response) {
  return sendCreated(res, await vehicleService.createVerification(org(req), req.body, actor(req)));
}

export async function listVerifications(req: Request, res: Response) {
  const { items, meta } = await vehicleService.listVerifications(req, org(req));
  return sendPaginated(res, items, meta);
}

export async function vehicleTimeline(req: Request, res: Response) {
  return sendSuccess(res, await vehicleService.getTimeline(id(req), org(req)));
}

export async function vehicleHealth(req: Request, res: Response) {
  return sendSuccess(res, await vehicleService.getHealth(org(req)));
}

export async function vehicleLocationHistory(req: Request, res: Response) {
  const { items, meta } = await vehicleService.getLocationHistory(req, org(req), id(req));
  return sendPaginated(res, items, meta);
}

export async function assignVehicleDriver(req: Request, res: Response) {
  return sendSuccess(
    res,
    await vehicleService.assignDriver(id(req), org(req), req.body.driverId || null, actor(req)),
  );
}

export async function updateVehicleLocation(req: Request, res: Response) {
  return sendSuccess(res, await vehicleService.updateLocation(id(req), org(req), req.body, actor(req)));
}

// ——— Drivers ———
export async function listDrivers(req: Request, res: Response) {
  const { items, meta } = await driverService.listDrivers(req, org(req));
  return sendPaginated(res, items, meta);
}

export async function getDriver(req: Request, res: Response) {
  return sendSuccess(res, await driverService.getDriver(id(req), org(req)));
}

export async function createDriver(req: Request, res: Response) {
  return sendCreated(res, await driverService.createDriver(org(req), req.body, actor(req)), "Driver created");
}

export async function updateDriver(req: Request, res: Response) {
  return sendSuccess(res, await driverService.updateDriver(id(req), org(req), req.body, actor(req)));
}

export async function deleteDriver(req: Request, res: Response) {
  return sendSuccess(res, await driverService.softDeleteDriver(id(req), org(req), actor(req)));
}

export async function uploadDriverDoc(req: Request, res: Response) {
  if (!req.file) throw new NotFoundError("No file uploaded");
  const uploaded = await uploadToCloudinary(req.file.path, {
    folder: `${org(req)}/drivers/${id(req)}`,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
  });
  const type = req.body.type || "other";
  const payload: Record<string, unknown> = {
    type,
    label: req.body.label,
    number: req.body.number,
    expiryDate: req.body.expiryDate || undefined,
    url: uploaded.url,
    publicId: uploaded.publicId,
    mimeType: uploaded.mimeType,
    size: uploaded.size,
    originalName: uploaded.originalName,
  };
  let driver = await driverService.addDocument(id(req), org(req), payload, actor(req));
  if (type === "photo") {
    driver = (await driverService.updateDriver(id(req), org(req), { photoUrl: uploaded.url }, actor(req)))!;
  }
  return sendCreated(res, driver, "Document uploaded");
}

export async function deleteDriverDoc(req: Request, res: Response) {
  return sendSuccess(res, await driverService.deleteDocument(id(req), org(req), String(req.params.docId)));
}

export async function driverDashboard(req: Request, res: Response) {
  return sendSuccess(res, await driverService.driverDashboard(id(req), org(req)));
}

export async function listAvailableDrivers(req: Request, res: Response) {
  return sendSuccess(res, await driverService.listAvailableDrivers(org(req), req.query.branchId as string | undefined));
}

// ——— Trips / Dispatch ———
export async function tripDashboard(req: Request, res: Response) {
  return sendSuccess(res, await tripService.tripDashboard(org(req)));
}

export async function listTrips(req: Request, res: Response) {
  const { items, meta } = await tripService.listTrips(req, org(req));
  return sendPaginated(res, items, meta);
}

export async function getTrip(req: Request, res: Response) {
  return sendSuccess(res, await tripService.getTrip(id(req), org(req)));
}

export async function createTrip(req: Request, res: Response) {
  return sendCreated(res, await tripService.createTrip(org(req), req.body, actor(req)), "Trip created");
}

export async function updateTrip(req: Request, res: Response) {
  return sendSuccess(res, await tripService.updateTrip(id(req), org(req), req.body, actor(req)));
}

export async function updateTripStatus(req: Request, res: Response) {
  return sendSuccess(
    res,
    await tripService.updateTripStatus(id(req), org(req), req.body.status, actor(req), req.body.note),
  );
}

export async function deleteTrip(req: Request, res: Response) {
  return sendSuccess(res, await tripService.softDeleteTrip(id(req), org(req), actor(req)));
}

export async function dispatchBoard(req: Request, res: Response) {
  return sendSuccess(res, await tripService.dispatchBoard(org(req)));
}

export async function dispatchAllocate(req: Request, res: Response) {
  return sendSuccess(
    res,
    await tripService.dispatchAllocate(id(req), org(req), req.body, actor(req)),
    "Dispatch allocated",
  );
}

export async function addTripExpense(req: Request, res: Response) {
  return sendCreated(
    res,
    await tripService.addExpense(id(req), org(req), req.body, actor(req)),
    "Expense added",
  );
}

// ——— GPS / Location ———
export async function gpsLive(req: Request, res: Response) {
  return sendSuccess(res, await gpsService.getLiveLocations(org(req)));
}

export async function gpsPing(req: Request, res: Response) {
  return sendSuccess(res, await gpsService.ingestPing(org(req), req.body, actor(req)));
}

export async function gpsTripRoute(req: Request, res: Response) {
  return sendSuccess(res, await gpsService.tripRoute(id(req), org(req)));
}

export async function gpsHistory(req: Request, res: Response) {
  const { items, meta } = await gpsService.listHistory(req, org(req));
  return sendPaginated(res, items, meta);
}

export async function listGeofences(req: Request, res: Response) {
  return sendSuccess(res, await gpsService.listGeofences(org(req)));
}

export async function createGeofence(req: Request, res: Response) {
  return sendCreated(res, await gpsService.createGeofence(org(req), req.body));
}

export async function geocodeForward(req: Request, res: Response) {
  return sendSuccess(res, await gpsService.geocode.forward(String(req.query.q || ""), Number(req.query.limit) || 5));
}

export async function geocodeReverse(req: Request, res: Response) {
  return sendSuccess(
    res,
    await gpsService.geocode.reverse(Number(req.query.lat), Number(req.query.lng)),
  );
}

export async function geocodeSuggest(req: Request, res: Response) {
  return sendSuccess(res, await gpsService.geocode.suggest(String(req.query.q || ""), Number(req.query.limit) || 8));
}

export async function controlTower(req: Request, res: Response) {
  const organizationId = org(req);
  const { Driver } = await import("../models/driver.model.js");
  const [fleet, trips, driversTotal, gps] = await Promise.all([
    vehicleService.fleetDashboard(organizationId),
    tripService.tripDashboard(organizationId),
    Driver.countDocuments({ organizationId, deletedAt: null }),
    gpsService.getLiveLocations(organizationId),
  ]);
  return sendSuccess(res, {
    fleetTotal: fleet.total,
    available: fleet.byStatus.available || 0,
    tripsRunning: (trips.byStatus.started || 0) + (trips.byStatus.en_route || 0),
    tripsCompletedMtd: trips.byStatus.completed || 0,
    inWorkshop: fleet.byStatus.maintenance || 0,
    openIncidents: fleet.byStatus.breakdown || 0,
    gpsOnline: gps.length,
    driversOnDuty: Object.values(trips.byStatus).reduce((a: number, b) => a + Number(b), 0),
    openDeployments: (trips.byStatus.scheduled || 0) + (trips.byStatus.assigned || 0),
    driversTotal,
    fleet,
    trips,
  });
}
