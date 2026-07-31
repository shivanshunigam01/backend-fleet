import mongoose, { Schema } from "mongoose";

const vendorSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    name: { type: String, required: true },
    code: { type: String, uppercase: true },
    contactName: String,
    phone: String,
    email: String,
    gstNumber: String,
    panNumber: String,
    categories: [String],
    address: {
      line1: String,
      city: String,
      state: String,
      postalCode: String,
    },
    paymentTerms: String,
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

vendorSchema.index({ organizationId: 1, code: 1 }, { unique: true, sparse: true });

export const Vendor = mongoose.model("Vendor", vendorSchema);
