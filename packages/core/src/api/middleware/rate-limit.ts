import type { MiddlewareHandler } from 'hono';
import { ApiError } from '../errors.js';
import { getEnv } from '../../config/env.js';
import type { AppEnv } from '../types.js';

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export const rateLimitMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const env = getEnv();
  const max = env.RATE_LIMIT_MAX;
  const windowMs = env.RATE_LIMIT_WINDOW_MS;

  const user = c.get('user');
  const key = user?.userId ?? c.req.header('x-forwarded-for') ?? 'anonymous';
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    bucket.count += 1;
    if (bucket.count > max) {
      throw new ApiError('RATE_LIMITED', 'Rate limit exceeded');
    }
  }

  return next();
};
