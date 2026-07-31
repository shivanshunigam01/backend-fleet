import mongoose, { Schema, type InferSchemaType } from "mongoose";

const permissionSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true }, // e.g. Fleet.Create
    module: { type: String, required: true, index: true },
    action: { type: String, required: true },
    description: { type: String, default: "" },
    isSystem: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type PermissionDoc = InferSchemaType<typeof permissionSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const Permission = mongoose.model("Permission", permissionSchema, "permissions");
