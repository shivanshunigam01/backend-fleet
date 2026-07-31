import type { Request } from "express";

/** Standard API envelope */
export type ApiResponseBody<T = unknown> = {
  success: boolean;
  message: string;
  data: T | null;
  errors: unknown;
  meta: Record<string, unknown>;
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type PaginationQuery = {
  page: number;
  limit: number;
  skip: number;
  sort: Record<string, 1 | -1>;
};

/** Placeholder auth context — populated by future auth module */
export type AuthContext = {
  userId: string;
  companyId?: string | null;
  roles: string[];
  permissions: string[];
  branchIds: string[];
  isSuperAdmin: boolean;
};

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      auth?: AuthContext;
      pagination?: PaginationQuery;
      filterQuery?: Record<string, unknown>;
      searchQuery?: Record<string, unknown>;
      sortQuery?: Record<string, 1 | -1>;
    }
  }
}

export type { Request };
