import { Hono } from 'hono';
import { z } from 'zod';
import { validate, requireRole, getRequestId, getValidatedBody, ok, ApiError, paginationSchema } from '@accounting/sdk';
import type { AppEnv } from '@accounting/sdk';
import { quoteService } from './services/quote.service.js';
import { createQuoteSchema, updateQuoteSchema } from './validators/quote.schema.js';

const listSchema = z.object({
  status: z.string().optional(),
  customer_name: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
});

const copySchema = z.object({
  quote_number: z.string().min(1).max(50),
});

export const quoteRoutes = new Hono<AppEnv>();

quoteRoutes.post('/quotes', requireRole('admin', 'editor'), validate(createQuoteSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createQuoteSchema>>(c);
  const user = c.get('user');
  const result = await quoteService.createQuote(body, user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'create',
    targetTable: 'quotes',
    targetId: result.quoteId,
    newValues: result,
  });
  return ok(c, result, 201);
});

quoteRoutes.get('/quotes', async (c) => {
  const query = c.req.query();
  const filtersParsed = listSchema.safeParse(query);
  if (!filtersParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid query', filtersParsed.error.flatten());
  }
  const paginationParsed = paginationSchema.safeParse(query);
  if (!paginationParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', paginationParsed.error.flatten());
  }
  const { data, total } = await quoteService.listQuotes(filtersParsed.data, paginationParsed.data);
  return ok(c, data, 200, {
    page: paginationParsed.data.page,
    per_page: paginationParsed.data.per_page,
    total,
    request_id: getRequestId(c),
  });
});

quoteRoutes.get('/quotes/:id', async (c) => {
  const result = await quoteService.getQuote(c.req.param('id'));
  return ok(c, result, 200);
});

quoteRoutes.put('/quotes/:id', requireRole('admin', 'editor'), validate(updateQuoteSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateQuoteSchema>>(c);
  const result = await quoteService.updateQuote(c.req.param('id'), body);
  c.set('audit', {
    action: 'update',
    targetTable: 'quotes',
    targetId: result!.quoteId,
    newValues: result,
  });
  return ok(c, result, 200);
});

quoteRoutes.delete('/quotes/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await quoteService.deleteQuote(c.req.param('id'));
  c.set('audit', {
    action: 'delete',
    targetTable: 'quotes',
    targetId: result.quoteId,
    newValues: result,
  });
  return ok(c, result, 200);
});

quoteRoutes.post('/quotes/:id/send', requireRole('admin', 'editor'), async (c) => {
  const result = await quoteService.sendQuote(c.req.param('id'));
  c.set('audit', {
    action: 'send',
    targetTable: 'quotes',
    targetId: result.quoteId,
    newValues: result,
  });
  return ok(c, result, 200);
});

quoteRoutes.post('/quotes/:id/accept', requireRole('admin', 'editor'), async (c) => {
  const result = await quoteService.acceptQuote(c.req.param('id'));
  c.set('audit', {
    action: 'accept',
    targetTable: 'quotes',
    targetId: result.quoteId,
    newValues: result,
  });
  return ok(c, result, 200);
});

quoteRoutes.post('/quotes/:id/reject', requireRole('admin', 'editor'), async (c) => {
  const result = await quoteService.rejectQuote(c.req.param('id'));
  c.set('audit', {
    action: 'reject',
    targetTable: 'quotes',
    targetId: result.quoteId,
    newValues: result,
  });
  return ok(c, result, 200);
});

quoteRoutes.post('/quotes/:id/copy', requireRole('admin', 'editor'), validate(copySchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof copySchema>>(c);
  const user = c.get('user');
  const result = await quoteService.copyQuote(
    c.req.param('id'),
    body.quote_number,
    user?.username ?? user?.email ?? undefined,
  );
  c.set('audit', {
    action: 'copy',
    targetTable: 'quotes',
    targetId: result.quoteId,
    newValues: result,
  });
  return ok(c, result, 201);
});
