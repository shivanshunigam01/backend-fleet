import { Organization } from "../models/organization.model.js";
import { NotFoundError, ConflictError } from "../utils/AppError.js";
import { writeAudit } from "./audit.service.js";
import type { Types } from "mongoose";

export async function listOrganizations(filter: Record<string, unknown> = {}) {
  return Organization.find({ deletedAt: null, ...filter }).sort({ name: 1 });
}

export async function getOrganization(id: string) {
  const org = await Organization.findOne({ _id: id, deletedAt: null });
  if (!org) throw new NotFoundError("Organization not found");
  return org;
}

export async function createOrganization(
  data: Record<string, unknown>,
  actor: { id?: string; requestId?: string; ip?: string },
) {
  try {
    const org = await Organization.create(data);
    await writeAudit({
      organizationId: org._id,
      actorId: actor.id,
      module: "organization",
      entityType: "organization",
      entityId: org._id.toString(),
      action: "create",
      after: org.toObject(),
      ip: actor.ip,
      requestId: actor.requestId,
    });
    return org;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ConflictError("Organization code already exists");
    throw err;
  }
}

export async function updateOrganization(
  id: string,
  data: Record<string, unknown>,
  actor: { id?: string; requestId?: string; ip?: string },
) {
  const before = await Organization.findById(id);
  if (!before || before.deletedAt) throw new NotFoundError("Organization not found");
  const org = await Organization.findByIdAndUpdate(id, { $set: data }, { new: true });
  await writeAudit({
    organizationId: id,
    actorId: actor.id,
    module: "organization",
    entityType: "organization",
    entityId: id,
    action: "update",
    before: before.toObject(),
    after: org?.toObject(),
    ip: actor.ip,
    requestId: actor.requestId,
  });
  return org;
}

export async function softDeleteOrganization(id: string, actorId?: string) {
  const org = await Organization.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), status: "inactive" } },
    { new: true },
  );
  if (!org) throw new NotFoundError("Organization not found");
  await writeAudit({
    organizationId: id as unknown as Types.ObjectId,
    actorId,
    module: "organization",
    entityType: "organization",
    entityId: id,
    action: "delete",
  });
  return org;
}
