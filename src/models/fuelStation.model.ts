import mongoose, { Schema } from "mongoose";

const fuelStationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true, uppercase: true },
    contactName: String,
    phone: String,
    email: String,
    gstNumber: String,
    preferred: { type: Boolean, default: false },
    address: {
      line1: String,
      city: String,
      state: String,
      country: { type: String, default: "India" },
      postalCode: String,
    },
    lat: Number,
    lng: Number,
    geoAddress: String,
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

fuelStationSchema.index({ organizationId: 1, code: 1 }, { unique: true, sparse: true });

export const FuelStation = mongoose.model("FuelStation", fuelStationSchema);
