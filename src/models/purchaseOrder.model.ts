import mongoose, { Schema } from "mongoose";

const poLineSchema = new Schema(
  {
    itemId: { type: Schema.Types.ObjectId, ref: "InventoryItem" },
    partNumber: String,
    description: String,
    quantity: { type: Number, required: true },
    receivedQty: { type: Number, default: 0 },
    unitCost: { type: Number, default: 0 },
    amount: Number,
  },
  { _id: true },
);

const purchaseOrderSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    poNumber: { type: String, required: true, uppercase: true },
    vendorId: { type: Schema.Types.ObjectId, ref: "Vendor", required: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: "Warehouse" },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    lines: [poLineSchema],
    subtotal: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["draft", "pending_approval", "approved", "partially_received", "received", "cancelled"],
      default: "draft",
      index: true,
    },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: Date,
    invoiceNumber: String,
    invoiceUrl: String,
    notes: String,
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

purchaseOrderSchema.index({ organizationId: 1, poNumber: 1 }, { unique: true });

export const PurchaseOrder = mongoose.model("PurchaseOrder", purchaseOrderSchema);
