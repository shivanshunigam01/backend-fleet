import type { Request, Response, NextFunction } from "express";
import { ForbiddenError, UnauthorizedError } from "../utils/AppError.js";

/**
 * RBAC authorize middleware — requires `authenticate` first.
 * Pass one or more permission keys; Super Admin bypasses checks.
 */
export function authorize(...requiredPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError());
      return;
    }
    if (req.auth.isSuperAdmin || req.auth.permissions.includes("*")) {
      next();
      return;
    }
    const set = new Set(req.auth.permissions);
    const ok = requiredPermissions.every((p) => set.has(p));
    if (!ok) {
      next(new ForbiddenError(`Missing permission: ${requiredPermissions.join(", ")}`));
      return;
    }
    next();
  };
}

export function authorizeAny(...requiredPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError());
      return;
    }
    if (req.auth.isSuperAdmin || req.auth.permissions.includes("*")) {
      next();
      return;
    }
    const set = new Set(req.auth.permissions);
    const ok = requiredPermissions.some((p) => set.has(p));
    if (!ok) {
      next(new ForbiddenError(`Missing permission: ${requiredPermissions.join(" | ")}`));
      return;
    }
    next();
  };
}
