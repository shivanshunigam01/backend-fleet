import mongoose, { Schema, type InferSchemaType } from "mongoose";

const docSchema = new Schema(
  {
    type: {
      type: String,
      enum: [
        "license",
        "medical",
        "police_verification",
        "aadhaar",
        "pan",
        "photo",
        "training",
        "other",
      ],
      required: true,
    },
    label: String,
    url: { type: String, required: true },
    publicId: String,
    mimeType: String,
    size: Number,
    originalName: String,
    number: String,
    expiryDate: Date,
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

const bankSchema = new Schema(
  {
    accountName: String,
    accountNumber: String,
    ifsc: String,
    bankName: String,
    branchName: String,
  },
  { _id: false },
);

const driverSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    photoUrl: String,
    name: { type: String, required: true, trim: true },
    employeeId: { type: String, trim: true },
    mobile: { type: String, required: true, trim: true },
    alternateMobile: String,
    email: { type: String, lowercase: true, trim: true },
    dob: Date,
    gender: { type: String, enum: ["male", "female", "other", ""], default: "" },
    bloodGroup: String,
    emergencyContactName: String,
    emergencyContactPhone: String,
    address: {
      line1: String,
      line2: String,
      city: String,
      state: String,
      country: { type: String, default: "India" },
      postalCode: String,
      lat: Number,
      lng: Number,
    },
    licenseNumber: { type: String, required: true, trim: true, uppercase: true },
    licenseType: String,
    licenseExpiry: Date,
    aadhaar: String,
    pan: String,
    joiningDate: Date,
    experienceYears: Number,
    currentBranchId: { type: Schema.Types.ObjectId, ref: "Branch", index: true },
    status: {
      type: String,
      enum: ["available", "assigned", "driving", "leave", "suspended", "inactive"],
      default: "available",
      index: true,
    },
    salary: Number,
    bank: bankSchema,
    documents: [docSchema],
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    assignedVehicleId: { type: Schema.Types.ObjectId, ref: "Vehicle" },
    performanceScore: { type: Number, default: 100 },
    violationCount: { type: Number, default: 0 },
    notes: String,
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

driverSchema.index({ organizationId: 1, employeeId: 1 }, { unique: true, sparse: true });
driverSchema.index({ organizationId: 1, licenseNumber: 1 }, { unique: true });
driverSchema.index({ organizationId: 1, mobile: 1 });

export type DriverDocument = InferSchemaType<typeof driverSchema> & { _id: mongoose.Types.ObjectId };
export const Driver = mongoose.model("Driver", driverSchema);
