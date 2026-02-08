import { Hono } from 'hono';
import { ok } from '../helpers.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const PERMISSIONS: Record<string, string[]> = {
  admin: ['*'],
  editor: [
    'journals:read',
    'journals:write',
    'accounts:read',
    'accounts:write',
    'reports:read',
    'documents:read',
    'documents:write',
    'tags:write',
    'tags:read',
  ],
  viewer: ['journals:read', 'accounts:read', 'reports:read', 'documents:read'],
  ai_agent: ['journals:read', 'ai:read', 'ai:write'],
};

export const rbacRoutes = new Hono<AppEnv>();

rbacRoutes.get('/rbac/permissions', async (c) => {
  const user = c.get('user');
  if (!user) throw new ApiError('UNAUTHORIZED', 'Authentication required');
  return ok(c, { role: user.role, permissions: PERMISSIONS[user.role] ?? [] }, 200);
});
