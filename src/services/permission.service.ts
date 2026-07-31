import { Types } from "mongoose";
import { Role } from "../models/role.model.js";
import { User } from "../models/user.model.js";
import type { PermissionKey } from "../constants/index.js";

export async function resolveUserPermissions(user: {
  _id: Types.ObjectId;
  isSuperAdmin: boolean;
  roleIds: Types.ObjectId[];
  extraPermissions?: string[];
}): Promise<{ roles: string[]; permissions: string[] }> {
  if (user.isSuperAdmin) {
    return { roles: ["Super Admin"], permissions: ["*"] };
  }

  const roles = await Role.find({
    _id: { $in: user.roleIds },
    status: "active",
  }).lean();

  const permissions = new Set<string>([
    ...roles.flatMap((r) => r.permissions || []),
    ...(user.extraPermissions || []),
  ]);

  return {
    roles: roles.map((r) => r.name),
    permissions: [...permissions],
  };
}

export function hasPermission(
  userPermissions: string[],
  required: PermissionKey | string,
  isSuperAdmin = false,
): boolean {
  if (isSuperAdmin || userPermissions.includes("*")) return true;
  return userPermissions.includes(required);
}

export function hasAnyPermission(
  userPermissions: string[],
  required: string[],
  isSuperAdmin = false,
): boolean {
  if (isSuperAdmin || userPermissions.includes("*")) return true;
  return required.some((p) => userPermissions.includes(p));
}

export async function bumpPermissionsVersion(userId: string | Types.ObjectId) {
  await User.findByIdAndUpdate(userId, { $inc: { permissionsVersion: 1 } });
}
