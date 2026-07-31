import type { Request } from "express";

/** Parse `sort=field:asc,other:desc` into Mongo sort object */
export function buildSortQuery(req: Request, defaultSort: Record<string, 1 | -1> = { createdAt: -1 }) {
  const sortRaw = String(req.query.sort || "");
  if (!sortRaw) return defaultSort;

  const sort: Record<string, 1 | -1> = {};
  for (const part of sortRaw.split(",")) {
    const [field, dir] = part.split(":");
    if (field?.trim()) {
      sort[field.trim()] = dir === "asc" ? 1 : -1;
    }
  }
  return Object.keys(sort).length ? sort : defaultSort;
}
