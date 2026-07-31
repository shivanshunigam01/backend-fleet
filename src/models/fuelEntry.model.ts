import mongoose, { Schema } from "mongoose";

const fuelEntrySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: "Vehicle", required: true, index: true },
    driverId: { type: Schema.Types.ObjectId, ref: "Driver", index: true },
    tripId: { type: Schema.Types.ObjectId, ref: "Trip" },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch", index: true },
    fuelStationId: { type: Schema.Types.ObjectId, ref: "FuelStation" },
    fuelCardId: { type: Schema.Types.ObjectId, ref: "FuelCard" },
    litres: { type: Number, required: true, min: 0 },
    rate: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    previousOdometerKm: Number,
    currentOdometerKm: { type: Number, required: true },
    mileageKmPerLitre: Number,
    lat: Number,
    lng: Number,
    address: String,
    city: String,
    state: String,
    invoiceUrl: String,
    invoicePublicId: String,
    filledAt: { type: Date, default: Date.now, index: true },
    flags: {
      mileageDrop: { type: Boolean, default: false },
      theftSuspected: { type: Boolean, default: false },
      duplicate: { type: Boolean, default: false },
      abnormal: { type: Boolean, default: false },
    },
    alertNotes: [String],
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

fuelEntrySchema.index({ organizationId: 1, vehicleId: 1, filledAt: -1 });
fuelEntrySchema.index({ organizationId: 1, "flags.theftSuspected": 1 });

export const FuelEntry = mongoose.model("FuelEntry", fuelEntrySchema);
