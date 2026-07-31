import mongoose, { Schema } from "mongoose";

const warehouseSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    name: { type: String, required: true },
    code: { type: String, required: true, uppercase: true },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    address: {
      line1: String,
      city: String,
      state: String,
      postalCode: String,
    },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

warehouseSchema.index({ organizationId: 1, code: 1 }, { unique: true });

export const Warehouse = mongoose.model("Warehouse", warehouseSchema);
