import type { Request, Response, NextFunction } from "express";
import { buildSortQuery } from "../helpers/sort.helper.js";

/** Attach sort object to `req.sortQuery` */
export function sort(defaultSort: Record<string, 1 | -1> = { createdAt: -1 }) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.sortQuery = buildSortQuery(req, defaultSort);
    next();
  };
}
