import type { Request, Response, NextFunction } from "express";
import { UnauthorizedError } from "../utils/AppError.js";
import { verifyAccessToken } from "../helpers/jwt.helper.js";

/**
 * JWT authentication middleware (foundation stub).
 * Full user/session loading will be added with the Auth module.
 * Currently verifies Bearer token and attaches minimal `req.auth`.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  try {
    const header = req.headers.authorization;
    const cookieToken = req.cookies?.accessToken as string | undefined;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : cookieToken;

    if (!token) {
      throw new UnauthorizedError("Access token required");
    }

    const payload = verifyAccessToken(token);
    req.auth = {
      userId: String(payload.sub),
      companyId: (payload.companyId as string) || (payload.organizationId as string) || null,
      roles: (payload.roles as string[]) || [],
      permissions: (payload.permissions as string[]) || [],
      branchIds: (payload.branchIds as string[]) || [],
      isSuperAdmin: Boolean(payload.isSuperAdmin),
    };
    next();
  } catch (err) {
    next(err);
  }
}

/** Optional auth — continues if no token present */
export function optionalAuthenticate(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const cookieToken = req.cookies?.accessToken as string | undefined;
  if (!header && !cookieToken) return next();
  return authenticate(req, res, next);
}
