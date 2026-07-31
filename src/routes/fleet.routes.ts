import { Router } from "express";
import * as ctrl from "../controllers/fleet.controller.js";
import { authenticate } from "../middlewares/authenticate.middleware.js";
import { hasPermission } from "../middlewares/rbacGuards.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  vehicleCreateSchema,
  vehicleUpdateSchema,
  vehicleTransferSchema,
  vehicleVerificationSchema,
  driverCreateSchema,
  driverUpdateSchema,
  tripCreateSchema,
  tripStatusSchema,
  dispatchAllocateSchema,
  gpsPingSchema,
  geofenceCreateSchema,
} from "../validators/fleet.validator.js";

export const vehicleRoutes = Router();
vehicleRoutes.use(authenticate);
vehicleRoutes.get("/dashboard", hasPermission("Fleet.View"), asyncHandler(ctrl.fleetDashboard));
vehicleRoutes.get("/availability/list", hasPermission("Fleet.View"), asyncHandler(ctrl.listAvailability));
vehicleRoutes.get("/health", hasPermission("Fleet.View"), asyncHandler(ctrl.vehicleHealth));
vehicleRoutes.get("/transfers", hasPermission("Fleet.View"), asyncHandler(ctrl.listTransfers));
vehicleRoutes.post(
  "/transfers",
  hasPermission("Fleet.Update"),
  validate(vehicleTransferSchema),
  asyncHandler(ctrl.requestTransfer),
);
vehicleRoutes.patch("/transfers/:id", hasPermission("Fleet.Update"), asyncHandler(ctrl.decideTransfer));
vehicleRoutes.get("/verifications", hasPermission("Fleet.View"), asyncHandler(ctrl.listVerifications));
vehicleRoutes.post(
  "/verifications",
  hasPermission("Fleet.Update"),
  validate(vehicleVerificationSchema),
  asyncHandler(ctrl.createVerification),
);
vehicleRoutes.get("/", hasPermission("Fleet.View"), asyncHandler(ctrl.listVehicles));
vehicleRoutes.post("/", hasPermission("Fleet.Create"), validate(vehicleCreateSchema), asyncHandler(ctrl.createVehicle));
vehicleRoutes.get("/:id", hasPermission("Fleet.View"), asyncHandler(ctrl.getVehicle));
vehicleRoutes.patch("/:id", hasPermission("Fleet.Update"), validate(vehicleUpdateSchema), asyncHandler(ctrl.updateVehicle));
vehicleRoutes.delete("/:id", hasPermission("Fleet.Delete"), asyncHandler(ctrl.deleteVehicle));
vehicleRoutes.get("/:id/timeline", hasPermission("Fleet.View"), asyncHandler(ctrl.vehicleTimeline));
vehicleRoutes.get("/:id/locations", hasPermission("Fleet.View"), asyncHandler(ctrl.vehicleLocationHistory));
vehicleRoutes.post("/:id/locations", hasPermission("Fleet.Update"), asyncHandler(ctrl.updateVehicleLocation));
vehicleRoutes.post("/:id/assign-driver", hasPermission("Fleet.Update"), asyncHandler(ctrl.assignVehicleDriver));
vehicleRoutes.post(
  "/:id/documents",
  hasPermission("Fleet.Update"),
  upload("file"),
  asyncHandler(ctrl.uploadVehicleDoc),
);
vehicleRoutes.delete("/:id/documents/:docId", hasPermission("Fleet.Update"), asyncHandler(ctrl.deleteVehicleDoc));

