import mongoose, { Schema } from "mongoose";

const fuelCardSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    cardNumber: { type: String, required: true, trim: true, uppercase: true },
    provider: String,
    vehicleId: { type: Schema.Types.ObjectId, ref: "Vehicle", index: true },
    driverId: { type: Schema.Types.ObjectId, ref: "Driver" },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    balance: { type: Number, default: 0 },
    monthlyLimit: { type: Number, default: 0 },
    expiryDate: Date,
    status: {
      type: String,
      enum: ["active", "blocked", "expired", "inactive"],
      default: "active",
      index: true,
    },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

fuelCardSchema.index({ organizationId: 1, cardNumber: 1 }, { unique: true });

export const FuelCard = mongoose.model("FuelCard", fuelCardSchema);
