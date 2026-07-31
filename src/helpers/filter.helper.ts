import type { Request } from "express";

/**
 * Build filter object from `filters[field]=value` or flat query keys in allowlist.
 * Always safe — only allowlisted keys are applied.
 */
export function buildFilterQuery(
  req: Request,
  allowlist: string[],
): Record<string, unknown> {
  const filter: Record<string, unknown> = {};
  const nested = req.query.filters;

  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    for (const key of allowlist) {
      const value = (nested as Record<string, unknown>)[key];
      if (value !== undefined && value !== "") {
        filter[key] = value;
      }
    }
  }

  for (const key of allowlist) {
    if (req.query[key] !== undefined && req.query[key] !== "") {
      filter[key] = req.query[key];
    }
  }

  // Date range helpers
  if (req.query.from || req.query.to) {
    const range: Record<string, Date> = {};
    if (req.query.from) range.$gte = new Date(String(req.query.from));
    if (req.query.to) range.$lte = new Date(String(req.query.to));
    filter.createdAt = range;
  }

  return filter;
}
