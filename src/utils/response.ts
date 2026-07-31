import type { Response } from "express";
import type { ApiResponseBody, PaginationMeta } from "../types/express.d.js";

/**
 * Global API response utility — every endpoint should use these helpers.
 */
export function sendResponse<T>(
  res: Response,
  options: {
    statusCode?: number;
    success?: boolean;
    message?: string;
    data?: T | null;
    errors?: unknown;
    meta?: Record<string, unknown>;
  },
): Response {
  const body: ApiResponseBody<T> = {
    success: options.success ?? true,
    message: options.message ?? "OK",
    data: (options.data ?? null) as T | null,
    errors: options.errors ?? null,
    meta: {
      requestId: res.locals.requestId,
      timestamp: new Date().toISOString(),
      ...(options.meta ?? {}),
    },
  };
  return res.status(options.statusCode ?? 200).json(body);
}

export function sendSuccess<T>(
  res: Response,
  data: T | null = null,
  message = "OK",
  statusCode = 200,
  meta: Record<string, unknown> = {},
): Response {
  return sendResponse(res, { statusCode, success: true, message, data, meta });
}

export function sendCreated<T>(res: Response, data: T, message = "Created"): Response {
  return sendSuccess(res, data, message, 201);
}

export function sendPaginated<T>(
  res: Response,
  data: T[],
  pagination: PaginationMeta,
  message = "OK",
): Response {
  return sendSuccess(res, data, message, 200, { pagination });
}

export function sendFail(
  res: Response,
  statusCode: number,
  message: string,
  code: string,
  errors: unknown = null,
): Response {
  return sendResponse(res, {
    statusCode,
    success: false,
    message,
    data: null,
    errors,
    meta: { code },
  });
}
