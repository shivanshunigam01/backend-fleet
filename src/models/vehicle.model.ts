import mongoose, { Schema, type InferSchemaType } from "mongoose";

const docSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["rc", "insurance", "fitness", "permit", "puc", "invoice", "road_tax", "photo", "other"],
      required: true,
    },
    label: String,
    url: { type: String, required: true },
    publicId: String,
    mimeType: String,
    size: Number,
    originalName: String,
    number: String,
    expiryDate: Date,
    issuedDate: Date,
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

const locationSchema = new Schema(
  {
    lat: Number,
    lng: Number,
    address: String,
    city: String,
    state: String,
    country: String,
    pincode: String,
    speed: Number,
    heading: Number,
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false },
);

const vehicleSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    registrationNumber: { type: String, required: true, trim: true, uppercase: true },
    vehicleNumber: { type: String, trim: true, uppercase: true },
    vehicleType: { type: String, trim: true },
    category: { type: String, trim: true },
    brand: String,
    model: String,
    variant: String,
    year: Number,
    vin: { type: String, trim: true, uppercase: true },
    chassisNumber: { type: String, trim: true, uppercase: true },
    engineNumber: String,
    fuelType: {
      type: String,
      enum: ["diesel", "petrol", "cng", "electric", "hybrid", "other"],
      default: "diesel",
    },
    transmission: { type: String, enum: ["manual", "automatic", "amt", "other"], default: "manual" },
    color: String,
    ownership: { type: String, enum: ["owned", "leased", "hired", "client"], default: "owned" },
    purchaseDate: Date,
    purchaseCost: Number,
    currentValue: Number,
    vendor: String,
    status: {
      type: String,
      enum: ["available", "allocated", "running", "maintenance", "breakdown", "inactive", "sold"],
      default: "available",
      index: true,
    },
    currentBranchId: { type: Schema.Types.ObjectId, ref: "Branch", index: true },
    homeBranchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    assignedDriverId: { type: Schema.Types.ObjectId, ref: "Driver", index: true },
    gpsDeviceId: String,
    rcNumber: String,
    insuranceNumber: String,
    insuranceExpiry: Date,
    fitnessExpiry: Date,
    permitExpiry: Date,
    pucExpiry: Date,
    fastTagNumber: String,
    fuelCardNumber: String,
    odometerKm: { type: Number, default: 0 },
    healthScore: { type: Number, default: 100, min: 0, max: 100 },
    documents: [docSchema],
    images: [{ url: String, publicId: String, caption: String }],
    currentLocation: locationSchema,
    notes: String,
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

vehicleSchema.index({ organizationId: 1, registrationNumber: 1 }, { unique: true });
vehicleSchema.index({ organizationId: 1, status: 1 });
vehicleSchema.index({ organizationId: 1, vehicleType: 1 });
vehicleSchema.index({ "currentLocation.lat": 1, "currentLocation.lng": 1 });

export type VehicleDocument = InferSchemaType<typeof vehicleSchema> & { _id: mongoose.Types.ObjectId };
export const Vehicle = mongoose.model("Vehicle", vehicleSchema);
