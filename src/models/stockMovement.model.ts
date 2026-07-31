import mongoose, { Schema } from "mongoose";

const stockMovementSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    itemId: { type: Schema.Types.ObjectId, ref: "InventoryItem", required: true, index: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: "Warehouse" },
    type: {
      type: String,
      enum: ["receive", "issue", "transfer", "adjustment", "consumption", "return", "grn"],
      required: true,
      index: true,
    },
    quantity: { type: Number, required: true },
    balanceAfter: Number,
    referenceType: String,
    referenceId: Schema.Types.ObjectId,
    vehicleId: { type: Schema.Types.ObjectId, ref: "Vehicle" },
    jobCardId: Schema.Types.ObjectId,
    fromWarehouseId: { type: Schema.Types.ObjectId, ref: "Warehouse" },
    toWarehouseId: { type: Schema.Types.ObjectId, ref: "Warehouse" },
    notes: String,
    unitCost: Number,
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

stockMovementSchema.index({ organizationId: 1, createdAt: -1 });

export const StockMovement = mongoose.model("StockMovement", stockMovementSchema);
