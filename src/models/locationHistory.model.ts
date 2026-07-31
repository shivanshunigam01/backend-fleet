import mongoose, { Schema, type InferSchemaType } from "mongoose";

const locationHistorySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    entityType: { type: String, enum: ["vehicle", "driver", "trip", "branch"], required: true },
    entityId: { type: Schema.Types.ObjectId, required: true, index: true },
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", index: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    address: String,
    city: String,
    state: String,
    country: String,
    pincode: String,
    speed: Number,
    heading: Number,
    idleSeconds: Number,
    recordedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

locationHistorySchema.index({ organizationId: 1, entityType: 1, entityId: 1, recordedAt: -1 });
locationHistorySchema.index({ lat: 1, lng: 1 });

export type LocationHistoryDocument = InferSchemaType<typeof locationHistorySchema> & {
  _id: mongoose.Types.ObjectId;
};
export const LocationHistory = mongoose.model("LocationHistory", locationHistorySchema);
