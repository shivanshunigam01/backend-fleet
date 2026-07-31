import type { Request, Response, NextFunction } from "express";
import { ForbiddenError, UnauthorizedError } from "../utils/AppError.js";
import { hasPermission as checkPerm } from "../services/permission.service.js";

export function hasPermission(...required: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) return next(new UnauthorizedError());
    if (req.auth.isSuperAdmin || req.auth.permissions.includes("*")) return next();
    const ok = required.every((p) => checkPerm(req.auth!.permissions, p));
    if (!ok) return next(new ForbiddenError(`Missing permission: ${required.join(", ")}`));
    next();
  };
}

export function isSuperAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth?.isSuperAdmin && !req.auth?.permissions.includes("*")) {
    return next(new ForbiddenError("Super Admin required"));
  }
  next();
}

export function isOrganizationAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) return next(new UnauthorizedError());
  if (req.auth.isSuperAdmin || req.auth.permissions.includes("*")) return next();
  const adminRoles = ["Organization Admin", "Company Owner", "Platform Admin"];
  if (req.auth.roles.some((r) => adminRoles.includes(r))) return next();
  if (checkPerm(req.auth.permissions, "Organization.Update")) return next();
  next(new ForbiddenError("Organization Admin required"));
}

export function isBranchManager(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) return next(new UnauthorizedError());
  if (req.auth.isSuperAdmin || req.auth.permissions.includes("*")) return next();
  if (req.auth.roles.includes("Branch Manager") || checkPerm(req.auth.permissions, "Branch.Update")) {
    return next();
  }
  next(new ForbiddenError("Branch Manager required"));
}
