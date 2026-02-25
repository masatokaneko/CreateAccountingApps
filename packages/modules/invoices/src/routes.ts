import { Hono } from 'hono';
import { z } from 'zod';
import { validate, requireRole, getRequestId, getValidatedBody, ok, ApiError, paginationSchema } from '@accounting/sdk';
import type { AppEnv } from '@accounting/sdk';
import { invoiceService } from './services/invoice.service.js';
import { createInvoiceSchema, updateInvoiceSchema } from './validators/invoice.schema.js';

const listSchema = z.object({
  status: z.string().optional(),
  customer_name: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
});

const fromSalesOrderSchema = z.object({
  sales_order_id: z.string().uuid(),
  invoice_number: z.string().min(1).max(50),
});

export const invoiceRoutes = new Hono<AppEnv>();

invoiceRoutes.post('/invoices', requireRole('admin', 'editor'), validate(createInvoiceSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createInvoiceSchema>>(c);
  const user = c.get('user');
  const result = await invoiceService.createInvoice(body, user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'create',
    targetTable: 'invoices',
    targetId: result.invoiceId,
    newValues: result,
  });
  return ok(c, result, 201);
});

invoiceRoutes.get('/invoices', async (c) => {
  const query = c.req.query();
  const filtersParsed = listSchema.safeParse(query);
  if (!filtersParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid query', filtersParsed.error.flatten());
  }
  const paginationParsed = paginationSchema.safeParse(query);
  if (!paginationParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', paginationParsed.error.flatten());
  }
  const { data, total } = await invoiceService.listInvoices(filtersParsed.data, paginationParsed.data);
  return ok(c, data, 200, {
    page: paginationParsed.data.page,
    per_page: paginationParsed.data.per_page,
    total,
    request_id: getRequestId(c),
  });
});

invoiceRoutes.get('/invoices/receivables', async (c) => {
  const query = c.req.query();
  const paginationParsed = paginationSchema.safeParse(query);
  if (!paginationParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', paginationParsed.error.flatten());
  }
  const { data, total } = await invoiceService.getReceivables(paginationParsed.data);
  return ok(c, data, 200, {
    page: paginationParsed.data.page,
    per_page: paginationParsed.data.per_page,
    total,
    request_id: getRequestId(c),
  });
});

invoiceRoutes.get('/invoices/:id', async (c) => {
  const result = await invoiceService.getInvoice(c.req.param('id'));
  return ok(c, result, 200);
});

invoiceRoutes.put('/invoices/:id', requireRole('admin', 'editor'), validate(updateInvoiceSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateInvoiceSchema>>(c);
  const result = await invoiceService.updateInvoice(c.req.param('id'), body);
  c.set('audit', {
    action: 'update',
    targetTable: 'invoices',
    targetId: result.invoiceId,
    newValues: result,
  });
  return ok(c, result, 200);
});

invoiceRoutes.delete('/invoices/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await invoiceService.deleteInvoice(c.req.param('id'));
  c.set('audit', {
    action: 'delete',
    targetTable: 'invoices',
    targetId: result.invoiceId,
    newValues: result,
  });
  return ok(c, result, 200);
});

invoiceRoutes.post('/invoices/:id/send', requireRole('admin', 'editor'), async (c) => {
  const user = c.get('user');
  const result = await invoiceService.sendInvoice(c.req.param('id'), user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'send',
    targetTable: 'invoices',
    targetId: result.invoiceId,
    newValues: result,
  });
  return ok(c, result, 200);
});

invoiceRoutes.post('/invoices/:id/pay', requireRole('admin', 'editor'), async (c) => {
  const user = c.get('user');
  const result = await invoiceService.payInvoice(c.req.param('id'), user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'pay',
    targetTable: 'invoices',
    targetId: result.invoiceId,
    newValues: result,
  });
  return ok(c, result, 200);
});

invoiceRoutes.post('/invoices/from-sales-order', requireRole('admin', 'editor'), validate(fromSalesOrderSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof fromSalesOrderSchema>>(c);
  const user = c.get('user');
  const result = await invoiceService.createFromSalesOrder(body.sales_order_id, body.invoice_number, user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'create',
    targetTable: 'invoices',
    targetId: result.invoiceId,
    newValues: result,
  });
  return ok(c, result, 201);
});
