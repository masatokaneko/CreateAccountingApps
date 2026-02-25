import { Hono } from 'hono';
import { ok } from '../helpers.js';
import { ApiError } from '../errors.js';
import { requireRole } from '../middleware/rbac.js';
import { fiscalPeriodService } from '../../services/fiscal-period.service.js';
import { periodParamSchema } from '../../validators/fiscal-period.schema.js';
import type { AppEnv } from '../types.js';

export const fiscalPeriodRoutes = new Hono<AppEnv>();

fiscalPeriodRoutes.get('/fiscal-periods', async (c) => {
  const result = await fiscalPeriodService.listPeriods();
  return ok(c, result, 200);
});

fiscalPeriodRoutes.get('/fiscal-periods/:period', async (c) => {
  const parsed = periodParamSchema.safeParse({ period: c.req.param('period') });
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid period format', parsed.error.flatten());
  const result = await fiscalPeriodService.getPeriod(parsed.data.period);
  return ok(c, result, 200);
});

fiscalPeriodRoutes.post('/fiscal-periods/:period/close', requireRole('admin'), async (c) => {
  const parsed = periodParamSchema.safeParse({ period: c.req.param('period') });
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid period format', parsed.error.flatten());
  const user = c.get('user');
  const result = await fiscalPeriodService.closePeriod(parsed.data.period, user?.username);
  return ok(c, result, 200);
});

fiscalPeriodRoutes.post('/fiscal-periods/:period/reopen', requireRole('admin'), async (c) => {
  const parsed = periodParamSchema.safeParse({ period: c.req.param('period') });
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid period format', parsed.error.flatten());
  const result = await fiscalPeriodService.reopenPeriod(parsed.data.period);
  return ok(c, result, 200);
});
