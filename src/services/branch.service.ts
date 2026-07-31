import { Branch } from "../models/branch.model.js";
import { NotFoundError, ConflictError } from "../utils/AppError.js";
import { writeAudit } from "./audit.service.js";
import { parsePagination, buildPaginationMeta } from "../helpers/pagination.helper.js";
import type { Request } from "express";

export async function listBranches(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) {
    filter.$or = [
      { name: new RegExp(String(req.query.q), "i") },
      { code: new RegExp(String(req.query.q), "i") },
    ];
  }
  const [items, total] = await Promise.all([
    Branch.find(filter).populate("managerId", "name email").sort(sort).skip(skip).limit(limit),
    Branch.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getBranch(id: string, organizationId?: string) {
  const filter: Record<string, unknown> = { _id: id, deletedAt: null };
  if (organizationId) filter.organizationId = organizationId;
  const branch = await Branch.findOne(filter).populate("managerId", "name email");
  if (!branch) throw new NotFoundError("Branch not found");
  return branch;
}

export async function createBranch(
  organizationId: string,
  data: Record<string, unknown>,
  actor: { id?: string; requestId?: string; ip?: string },
) {
  try {
    const branch = await Branch.create({ ...data, organizationId });
    await writeAudit({
      organizationId,
      actorId: actor.id,
      module: "branch",
      entityType: "branch",
      entityId: branch._id.toString(),
      action: "create",
      after: branch.toObject(),
      ip: actor.ip,
      requestId: actor.requestId,
    });
    return branch;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ConflictError("Branch code already exists");
    throw err;
  }
}

export async function updateBranch(
  id: string,
  organizationId: string,
  data: Record<string, unknown>,
  actor: { id?: string; requestId?: string; ip?: string },
) {
  const before = await Branch.findOne({ _id: id, organizationId, deletedAt: null });
  if (!before) throw new NotFoundError("Branch not found");
  const branch = await Branch.findByIdAndUpdate(id, { $set: data }, { new: true });
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "branch",
    entityType: "branch",
    entityId: id,
    action: "update",
    before: before.toObject(),
    after: branch?.toObject(),
    ip: actor.ip,
    requestId: actor.requestId,
  });
  return branch;
}

export async function softDeleteBranch(id: string, organizationId: string, actorId?: string) {
  const branch = await Branch.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $set: { deletedAt: new Date(), status: "inactive" } },
    { new: true },
  );
  if (!branch) throw new NotFoundError("Branch not found");
  await writeAudit({
    organizationId,
    actorId,
    module: "branch",
    entityType: "branch",
    entityId: id,
    action: "delete",
  });
  return branch;
}
