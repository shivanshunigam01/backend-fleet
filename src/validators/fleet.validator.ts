import Joi from "joi";

const place = Joi.object({
  label: Joi.string().allow("", null),
  address: Joi.string().allow("", null),
  city: Joi.string().allow("", null),
  state: Joi.string().allow("", null),
  country: Joi.string().allow("", null),
  pincode: Joi.string().allow("", null),
  lat: Joi.number().min(-90).max(90),
  lng: Joi.number().min(-180).max(180),
}).unknown(true);

export const vehicleCreateSchema = Joi.object({
  registrationNumber: Joi.string().required(),
  vehicleNumber: Joi.string().allow("", null),
  vehicleType: Joi.string().allow("", null),
  category: Joi.string().allow("", null),
  brand: Joi.string().allow("", null),
  model: Joi.string().allow("", null),
  variant: Joi.string().allow("", null),
  year: Joi.number().integer().min(1980).max(2100),
  vin: Joi.string().allow("", null),
  chassisNumber: Joi.string().allow("", null),
  engineNumber: Joi.string().allow("", null),
  fuelType: Joi.string().valid("diesel", "petrol", "cng", "electric", "hybrid", "other"),
  transmission: Joi.string().valid("manual", "automatic", "amt", "other"),
  color: Joi.string().allow("", null),
  ownership: Joi.string().valid("owned", "leased", "hired", "client"),
  purchaseDate: Joi.date().iso().allow(null),
  purchaseCost: Joi.number().min(0),
  currentValue: Joi.number().min(0),
  vendor: Joi.string().allow("", null),
  status: Joi.string().valid(
    "available",
    "allocated",
    "running",
    "maintenance",
    "breakdown",
    "inactive",
    "sold",
  ),
  currentBranchId: Joi.string().hex().length(24).allow(null),
  homeBranchId: Joi.string().hex().length(24).allow(null),
  assignedDriverId: Joi.string().hex().length(24).allow(null),
  gpsDeviceId: Joi.string().allow("", null),
  rcNumber: Joi.string().allow("", null),
  insuranceNumber: Joi.string().allow("", null),
  insuranceExpiry: Joi.date().iso().allow(null),
  fitnessExpiry: Joi.date().iso().allow(null),
  permitExpiry: Joi.date().iso().allow(null),
  pucExpiry: Joi.date().iso().allow(null),
  fastTagNumber: Joi.string().allow("", null),
  fuelCardNumber: Joi.string().allow("", null),
  odometerKm: Joi.number().min(0),
  notes: Joi.string().allow("", null),
}).unknown(true);

export const vehicleUpdateSchema = vehicleCreateSchema.fork(
  ["registrationNumber"],
  (s) => s.optional(),
);

export const vehicleTransferSchema = Joi.object({
  vehicleId: Joi.string().hex().length(24).required(),
  toBranchId: Joi.string().hex().length(24).required(),
  reason: Joi.string().required(),
  remarks: Joi.string().allow("", null),
});

export const vehicleVerificationSchema = Joi.object({
  vehicleId: Joi.string().hex().length(24).required(),
  branchId: Joi.string().hex().length(24).allow(null),
  driverId: Joi.string().hex().length(24).allow(null),
  checklist: Joi.object().unknown(true),
  odometerKm: Joi.number().min(0),
  fuelLevelPercent: Joi.number().min(0).max(100),
  tyreCondition: Joi.string().valid("good", "average", "poor", "critical"),
  remarks: Joi.string().allow("", null),
  supervisorApproved: Joi.boolean(),
  status: Joi.string().valid("draft", "submitted", "approved", "rejected"),
}).unknown(true);

export const driverCreateSchema = Joi.object({
  name: Joi.string().required(),
  employeeId: Joi.string().allow("", null),
  mobile: Joi.string().required(),
  alternateMobile: Joi.string().allow("", null),
  email: Joi.string().email().allow("", null),
  dob: Joi.date().iso().allow(null),
  gender: Joi.string().valid("male", "female", "other", ""),
  bloodGroup: Joi.string().allow("", null),
  emergencyContactName: Joi.string().allow("", null),
  emergencyContactPhone: Joi.string().allow("", null),
  address: Joi.object().unknown(true),
  licenseNumber: Joi.string().required(),
  licenseType: Joi.string().allow("", null),
  licenseExpiry: Joi.date().iso().allow(null),
  aadhaar: Joi.string().allow("", null),
  pan: Joi.string().allow("", null),
  joiningDate: Joi.date().iso().allow(null),
  experienceYears: Joi.number().min(0),
  currentBranchId: Joi.string().hex().length(24).allow(null),
  status: Joi.string().valid("available", "assigned", "driving", "leave", "suspended", "inactive"),
  salary: Joi.number().min(0),
  bank: Joi.object().unknown(true),
  photoUrl: Joi.string().allow("", null),
  notes: Joi.string().allow("", null),
}).unknown(true);

export const driverUpdateSchema = driverCreateSchema.fork(["name", "mobile", "licenseNumber"], (s) =>
  s.optional(),
);

export const tripCreateSchema = Joi.object({
  tripNumber: Joi.string().allow("", null),
  clientName: Joi.string().allow("", null),
  pickup: place,
  drop: place,
  routeName: Joi.string().allow("", null),
  vehicleId: Joi.string().hex().length(24).allow(null),
  driverId: Joi.string().hex().length(24).allow(null),
  helperName: Joi.string().allow("", null),
  branchId: Joi.string().hex().length(24).allow(null),
  estimatedDistanceKm: Joi.number().min(0),
  estimatedMinutes: Joi.number().min(0),
  scheduledStartAt: Joi.date().iso().allow(null),
  notes: Joi.string().allow("", null),
  status: Joi.string().valid(
    "scheduled",
    "assigned",
    "started",
    "en_route",
    "completed",
    "cancelled",
    "delayed",
  ),
}).unknown(true);

export const tripStatusSchema = Joi.object({
  status: Joi.string()
    .valid("scheduled", "assigned", "started", "en_route", "completed", "cancelled", "delayed")
    .required(),
  note: Joi.string().allow("", null),
});

export const dispatchAllocateSchema = Joi.object({
  vehicleId: Joi.string().hex().length(24).required(),
  driverId: Joi.string().hex().length(24).required(),
  helperName: Joi.string().allow("", null),
});

export const gpsPingSchema = Joi.object({
  vehicleId: Joi.string().hex().length(24).required(),
  lat: Joi.number().required(),
  lng: Joi.number().required(),
  speed: Joi.number().min(0),
  heading: Joi.number().min(0).max(360),
  tripId: Joi.string().hex().length(24).allow(null),
});

export const geofenceCreateSchema = Joi.object({
  name: Joi.string().required(),
  type: Joi.string().valid("circle", "polygon"),
  center: Joi.object({ lat: Joi.number(), lng: Joi.number() }),
  radiusMeters: Joi.number().min(1),
  geometry: Joi.object().unknown(true),
  branchId: Joi.string().hex().length(24).allow(null),
}).unknown(true);
