import { Hono } from 'hono';
import { z } from 'zod';
import { validate, requireRole, getRequestId, getValidatedBody, ok, ApiError, paginationSchema } from '@accounting/sdk';
import type { AppEnv } from '@accounting/sdk';
import { salesOrderService } from './services/sales-order.service.js';
import { createSalesOrderSchema, updateSalesOrderSchema } from './validators/sales-order.schema.js';

const listSchema = z.object({
  status: z.string().optional(),
  customer_name: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
});

const fromQuoteSchema = z.object({
  quote_id: z.string().uuid(),
  order_number: z.string().min(1).max(50),
});

export const salesOrderRoutes = new Hono<AppEnv>();

salesOrderRoutes.post('/sales-orders', requireRole('admin', 'editor'), validate(createSalesOrderSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createSalesOrderSchema>>(c);
  const user = c.get('user');
  const result = await salesOrderService.createSalesOrder(body, user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'create',
    targetTable: 'sales_orders',
    targetId: result.salesOrderId,
    newValues: result,
  });
  return ok(c, result, 201);
});

salesOrderRoutes.post('/sales-orders/from-quote', requireRole('admin', 'editor'), validate(fromQuoteSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof fromQuoteSchema>>(c);
  const user = c.get('user');
  const result = await salesOrderService.createFromQuote(
    body.quote_id,
    body.order_number,
    user?.username ?? user?.email ?? undefined,
  );
  c.set('audit', {
    action: 'create',
    targetTable: 'sales_orders',
    targetId: result.salesOrderId,
    newValues: result,
  });
  return ok(c, result, 201);
});

salesOrderRoutes.get('/sales-orders', async (c) => {
  const query = c.req.query();
  const filtersParsed = listSchema.safeParse(query);
  if (!filtersParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid query', filtersParsed.error.flatten());
  }
  const paginationParsed = paginationSchema.safeParse(query);
  if (!paginationParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', paginationParsed.error.flatten());
  }
  const { data, total } = await salesOrderService.listSalesOrders(filtersParsed.data, paginationParsed.data);
  return ok(c, data, 200, {
    page: paginationParsed.data.page,
    per_page: paginationParsed.data.per_page,
    total,
    request_id: getRequestId(c),
  });
});

salesOrderRoutes.get('/sales-orders/:id', async (c) => {
  const result = await salesOrderService.getSalesOrder(c.req.param('id'));
  return ok(c, result, 200);
});

salesOrderRoutes.put('/sales-orders/:id', requireRole('admin', 'editor'), validate(updateSalesOrderSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateSalesOrderSchema>>(c);
  const result = await salesOrderService.updateSalesOrder(c.req.param('id'), body);
  c.set('audit', {
    action: 'update',
    targetTable: 'sales_orders',
    targetId: result!.salesOrderId,
    newValues: result,
  });
  return ok(c, result, 200);
});

salesOrderRoutes.delete('/sales-orders/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await salesOrderService.deleteSalesOrder(c.req.param('id'));
  c.set('audit', {
    action: 'delete',
    targetTable: 'sales_orders',
    targetId: result.salesOrderId,
    newValues: result,
  });
  return ok(c, result, 200);
});

salesOrderRoutes.post('/sales-orders/:id/confirm', requireRole('admin', 'editor'), async (c) => {
  const result = await salesOrderService.confirmSalesOrder(c.req.param('id'));
  c.set('audit', {
    action: 'confirm',
    targetTable: 'sales_orders',
    targetId: result.salesOrderId,
    newValues: result,
  });
  return ok(c, result, 200);
});

salesOrderRoutes.post('/sales-orders/:id/ship', requireRole('admin', 'editor'), async (c) => {
  const result = await salesOrderService.shipSalesOrder(c.req.param('id'));
  c.set('audit', {
    action: 'ship',
    targetTable: 'sales_orders',
    targetId: result.salesOrderId,
    newValues: result,
  });
  return ok(c, result, 200);
});

salesOrderRoutes.post('/sales-orders/:id/complete', requireRole('admin', 'editor'), async (c) => {
  const result = await salesOrderService.completeSalesOrder(c.req.param('id'));
  c.set('audit', {
    action: 'complete',
    targetTable: 'sales_orders',
    targetId: result.salesOrderId,
    newValues: result,
  });
  return ok(c, result, 200);
});

salesOrderRoutes.post('/sales-orders/:id/cancel', requireRole('admin', 'editor'), async (c) => {
  const result = await salesOrderService.cancelSalesOrder(c.req.param('id'));
  c.set('audit', {
    action: 'cancel',
    targetTable: 'sales_orders',
    targetId: result.salesOrderId,
    newValues: result,
  });
  return ok(c, result, 200);
});
