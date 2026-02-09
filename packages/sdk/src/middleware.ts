import type { MiddlewareHandler } from 'hono';
import type { ZodTypeAny } from 'zod';
import { ApiError } from './errors.js';
import type { AppEnv } from './hono-types.js';

export function validate(schema: ZodTypeAny): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const body = await c.req.json();
    const result = schema.safeParse(body);
    if (!result.success) {
      throw new ApiError('VALIDATION_ERROR', 'Validation failed', result.error.flatten());
    }
    c.set('validatedBody', result.data);
    return next();
  };
}

export function requireRole(...roles: string[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) throw new ApiError('UNAUTHORIZED', 'Authentication required');
    if (!roles.includes(user.role)) {
      throw new ApiError('FORBIDDEN', 'Insufficient role');
    }
    return next();
  };
}
