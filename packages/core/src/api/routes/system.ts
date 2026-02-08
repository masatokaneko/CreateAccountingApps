import { Hono } from 'hono';
import { ok } from '../helpers.js';
import { requireRole } from '../middleware/rbac.js';
import type { AppEnv } from '../types.js';

export const systemRoutes = new Hono<AppEnv>();

systemRoutes.get('/system/info', requireRole('admin'), async (c) => {
  const info = {
    uptime_sec: Math.floor(process.uptime()),
    node_version: process.version,
    environment: process.env.NODE_ENV ?? 'development',
    now: new Date().toISOString(),
  };
  return ok(c, info, 200);
});
