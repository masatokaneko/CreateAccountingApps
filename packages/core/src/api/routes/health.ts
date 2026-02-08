import { Hono } from 'hono';
import { ok } from '../helpers.js';
import type { AppEnv } from '../types.js';

export const healthRoutes = new Hono<AppEnv>();

healthRoutes.get('/health', async (c) => {
  return ok(c, { status: 'ok', timestamp: new Date().toISOString() }, 200);
});
