import { Hono } from 'hono';
import { ok } from '../helpers.js';
import { reportService } from '../../services/report.service.js';
import type { AppEnv } from '../types.js';

export const fiscalPeriodRoutes = new Hono<AppEnv>();

fiscalPeriodRoutes.get('/fiscal-periods', async (c) => {
  const result = await reportService.getFiscalPeriods();
  return ok(c, result, 200);
});
