import type { Request } from "express";
import type { PaginationMeta, PaginationQuery } from "../types/express.d.js";

/** Parse page/limit/sort from query string */
export function parsePagination(req: Request, defaults = { page: 1, limit: 20 }): PaginationQuery {
  const page = Math.max(1, Number(req.query.page) || defaults.page);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || defaults.limit));
  const sortRaw = String(req.query.sort || "createdAt:desc");
  const sort: Record<string, 1 | -1> = {};

  for (const part of sortRaw.split(",")) {
    const [field, dir] = part.split(":");
    if (field?.trim()) {
      sort[field.trim()] = dir === "asc" ? 1 : -1;
    }
  }
  if (!Object.keys(sort).length) sort.createdAt = -1;

  return { page, limit, skip: (page - 1) * limit, sort };
}

export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  };
}
