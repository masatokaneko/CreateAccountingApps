import { Hono } from 'hono';
import { z } from 'zod';
import { ApiError } from '../errors.js';
import { ok } from '../helpers.js';
import { reportService } from '../../services/report.service.js';
import {
  trialBalanceQuerySchema,
  profitLossQuerySchema,
  balanceSheetQuerySchema,
  generalLedgerQuerySchema,
} from '../../validators/report.schema.js';
import { taxSummaryQuerySchema } from '../../validators/tax-report.schema.js';
import { cashFlowQuerySchema } from '../../validators/cashflow-report.schema.js';
import { taxReportService } from '../../services/tax-report.service.js';
import { cashflowReportService } from '../../services/cashflow-report.service.js';
import type { AppEnv } from '../types.js';

export const reportRoutes = new Hono<AppEnv>();

reportRoutes.get('/reports/trial-balance', async (c) => {
  const parsed = trialBalanceQuerySchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await reportService.getTrialBalance(parsed.data);
  return ok(c, result, 200);
});

reportRoutes.get('/reports/profit-loss', async (c) => {
  const parsed = profitLossQuerySchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await reportService.getProfitLoss(parsed.data);
  return ok(c, result, 200);
});

reportRoutes.get('/reports/balance-sheet', async (c) => {
  const parsed = balanceSheetQuerySchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await reportService.getBalanceSheet(parsed.data);
  return ok(c, result, 200);
});

reportRoutes.get('/reports/general-ledger', async (c) => {
  const parsed = generalLedgerQuerySchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await reportService.getGeneralLedger(parsed.data);
  return ok(c, result, 200);
});

reportRoutes.get('/reports/tax-summary', async (c) => {
  const parsed = taxSummaryQuerySchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await taxReportService.getTaxSummary(parsed.data);
  return ok(c, result, 200);
});

reportRoutes.get('/reports/cash-flow', async (c) => {
  const parsed = cashFlowQuerySchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await cashflowReportService.getCashFlow(parsed.data);
  return ok(c, result, 200);
});

reportRoutes.get('/balances', async (c) => {
  const parsed = z
    .object({
      date: z.string().optional(),
      fiscal_period: z.string().optional(),
      account_type: z.string().optional(),
      account_code: z.string().optional(),
    })
    .safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await reportService.getBalances(parsed.data);
  return ok(c, result, 200);
});
