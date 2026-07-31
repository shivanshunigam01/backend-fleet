import mongoose, { Schema, type InferSchemaType } from "mongoose";

const transferSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: "Vehicle", required: true, index: true },
    fromBranchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    toBranchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true },
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "completed", "cancelled"],
      default: "pending",
      index: true,
    },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: Date,
    completedAt: Date,
    remarks: String,
  },
  { timestamps: true },
);

export type VehicleTransferDocument = InferSchemaType<typeof transferSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const VehicleTransfer = mongoose.model("VehicleTransfer", transferSchema);
