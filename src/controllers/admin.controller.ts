import type { Request, Response } from "express";
import * as orgService from "../services/organization.service.js";
import * as branchService from "../services/branch.service.js";
import * as userService from "../services/user.service.js";
import { sendSuccess, sendCreated, sendPaginated } from "../utils/response.js";
import { PERMISSION_CATALOG } from "../constants/index.js";
import { uploadToCloudinary } from "../helpers/cloudinary.helper.js";
import { User } from "../models/user.model.js";
import { NotFoundError } from "../utils/AppError.js";
import { AuditLog } from "../models/auditLog.model.js";

const paramId = (req: Request) => String(req.params.id);

// Organizations
export async function listOrgs(req: Request, res: Response) {
  if (req.auth?.isSuperAdmin) {
    return sendSuccess(res, await orgService.listOrganizations());
  }
  const id = req.auth?.companyId;
  if (!id) return sendSuccess(res, []);
  return sendSuccess(res, [await orgService.getOrganization(id)]);
}

export async function getOrg(req: Request, res: Response) {
  const id = paramId(req) || req.auth?.companyId;
  return sendSuccess(res, await orgService.getOrganization(id!));
}

export async function createOrg(req: Request, res: Response) {
  const org = await orgService.createOrganization(req.body, {
    id: req.auth?.userId,
    requestId: req.requestId,
    ip: req.ip,
  });
  return sendCreated(res, org, "Organization created");
}

export async function updateOrg(req: Request, res: Response) {
  const id = paramId(req) || req.auth?.companyId!;
  const org = await orgService.updateOrganization(id, req.body, {
    id: req.auth?.userId,
    requestId: req.requestId,
    ip: req.ip,
  });
  return sendSuccess(res, org, "Organization updated");
}

export async function uploadOrgLogo(req: Request, res: Response) {
  if (!req.file) throw new NotFoundError("No file uploaded");
  const uploaded = await uploadToCloudinary(req.file.path, {
    folder: `${req.auth?.companyId}/organization`,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
  });
  const id = paramId(req) || req.auth?.companyId!;
  const org = await orgService.updateOrganization(id, { logoUrl: uploaded.url }, { id: req.auth?.userId });
  return sendSuccess(res, org, "Logo updated");
}

// Branches
export async function listBranches(req: Request, res: Response) {
  const organizationId = (req.query.organizationId as string) || req.auth?.companyId!;
  const { items, meta } = await branchService.listBranches(req, organizationId);
  return sendPaginated(res, items, meta);
}

export async function getBranch(req: Request, res: Response) {
  return sendSuccess(res, await branchService.getBranch(paramId(req), req.auth?.companyId || undefined));
}

export async function createBranch(req: Request, res: Response) {
  const organizationId = req.auth?.companyId!;
  const branch = await branchService.createBranch(organizationId, req.body, {
    id: req.auth?.userId,
    requestId: req.requestId,
    ip: req.ip,
  });
  return sendCreated(res, branch, "Branch created");
}

export async function updateBranch(req: Request, res: Response) {
  const branch = await branchService.updateBranch(paramId(req), req.auth?.companyId!, req.body, {
    id: req.auth?.userId,
    requestId: req.requestId,
    ip: req.ip,
  });
  return sendSuccess(res, branch, "Branch updated");
}

export async function deleteBranch(req: Request, res: Response) {
  return sendSuccess(
    res,
    await branchService.softDeleteBranch(paramId(req), req.auth?.companyId!, req.auth?.userId),
    "Branch deleted",
  );
}

// Users
export async function listUsers(req: Request, res: Response) {
  const orgId = req.auth?.isSuperAdmin ? (req.query.organizationId as string) : req.auth?.companyId;
  const { items, meta } = await userService.listUsers(req, orgId);
  return sendPaginated(res, items, meta);
}

