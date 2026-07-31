import mongoose, { Schema, type InferSchemaType } from "mongoose";

const userSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", default: null, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true },
    phone: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    department: { type: String, default: "" },
    designation: { type: String, default: "" },
    roleIds: [{ type: Schema.Types.ObjectId, ref: "Role" }],
    branchIds: [{ type: Schema.Types.ObjectId, ref: "Branch" }],
    /** Direct permission overrides (additive) */
    extraPermissions: [{ type: String }],
    isSuperAdmin: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date },
    twoFactorEnabled: { type: Boolean, default: false },
    notificationPreferences: {
      email: { type: Boolean, default: true },
      whatsapp: { type: Boolean, default: true },
      inApp: { type: Boolean, default: true },
    },
    permissionsVersion: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ["active", "invited", "suspended", "inactive"],
      default: "active",
    },
    lastLoginAt: { type: Date },
    inviteTokenHash: { type: String, select: false },
    inviteExpiresAt: { type: Date, select: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ organizationId: 1, status: 1 });

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId };
export const User = mongoose.model("User", userSchema, "users");
