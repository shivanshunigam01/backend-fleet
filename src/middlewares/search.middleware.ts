import type { Request, Response, NextFunction } from "express";
import { buildSearchFilter } from "../helpers/search.helper.js";

/** Attach search `$or` filter to `req.searchQuery` */
export function search(fields: string[], minLength = 2) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.searchQuery = buildSearchFilter(req, fields, minLength);
    next();
  };
}
