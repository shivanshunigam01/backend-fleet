import mongoose, { Schema } from "mongoose";

const inventoryItemSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    partNumber: { type: String, required: true, trim: true, uppercase: true },
    oemNumber: String,
    name: { type: String, required: true },
    category: String,
    brand: String,
    warehouseId: { type: Schema.Types.ObjectId, ref: "Warehouse", index: true },
    bin: String,
    rack: String,
    barcode: String,
    qrCode: String,
    cost: { type: Number, default: 0 },
    sellingPrice: { type: Number, default: 0 },
    gstPercent: { type: Number, default: 18 },
    quantityOnHand: { type: Number, default: 0 },
    minStock: { type: Number, default: 0 },
    maxStock: { type: Number, default: 0 },
    unit: { type: String, default: "pcs" },
    vendorId: { type: Schema.Types.ObjectId, ref: "Vendor" },
    images: [{ url: String, publicId: String }],
    documents: [{ url: String, publicId: String, name: String }],
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    lowStockAlertedAt: Date,
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

inventoryItemSchema.index({ organizationId: 1, partNumber: 1 }, { unique: true });
inventoryItemSchema.index({ organizationId: 1, quantityOnHand: 1, minStock: 1 });

export const InventoryItem = mongoose.model("InventoryItem", inventoryItemSchema);
