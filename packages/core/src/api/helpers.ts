import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiResponse, PaginationMeta } from '../types/api.js';

export function getRequestId(c: Context): string {
  const existing = c.get('requestId');
  if (existing) return existing;
  const requestId = crypto.randomUUID();
  c.set('requestId', requestId);
  return requestId;
}

export function ok<T>(c: Context, data: T, status: ContentfulStatusCode = 200, meta?: PaginationMeta) {
  const response: ApiResponse<T> = meta
    ? { ok: true, data, meta }
    : { ok: true, data };
  return c.json(response, status);
}

export function getValidatedBody<T>(c: Context): T {
  return c.get('validatedBody') as T;
}
