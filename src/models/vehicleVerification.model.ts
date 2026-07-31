import mongoose, { Schema, type InferSchemaType } from "mongoose";

const verificationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: "Vehicle", required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    driverId: { type: Schema.Types.ObjectId, ref: "Driver" },
    verificationDate: { type: Date, default: Date.now, index: true },
    checklist: {
      exteriorOk: { type: Boolean, default: false },
      interiorOk: { type: Boolean, default: false },
      lightsOk: { type: Boolean, default: false },
      documentsOk: { type: Boolean, default: false },
      toolsOk: { type: Boolean, default: false },
    },
    odometerKm: Number,
    fuelLevelPercent: Number,
    tyreCondition: {
      type: String,
      enum: ["good", "average", "poor", "critical"],
      default: "good",
    },
    photos: [{ url: String, publicId: String, caption: String }],
    remarks: String,
    driverSignatureUrl: String,
    supervisorId: { type: Schema.Types.ObjectId, ref: "User" },
    supervisorApproved: { type: Boolean, default: false },
    supervisorRemarks: String,
    status: {
      type: String,
      enum: ["draft", "submitted", "approved", "rejected"],
      default: "submitted",
    },
  },
  { timestamps: true },
);

export type VehicleVerificationDocument = InferSchemaType<typeof verificationSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const VehicleVerification = mongoose.model("VehicleVerification", verificationSchema);
