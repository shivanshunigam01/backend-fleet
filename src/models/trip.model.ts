import mongoose, { Schema, type InferSchemaType } from "mongoose";

const placeSchema = new Schema(
  {
    label: String,
    address: String,
    city: String,
    state: String,
    country: String,
    pincode: String,
    lat: Number,
    lng: Number,
  },
  { _id: false },
);

const timelineSchema = new Schema(
  {
    status: String,
    note: String,
    at: { type: Date, default: Date.now },
    by: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { _id: false },
);

const expenseSchema = new Schema(
  {
    category: String,
    amount: Number,
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: true },
);

const tripSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    tripNumber: { type: String, required: true, trim: true, uppercase: true },
    clientName: String,
    clientId: { type: Schema.Types.ObjectId, ref: "User" },
    pickup: placeSchema,
    drop: placeSchema,
    routeName: String,
    vehicleId: { type: Schema.Types.ObjectId, ref: "Vehicle", index: true },
    driverId: { type: Schema.Types.ObjectId, ref: "Driver", index: true },
    helperName: String,
    helperId: { type: Schema.Types.ObjectId, ref: "Driver" },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    estimatedDistanceKm: Number,
    actualDistanceKm: Number,
    estimatedMinutes: Number,
    actualMinutes: Number,
    fuelLitres: Number,
    expenses: [expenseSchema],
    status: {
      type: String,
      enum: ["scheduled", "assigned", "started", "en_route", "completed", "cancelled", "delayed"],
      default: "scheduled",
      index: true,
    },
    scheduledStartAt: Date,
    startedAt: Date,
    completedAt: Date,
    openingOdometerKm: Number,
    closingOdometerKm: Number,
    timeline: [timelineSchema],
    notes: String,
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

tripSchema.index({ organizationId: 1, tripNumber: 1 }, { unique: true });
tripSchema.index({ organizationId: 1, status: 1, scheduledStartAt: -1 });

export type TripDocument = InferSchemaType<typeof tripSchema> & { _id: mongoose.Types.ObjectId };
export const Trip = mongoose.model("Trip", tripSchema);
