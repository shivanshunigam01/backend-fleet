import mongoose, { Schema, type InferSchemaType } from "mongoose";

const organizationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    legalName: { type: String, default: "" },
    logoUrl: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    website: { type: String, default: "" },
    gstNumber: { type: String, default: "" },
    panNumber: { type: String, default: "" },
    taxVatRate: { type: Number, default: 16 },
    address: {
      line1: { type: String, default: "" },
      line2: { type: String, default: "" },
      city: { type: String, default: "" },
      state: { type: String, default: "" },
      country: { type: String, default: "ZM" },
      postalCode: { type: String, default: "" },
    },
    timezone: { type: String, default: "Africa/Lusaka" },
    currency: { type: String, default: "ZMW" },
    financialYearStart: { type: String, default: "04-01" },
    businessSettings: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ["active", "suspended", "inactive"], default: "active" },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

organizationSchema.index({ status: 1 });
organizationSchema.index({ name: "text", code: "text" });

export type OrganizationDoc = InferSchemaType<typeof organizationSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const Organization = mongoose.model("Organization", organizationSchema, "organizations");
