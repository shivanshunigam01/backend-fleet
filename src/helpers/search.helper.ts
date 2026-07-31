import type { Request } from "express";

/**
 * Build a Mongo `$or` regex search across allowlisted fields.
 * Query param: `q` or `search`
 */
export function buildSearchFilter(
  req: Request,
  fields: string[],
  minLength = 2,
): Record<string, unknown> {
  const q = String(req.query.q || req.query.search || "").trim();
  if (!q || q.length < minLength || !fields.length) return {};

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return {
    $or: fields.map((field) => ({
      [field]: { $regex: escaped, $options: "i" },
    })),
  };
}
