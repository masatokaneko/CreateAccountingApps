import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { getValidatedBody, ok } from '../helpers.js';
import { masterRepo } from '../../repositories/master.repo.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const rateSchema = z.object({
  base_currency: z.string().length(3),
  target_currency: z.string().length(3),
  rate: z.string().regex(/^\d+(?:\.\d{1,8})?$/),
  rate_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source: z.string().optional(),
});

export const currencyRoutes = new Hono<AppEnv>();

currencyRoutes.get('/currencies', async (c) => {
  const result = await masterRepo.findAllCurrencies();
  return ok(c, result, 200);
});

currencyRoutes.get('/currency-rates', async (c) => {
  const parsed = z
    .object({
      base_currency: z.string().length(3).optional(),
      target_currency: z.string().length(3).optional(),
      date_from: z.string().optional(),
      date_to: z.string().optional(),
    })
    .safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await masterRepo.findRates(parsed.data);
  return ok(c, result, 200);
});

currencyRoutes.post('/currency-rates', requireRole('admin'), validate(rateSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof rateSchema>>(c);
  const result = await masterRepo.createRate({
    baseCurrency: body.base_currency,
    targetCurrency: body.target_currency,
    rate: body.rate,
    rateDate: body.rate_date,
    source: body.source ?? null,
  });
  return ok(c, result, 201);
});
