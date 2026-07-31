import type { Request, Response, NextFunction } from "express";
import { buildFilterQuery } from "../helpers/filter.helper.js";

/** Attach allowlisted filters to `req.filterQuery` */
export function filter(allowlist: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.filterQuery = buildFilterQuery(req, allowlist);
    next();
  };
}
