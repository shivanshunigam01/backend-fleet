import { AuditLog } from "../models/auditLog.model.js";
import type { Types } from "mongoose";

export async function writeAudit(input: {
  organizationId?: Types.ObjectId | string | null;
  actorId?: Types.ObjectId | string | null;
  module: string;
  entityType: string;
  entityId?: string;
  action: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  reason?: string;
}) {
  try {
    await AuditLog.create({
      organizationId: input.organizationId || undefined,
      actorId: input.actorId || undefined,
      module: input.module,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      before: input.before,
      after: input.after,
      ip: input.ip,
      userAgent: input.userAgent,
      requestId: input.requestId,
      reason: input.reason,
    });
  } catch {
    // never block business flow on audit failure
  }
}
