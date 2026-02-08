import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { getValidatedBody, ok } from '../helpers.js';
import { pluginService } from '../../services/plugin.service.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const pluginSchema = z.object({
  name: z.string().min(1).max(100),
  version: z.string().min(1).max(20),
  description: z.string().optional(),
  author: z.string().optional(),
  entry_point: z.string().min(1).max(500),
  permissions: z.array(z.string()).optional(),
  hooks: z.array(z.string()).optional(),
  config_schema: z.record(z.unknown()).optional(),
  config_values: z.record(z.unknown()).optional(),
});

export const pluginRoutes = new Hono<AppEnv>();

pluginRoutes.post('/plugins', requireRole('admin'), validate(pluginSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof pluginSchema>>(c);
  const result = await pluginService.register({
    name: body.name,
    version: body.version,
    description: body.description ?? null,
    author: body.author ?? null,
    entryPoint: body.entry_point,
    permissions: body.permissions ?? [],
    hooks: body.hooks ?? [],
    configSchema: body.config_schema ?? {},
    configValues: body.config_values ?? {},
    status: 'registered',
    errorMessage: null,
    lastHealthCheck: null,
  });
  return ok(c, result, 201);
});

pluginRoutes.get('/plugins', async (c) => {
  const parsed = z
    .object({ status: z.string().optional(), search: z.string().optional() })
    .safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await pluginService.list(parsed.data);
  return ok(c, result, 200);
});

pluginRoutes.get('/plugins/:id', async (c) => {
  const result = await pluginService.get(c.req.param('id'));
  return ok(c, result, 200);
});

pluginRoutes.post('/plugins/:id/activate', requireRole('admin'), async (c) => {
  const result = await pluginService.activate(c.req.param('id'));
  return ok(c, result, 200);
});

pluginRoutes.post('/plugins/:id/deactivate', requireRole('admin'), async (c) => {
  const result = await pluginService.deactivate(c.req.param('id'));
  return ok(c, result, 200);
});

pluginRoutes.delete('/plugins/:id', requireRole('admin'), async (c) => {
  const result = await pluginService.uninstall(c.req.param('id'));
  return ok(c, result, 200);
});
