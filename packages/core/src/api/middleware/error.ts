import type { MiddlewareHandler } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { getRequestId } from '../helpers.js';
import { ApiError, statusForError, toApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

export const errorMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  try {
    await next();
  } catch (err) {
    const requestId = getRequestId(c);
    const apiError = toApiError(err);
    const status = statusForError(apiError) as ContentfulStatusCode;
    const payload = apiError.toResponse(requestId);
    return c.json({ ok: false, error: payload }, status);
  }
};

export function assertOk(value: unknown, message: string): asserts value {
  if (!value) throw new ApiError('INTERNAL_ERROR', message);
}
