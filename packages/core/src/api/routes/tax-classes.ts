import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { getValidatedBody, ok } from '../helpers.js';
import { masterRepo } from '../../repositories/master.repo.js';
import { createTaxClassSchema, updateTaxClassSchema } from '../../validators/tax-class.schema.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

export const taxClassRoutes = new Hono<AppEnv>();

taxClassRoutes.get('/tax-classes', async (c) => {
  const result = await masterRepo.findAllTaxClasses();
  return ok(c, result, 200);
});

taxClassRoutes.get('/tax-classes/:id', async (c) => {
  const result = await masterRepo.findTaxClassById(c.req.param('id'));
  if (!result) throw new ApiError('NOT_FOUND', 'Tax class not found');
  return ok(c, result, 200);
});

taxClassRoutes.post('/tax-classes', requireRole('admin'), validate(createTaxClassSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createTaxClassSchema>>(c);
  const result = await masterRepo.createTaxClass({
    taxCode: body.tax_code,
    taxName: body.tax_name,
    rate: body.rate,
    taxType: body.tax_type ?? 'both',
    calcMethod: body.calc_method ?? 'exclusive',
    rounding: body.rounding ?? 'round_down',
    isActive: true,
    metadata: {},
  });
  return ok(c, result, 201);
});

taxClassRoutes.put('/tax-classes/:id', requireRole('admin'), validate(updateTaxClassSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateTaxClassSchema>>(c);
  const updated = await masterRepo.updateTaxClass(c.req.param('id'), {
    taxCode: body.tax_code,
    taxName: body.tax_name,
    rate: body.rate,
    taxType: body.tax_type,
    calcMethod: body.calc_method,
    rounding: body.rounding,
  });
  if (!updated) throw new ApiError('NOT_FOUND', 'Tax class not found');
  return ok(c, updated, 200);
});
