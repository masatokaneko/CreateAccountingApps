import { Hono } from 'hono';
import { z } from 'zod';
import { ApiError } from '../errors.js';
import { ok } from '../helpers.js';
import { auditService } from '../../services/audit.service.js';
import type { AppEnv } from '../types.js';

const listSchema = z.object({
  user_id: z.string().uuid().optional(),
  action: z.string().optional(),
  target_table: z.string().optional(),
  target_id: z.string().uuid().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
});

export const auditLogRoutes = new Hono<AppEnv>();

auditLogRoutes.get('/audit-logs', async (c) => {
  const parsed = listSchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await auditService.listLogs(parsed.data);
  return ok(c, result, 200);
});
