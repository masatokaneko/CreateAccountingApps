import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { getValidatedBody, ok } from '../helpers.js';
import { accountService } from '../../services/account.service.js';
import { createAccountSchema, updateAccountSchema } from '../../validators/account.schema.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const listSchema = z.object({
  is_active: z.coerce.boolean().optional(),
  account_type: z.string().optional(),
  parent_id: z.string().uuid().nullable().optional(),
  search: z.string().optional(),
  flat: z.coerce.boolean().optional(),
});

export const accountRoutes = new Hono<AppEnv>();

accountRoutes.get('/accounts', async (c) => {
  const parsed = listSchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await accountService.listAccounts(parsed.data);
  return ok(c, result, 200);
});

accountRoutes.post('/accounts', requireRole('admin'), validate(createAccountSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createAccountSchema>>(c);
  const result = await accountService.createAccount(body);
  c.set('audit', {
    action: 'create',
    targetTable: 'accounts',
    targetId: result.accountId,
    newValues: result,
  });
  return ok(c, result, 201);
});

accountRoutes.get('/accounts/:id', async (c) => {
  const result = await accountService.getAccount(c.req.param('id'));
  return ok(c, result, 200);
});

accountRoutes.patch('/accounts/:id', requireRole('admin'), validate(updateAccountSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateAccountSchema>>(c);
  const result = await accountService.updateAccount(c.req.param('id'), body);
  c.set('audit', {
    action: 'update',
    targetTable: 'accounts',
    targetId: result.accountId,
    newValues: result,
  });
  return ok(c, result, 200);
});

accountRoutes.post('/accounts/:id/deactivate', requireRole('admin'), async (c) => {
  const result = await accountService.deactivateAccount(c.req.param('id'));
  c.set('audit', {
    action: 'deactivate',
    targetTable: 'accounts',
    targetId: result.accountId,
    newValues: result,
  });
  return ok(c, result, 200);
});

accountRoutes.post('/accounts/:id/activate', requireRole('admin'), async (c) => {
  const result = await accountService.activateAccount(c.req.param('id'));
  c.set('audit', {
    action: 'activate',
    targetTable: 'accounts',
    targetId: result.accountId,
    newValues: result,
  });
  return ok(c, result, 200);
});

accountRoutes.delete('/accounts/:id', requireRole('admin'), async (c) => {
  const result = await accountService.deactivateAccount(c.req.param('id'));
  c.set('audit', {
    action: 'delete',
    targetTable: 'accounts',
    targetId: result.accountId,
    newValues: result,
  });
  return ok(c, result, 200);
});
