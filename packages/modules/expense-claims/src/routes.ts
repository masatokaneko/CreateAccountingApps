import { Hono } from 'hono';
import { z } from 'zod';
import { validate, requireRole, getRequestId, getValidatedBody, ok, ApiError, paginationSchema } from '@accounting/sdk';
import type { AppEnv } from '@accounting/sdk';
import { expenseClaimService } from './services/expense-claim.service.js';
import { createExpenseClaimSchema, updateExpenseClaimSchema } from './validators/expense-claim.schema.js';

const listSchema = z.object({
  status: z.string().optional(),
  claimant_name: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  search: z.string().optional(),
});

export const expenseClaimRoutes = new Hono<AppEnv>();

expenseClaimRoutes.post('/expense-claims', requireRole('admin', 'editor'), validate(createExpenseClaimSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createExpenseClaimSchema>>(c);
  const user = c.get('user');
  const result = await expenseClaimService.createExpenseClaim(body, user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'create',
    targetTable: 'expense_claims',
    targetId: result.claimId,
    newValues: result,
  });
  return ok(c, result, 201);
});

expenseClaimRoutes.get('/expense-claims', async (c) => {
  const query = c.req.query();
  const filtersParsed = listSchema.safeParse(query);
  if (!filtersParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid query', filtersParsed.error.flatten());
  }
  const paginationParsed = paginationSchema.safeParse(query);
  if (!paginationParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', paginationParsed.error.flatten());
  }
  const { data, total } = await expenseClaimService.listExpenseClaims(filtersParsed.data, paginationParsed.data);
  return ok(c, data, 200, {
    page: paginationParsed.data.page,
    per_page: paginationParsed.data.per_page,
    total,
    request_id: getRequestId(c),
  });
});

expenseClaimRoutes.get('/expense-claims/:id', async (c) => {
  const result = await expenseClaimService.getExpenseClaim(c.req.param('id'));
  return ok(c, result, 200);
});

expenseClaimRoutes.put('/expense-claims/:id', requireRole('admin', 'editor'), validate(updateExpenseClaimSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateExpenseClaimSchema>>(c);
  const result = await expenseClaimService.updateExpenseClaim(c.req.param('id'), body);
  c.set('audit', {
    action: 'update',
    targetTable: 'expense_claims',
    targetId: result.claimId,
    newValues: result,
  });
  return ok(c, result, 200);
});

expenseClaimRoutes.delete('/expense-claims/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await expenseClaimService.deleteExpenseClaim(c.req.param('id'));
  c.set('audit', {
    action: 'delete',
    targetTable: 'expense_claims',
    targetId: result.claimId,
    newValues: result,
  });
  return ok(c, result, 200);
});

expenseClaimRoutes.post('/expense-claims/:id/submit', requireRole('admin', 'editor'), async (c) => {
  const result = await expenseClaimService.submitExpenseClaim(c.req.param('id'));
  c.set('audit', {
    action: 'submit',
    targetTable: 'expense_claims',
    targetId: result.claimId,
    newValues: result,
  });
  return ok(c, result, 200);
});

expenseClaimRoutes.post('/expense-claims/:id/approve', requireRole('admin'), async (c) => {
  const user = c.get('user');
  const result = await expenseClaimService.approveExpenseClaim(c.req.param('id'), user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'approve',
    targetTable: 'expense_claims',
    targetId: result.claimId,
    newValues: result,
  });
  return ok(c, result, 200);
});

expenseClaimRoutes.post('/expense-claims/:id/reimburse', requireRole('admin', 'editor'), async (c) => {
  const user = c.get('user');
  const result = await expenseClaimService.reimburseExpenseClaim(c.req.param('id'), user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'reimburse',
    targetTable: 'expense_claims',
    targetId: result.claimId,
    newValues: result,
  });
  return ok(c, result, 200);
});
