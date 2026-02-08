import type { MiddlewareHandler } from 'hono';
import { ApiError } from '../errors.js';
import { authService } from '../../services/auth.service.js';
import type { AppEnv } from '../types.js';

const PUBLIC_PATHS = new Set(['/health', '/auth/login', '/auth/refresh']);

export const authMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const path = c.req.path;
  if (c.req.method === 'OPTIONS' || PUBLIC_PATHS.has(path)) {
    c.set('authType', 'none');
    return next();
  }

  const authHeader = c.req.header('Authorization');
  if (!authHeader) {
    throw new ApiError('UNAUTHORIZED', 'Authorization header required');
  }

  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new ApiError('UNAUTHORIZED', 'Invalid Authorization header');
  }

  if (token.startsWith('ak_')) {
    const raw = token.slice(3);
    const [prefix] = raw.split('.', 1);
    if (!prefix) throw new ApiError('UNAUTHORIZED', 'Invalid API key');
    const user = await authService.validateApiKey(prefix, token);
    c.set('user', user);
    c.set('authType', 'api_key');
    return next();
  }

  const user = await authService.validateJwt(token);
  c.set('user', user);
  c.set('authType', 'jwt');
  return next();
};
