import mongoose, { Schema } from "mongoose";

const tyreEventSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["mount", "rotation", "replacement", "retread", "repair", "scrap", "inspect"],
      required: true,
    },
    fromPosition: String,
    toPosition: String,
    vehicleId: { type: Schema.Types.ObjectId, ref: "Vehicle" },
    odometerKm: Number,
    cost: Number,
    notes: String,
    photos: [{ url: String, publicId: String }],
    by: { type: Schema.Types.ObjectId, ref: "User" },
    at: { type: Date, default: Date.now },
  },
  { _id: true },
);

const tyreSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    tyreNumber: { type: String, required: true, trim: true, uppercase: true },
    brand: String,
    size: String,
    pattern: String,
    purchaseDate: Date,
    cost: Number,
    currentVehicleId: { type: Schema.Types.ObjectId, ref: "Vehicle", index: true },
    currentPosition: {
      type: String,
      enum: ["FL", "FR", "RL", "RR", "RLO", "RRO", "RLI", "RRI", "spare", "stock", "scrap"],
      default: "stock",
    },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    kmRun: { type: Number, default: 0 },
    retreadCount: { type: Number, default: 0 },
    expectedLifeKm: { type: Number, default: 80000 },
    healthScore: { type: Number, default: 100, min: 0, max: 100 },
    status: {
      type: String,
      enum: ["in_stock", "fitted", "retreading", "repair", "scrapped"],
      default: "in_stock",
      index: true,
    },
    history: [tyreEventSchema],
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

tyreSchema.index({ organizationId: 1, tyreNumber: 1 }, { unique: true });

export const Tyre = mongoose.model("Tyre", tyreSchema);
