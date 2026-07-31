import mongoose, { Schema, type InferSchemaType } from "mongoose";

const geofenceSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    name: { type: String, required: true },
    type: { type: String, enum: ["circle", "polygon"], default: "circle" },
    center: {
      lat: Number,
      lng: Number,
    },
    radiusMeters: Number,
    // GeoJSON polygon [[lng,lat],...]
    geometry: {
      type: { type: String, enum: ["Polygon"], default: "Polygon" },
      coordinates: [[[Number]]],
    },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    active: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type GeofenceDocument = InferSchemaType<typeof geofenceSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const Geofence = mongoose.model("Geofence", geofenceSchema);