export async function getUser(req: Request, res: Response) {
  return sendSuccess(
    res,
    await userService.getUser(paramId(req), req.auth?.isSuperAdmin ? undefined : req.auth?.companyId),
  );
}

export async function createUser(req: Request, res: Response) {
  const user = await userService.createUser(req.body, {
    id: req.auth?.userId,
    organizationId: req.auth?.companyId,
    requestId: req.requestId,
    ip: req.ip,
  });
  return sendCreated(res, user, "User created");
}

export async function inviteUser(req: Request, res: Response) {
  const result = await userService.inviteUser(req.body, {
    id: req.auth?.userId,
    organizationId: req.auth?.companyId,
    requestId: req.requestId,
    ip: req.ip,
  });
  return sendCreated(res, result, "Invitation sent");
}

export async function updateUser(req: Request, res: Response) {
  const user = await userService.updateUser(paramId(req), req.body, {
    id: req.auth?.userId,
    organizationId: req.auth?.isSuperAdmin ? undefined : req.auth?.companyId,
    requestId: req.requestId,
    ip: req.ip,
  });
  return sendSuccess(res, user, "User updated");
}

export async function deactivateUser(req: Request, res: Response) {
  return sendSuccess(
    res,
    await userService.deactivateUser(paramId(req), {
      id: req.auth?.userId,
      organizationId: req.auth?.companyId,
    }),
    "User deactivated",
  );
}

export async function assignRoles(req: Request, res: Response) {
  return sendSuccess(
    res,
    await userService.assignRoles(paramId(req), req.body.roleIds || [], {
      id: req.auth?.userId,
      organizationId: req.auth?.companyId,
    }),
    "Roles assigned",
  );
}

export async function acceptInvite(req: Request, res: Response) {
  return sendSuccess(res, await userService.acceptInvite(req.body.token, req.body.password));
}

// Roles & permissions
export async function listRoles(req: Request, res: Response) {
  return sendSuccess(res, await userService.listRoles(req.auth?.companyId));
}

export async function createRole(req: Request, res: Response) {
  return sendCreated(
    res,
    await userService.createRole(req.body, req.auth?.companyId, req.auth?.userId),
    "Role created",
  );
}

export async function updateRole(req: Request, res: Response) {
  return sendSuccess(
    res,
    await userService.updateRole(paramId(req), req.body, req.auth?.userId),
    "Role updated",
  );
}

export async function listPermissions(_req: Request, res: Response) {
  return sendSuccess(
    res,
    PERMISSION_CATALOG.map((key) => {
      const [module, action] = key.split(".");
      return { key, module, action };
    }),
  );
}

// Profile
export async function getProfile(req: Request, res: Response) {
  const user = await User.findById(req.auth!.userId)
    .populate("roleIds", "name slug")
    .populate("branchIds", "name code")
    .populate("organizationId", "name code logoUrl");
  if (!user) throw new NotFoundError("User not found");
  return sendSuccess(res, user);
}

export async function updateProfile(req: Request, res: Response) {
  const user = await User.findByIdAndUpdate(req.auth!.userId, { $set: req.body }, { new: true });
  return sendSuccess(res, user, "Profile updated");
}

export async function uploadAvatar(req: Request, res: Response) {
  if (!req.file) throw new NotFoundError("No file uploaded");
  const uploaded = await uploadToCloudinary(req.file.path, {
    folder: `${req.auth?.companyId}/avatars`,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
  });
  const user = await User.findByIdAndUpdate(
    req.auth!.userId,
    { $set: { avatarUrl: uploaded.url } },
    { new: true },
  );
  return sendSuccess(res, user, "Avatar updated");
}

export async function activityTimeline(req: Request, res: Response) {
  const id = req.params.id ? paramId(req) : req.auth!.userId;
  const logs = await AuditLog.find({
    $or: [{ actorId: id }, { entityId: id }],
  })
    .sort({ createdAt: -1 })
    .limit(50);
  return sendSuccess(res, logs);
}
