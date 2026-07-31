/** Shared domain interfaces (foundation — expand per module later) */

export interface Timestamped {
  createdAt: Date;
  updatedAt: Date;
}

export interface SoftDeletable {
  deletedAt?: Date | null;
}

export interface TenantScoped {
  companyId: string;
  branchId?: string;
}

export interface AuditActor {
  actorId?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
}
