import type { Request, Response, NextFunction } from "express";
import { parsePagination } from "../helpers/pagination.helper.js";

/** Attach parsed pagination to `req.pagination` */
export function pagination(defaults = { page: 1, limit: 20 }) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.pagination = parsePagination(req, defaults);
    next();
  };
}
