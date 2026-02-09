import { Hono } from 'hono';
import { ok } from '@accounting/sdk';
import { ApiError } from '@accounting/sdk';
import type { AppEnv } from '@accounting/sdk';
import { dashboardService } from './services/dashboard.service.js';
import { dashboardSummarySchema, monthlyTrendSchema } from './validators/dashboard.schema.js';

export const dashboardRoutes = new Hono<AppEnv>();

dashboardRoutes.get('/dashboard/summary', async (c) => {
  const parsed = dashboardSummarySchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await dashboardService.getSummary(parsed.data.date);
  return ok(c, result, 200);
});

dashboardRoutes.get('/dashboard/monthly-trend', async (c) => {
  const parsed = monthlyTrendSchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await dashboardService.getMonthlyTrend(parsed.data.months);
  return ok(c, result, 200);
});
