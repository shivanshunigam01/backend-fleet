import { Types } from "mongoose";
import { User } from "../models/user.model.js";
import { Organization } from "../models/organization.model.js";
import { Role } from "../models/role.model.js";
import { hashPassword } from "../helpers/password.helper.js";
import { randomToken, hashToken } from "../helpers/id.helper.js";
import { sendEmail } from "../helpers/email.helper.js";
import { invitationEmail } from "../emails/auth.templates.js";
import { writeAudit } from "./audit.service.js";
import { bumpPermissionsVersion } from "./permission.service.js";
import { NotFoundError, ConflictError, ValidationAppError } from "../utils/AppError.js";
import { parsePagination, buildPaginationMeta } from "../helpers/pagination.helper.js";
import { env } from "../config/env.js";
import type { Request } from "express";

export async function listUsers(req: Request, organizationId?: string | null) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { deletedAt: null };
  if (organizationId) filter.organizationId = organizationId;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) {
    filter.$or = [
      { name: new RegExp(String(req.query.q), "i") },
      { email: new RegExp(String(req.query.q), "i") },
    ];
  }
  const [items, total] = await Promise.all([
    User.find(filter)
      .populate("roleIds", "name slug")
      .populate("branchIds", "name code")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getUser(id: string, organizationId?: string | null) {
  const filter: Record<string, unknown> = { _id: id, deletedAt: null };
  if (organizationId) filter.organizationId = organizationId;
  const user = await User.findOne(filter)
    .populate("roleIds", "name slug permissions")
    .populate("branchIds", "name code");
  if (!user) throw new NotFoundError("User not found");
  return user;
}

export async function createUser(
  data: {
    email: string;
    password: string;
    name: string;
    phone?: string;
    department?: string;
    designation?: string;
    roleIds?: string[];
    branchIds?: string[];
    extraPermissions?: string[];
    organizationId?: string;
    status?: string;
  },
  actor: { id?: string; organizationId?: string | null; requestId?: string; ip?: string },
) {
  const exists = await User.findOne({ email: data.email.toLowerCase() });
  if (exists) throw new ConflictError("Email already registered");

  const user = await User.create({
    email: data.email.toLowerCase(),
    name: data.name,
    phone: data.phone || "",
    department: data.department || "",
    designation: data.designation || "",
    passwordHash: await hashPassword(data.password),
    roleIds: data.roleIds || [],
    branchIds: data.branchIds || [],
    extraPermissions: data.extraPermissions || [],
    organizationId: data.organizationId || actor.organizationId || null,
    status: (data.status as "active" | "invited" | "suspended" | "inactive") || "active",
    emailVerified: false,
  });

  await writeAudit({
    organizationId: user.organizationId,
    actorId: actor.id,
    module: "user",
    entityType: "user",
    entityId: user._id.toString(),
    action: "create",
    after: { email: user.email, name: user.name, roleIds: user.roleIds },
    ip: actor.ip,
    requestId: actor.requestId,
  });

  return User.findById(user._id).populate("roleIds", "name slug").populate("branchIds", "name code");
}

export async function inviteUser(
  data: {
    email: string;
    name: string;
    roleIds?: string[];
    branchIds?: string[];
    department?: string;
  },
  actor: { id?: string; organizationId?: string | null; requestId?: string; ip?: string },
) {
  const exists = await User.findOne({ email: data.email.toLowerCase() });
  if (exists) throw new ConflictError("Email already registered");

  const rawInvite = randomToken(32);
  const tempPassword = randomToken(8);
  const org = actor.organizationId ? await Organization.findById(actor.organizationId) : null;

  const user = await User.create({
    email: data.email.toLowerCase(),
    name: data.name,
    department: data.department || "",
    passwordHash: await hashPassword(tempPassword),
    roleIds: data.roleIds || [],
    branchIds: data.branchIds || [],
    organizationId: actor.organizationId || null,
    status: "invited",
    inviteTokenHash: hashToken(rawInvite),
    inviteExpiresAt: new Date(Date.now() + 7 * 86400000),
  });

  const inviteUrl = `${env.frontendUrl}/accept-invite/${rawInvite}`;
  const tpl = invitationEmail(data.name, inviteUrl, org?.name || "Zentro Fleet");
  await sendEmail({ to: user.email, subject: tpl.subject, html: tpl.html });

  await writeAudit({
    organizationId: user.organizationId,
    actorId: actor.id,
    module: "user",
    entityType: "user",
    entityId: user._id.toString(),
    action: "invite",
    ip: actor.ip,
    requestId: actor.requestId,
  });

  return { user: await User.findById(user._id).populate("roleIds", "name slug"), invited: true };
}

export async function updateUser(
  id: string,
  data: Record<string, unknown>,
  actor: { id?: string; organizationId?: string | null; requestId?: string; ip?: string },
) {
  const filter: Record<string, unknown> = { _id: id, deletedAt: null };
  if (actor.organizationId) filter.organizationId = actor.organizationId;
  const before = await User.findOne(filter);
  if (!before) throw new NotFoundError("User not found");

  const allowed = [
    "name",
    "phone",
    "department",
    "designation",
    "avatarUrl",
    "roleIds",
    "branchIds",
    "extraPermissions",
    "status",
    "notificationPreferences",
  ];
  const patch: Record<string, unknown> = {};
  for (const key of allowed) {
    if (data[key] !== undefined) patch[key] = data[key];
  }

  const user = await User.findByIdAndUpdate(id, { $set: patch, $inc: { permissionsVersion: 1 } }, { new: true })
    .populate("roleIds", "name slug")
    .populate("branchIds", "name code");

  await writeAudit({
    organizationId: before.organizationId,
    actorId: actor.id,
    module: "user",
    entityType: "user",
    entityId: id,
    action: "update",
    before: { name: before.name, roleIds: before.roleIds, status: before.status },
    after: patch,
    ip: actor.ip,
    requestId: actor.requestId,
  });

  return user;
}

export async function deactivateUser(id: string, actor: { id?: string; organizationId?: string | null }) {
  const filter: Record<string, unknown> = { _id: id, deletedAt: null };
  if (actor.organizationId) filter.organizationId = actor.organizationId;
  const user = await User.findOneAndUpdate(filter, { $set: { status: "suspended" } }, { new: true });
  if (!user) throw new NotFoundError("User not found");
  await bumpPermissionsVersion(id);
  await writeAudit({
    organizationId: user.organizationId,
    actorId: actor.id,
    module: "user",
    entityType: "user",
    entityId: id,
    action: "deactivate",
  });
  return user;
}

export async function assignRoles(
  id: string,
  roleIds: string[],
  actor: { id?: string; organizationId?: string | null },
) {
  const user = await updateUser(id, { roleIds }, actor);
  await writeAudit({
    organizationId: actor.organizationId,
    actorId: actor.id,
    module: "user",
    entityType: "user",
    entityId: id,
    action: "role_assignment",
    after: { roleIds },
  });
  return user;
}

export async function listRoles(organizationId?: string | null) {
  return Role.find({
    $or: [{ organizationId: organizationId || null }, { organizationId: null }, { isSystem: true }],
    status: "active",
  }).sort({ name: 1 });
}

export async function createRole(
  data: { name: string; slug: string; description?: string; permissions: string[] },
  organizationId?: string | null,
  actorId?: string,
) {
  const role = await Role.create({
    ...data,
    organizationId: organizationId || null,
    isSystem: false,
  });
  await writeAudit({
    organizationId: organizationId || undefined,
    actorId,
    module: "role",
    entityType: "role",
    entityId: role._id.toString(),
    action: "create",
    after: role.toObject(),
  });
  return role;
}

export async function updateRole(
  id: string,
  data: Partial<{ name: string; description: string; permissions: string[]; status: string }>,
  actorId?: string,
) {
  const before = await Role.findById(id);
  if (!before) throw new NotFoundError("Role not found");
  if (before.isSystem && data.permissions) {
    // allow permission updates on org clones only; system templates stay editable for platform admin
  }
  const role = await Role.findByIdAndUpdate(id, { $set: data }, { new: true });
  await writeAudit({
    organizationId: before.organizationId || undefined,
    actorId,
    module: "role",
    entityType: "role",
    entityId: id,
    action: "permission_update",
    before: { permissions: before.permissions },
    after: data,
  });
  return role;
}

export async function acceptInvite(token: string, password: string) {
  const user = await User.findOne({
    inviteTokenHash: hashToken(token),
    inviteExpiresAt: { $gt: new Date() },
    status: "invited",
  }).select("+inviteTokenHash +passwordHash");
  if (!user) throw new ValidationAppError("Invalid or expired invite");

  user.passwordHash = await hashPassword(password);
  user.status = "active";
  user.emailVerified = true;
  user.emailVerifiedAt = new Date();
  user.inviteTokenHash = undefined;
  user.inviteExpiresAt = undefined;
  await user.save();
  return { accepted: true, email: user.email };
}
