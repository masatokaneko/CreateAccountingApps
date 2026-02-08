import type { MiddlewareHandler } from 'hono';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

export const rbacMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  return next();
};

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