export const driverRoutes = Router();
driverRoutes.use(authenticate);
driverRoutes.get("/available", hasPermission("Driver.View"), asyncHandler(ctrl.listAvailableDrivers));
driverRoutes.get("/", hasPermission("Driver.View"), asyncHandler(ctrl.listDrivers));
driverRoutes.post("/", hasPermission("Driver.Create"), validate(driverCreateSchema), asyncHandler(ctrl.createDriver));
driverRoutes.get("/:id", hasPermission("Driver.View"), asyncHandler(ctrl.getDriver));
driverRoutes.get("/:id/dashboard", hasPermission("Driver.View"), asyncHandler(ctrl.driverDashboard));
driverRoutes.patch("/:id", hasPermission("Driver.Update"), validate(driverUpdateSchema), asyncHandler(ctrl.updateDriver));
driverRoutes.delete("/:id", hasPermission("Driver.Delete"), asyncHandler(ctrl.deleteDriver));
driverRoutes.post("/:id/documents", hasPermission("Driver.Update"), upload("file"), asyncHandler(ctrl.uploadDriverDoc));
driverRoutes.delete("/:id/documents/:docId", hasPermission("Driver.Update"), asyncHandler(ctrl.deleteDriverDoc));

export const tripRoutes = Router();
tripRoutes.use(authenticate);
tripRoutes.get("/dashboard", hasPermission("Trip.View"), asyncHandler(ctrl.tripDashboard));
tripRoutes.get("/", hasPermission("Trip.View"), asyncHandler(ctrl.listTrips));
tripRoutes.post("/", hasPermission("Trip.Create"), validate(tripCreateSchema), asyncHandler(ctrl.createTrip));
tripRoutes.get("/:id", hasPermission("Trip.View"), asyncHandler(ctrl.getTrip));
tripRoutes.patch("/:id", hasPermission("Trip.Update"), asyncHandler(ctrl.updateTrip));
tripRoutes.patch(
  "/:id/status",
  hasPermission("Trip.Update"),
  validate(tripStatusSchema),
  asyncHandler(ctrl.updateTripStatus),
);
tripRoutes.delete("/:id", hasPermission("Trip.Update"), asyncHandler(ctrl.deleteTrip));
tripRoutes.post("/:id/expenses", hasPermission("Trip.Update"), asyncHandler(ctrl.addTripExpense));
tripRoutes.post(
  "/:id/dispatch",
  hasPermission("Trip.Assign"),
  validate(dispatchAllocateSchema),
  asyncHandler(ctrl.dispatchAllocate),
);

export const dispatchRoutes = Router();
dispatchRoutes.use(authenticate);
dispatchRoutes.get("/board", hasPermission("Trip.Assign"), asyncHandler(ctrl.dispatchBoard));
dispatchRoutes.post(
  "/:id/allocate",
  hasPermission("Trip.Assign"),
  validate(dispatchAllocateSchema),
  asyncHandler(ctrl.dispatchAllocate),
);

export const gpsRoutes = Router();
gpsRoutes.use(authenticate);
gpsRoutes.get("/live", hasPermission("GPS.View"), asyncHandler(ctrl.gpsLive));
gpsRoutes.post("/ping", hasPermission("GPS.Manage"), validate(gpsPingSchema), asyncHandler(ctrl.gpsPing));
gpsRoutes.get("/history", hasPermission("GPS.View"), asyncHandler(ctrl.gpsHistory));
gpsRoutes.get("/trips/:id/route", hasPermission("GPS.View"), asyncHandler(ctrl.gpsTripRoute));
gpsRoutes.get("/geofences", hasPermission("GPS.View"), asyncHandler(ctrl.listGeofences));
gpsRoutes.post(
  "/geofences",
  hasPermission("GPS.Manage"),
  validate(geofenceCreateSchema),
  asyncHandler(ctrl.createGeofence),
);

export const locationRoutes = Router();
locationRoutes.use(authenticate);
locationRoutes.get("/forward", hasPermission("GPS.View"), asyncHandler(ctrl.geocodeForward));
locationRoutes.get("/reverse", hasPermission("GPS.View"), asyncHandler(ctrl.geocodeReverse));
locationRoutes.get("/suggest", hasPermission("GPS.View"), asyncHandler(ctrl.geocodeSuggest));

export const dashboardRoutes = Router();
dashboardRoutes.use(authenticate);
dashboardRoutes.get("/control-tower", hasPermission("Fleet.View"), asyncHandler(ctrl.controlTower));
