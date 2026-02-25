import { Hono } from 'hono';
import { z } from 'zod';
import { validate, requireRole, getRequestId, getValidatedBody, ok, ApiError, paginationSchema } from '@accounting/sdk';
import type { AppEnv } from '@accounting/sdk';
import { purchaseOrderService } from './services/purchase-order.service.js';
import { createPurchaseOrderSchema, updatePurchaseOrderSchema } from './validators/purchase-order.schema.js';

const listSchema = z.object({
  status: z.string().optional(),
  supplier_name: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  search: z.string().optional(),
});

export const purchaseOrderRoutes = new Hono<AppEnv>();

purchaseOrderRoutes.post('/purchase-orders', requireRole('admin', 'editor'), validate(createPurchaseOrderSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createPurchaseOrderSchema>>(c);
  const user = c.get('user');
  const result = await purchaseOrderService.createPurchaseOrder(body, user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'create',
    targetTable: 'purchase_orders',
    targetId: result.poId,
    newValues: result,
  });
  return ok(c, result, 201);
});

purchaseOrderRoutes.get('/purchase-orders', async (c) => {
  const query = c.req.query();
  const filtersParsed = listSchema.safeParse(query);
  if (!filtersParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid query', filtersParsed.error.flatten());
  }
  const paginationParsed = paginationSchema.safeParse(query);
  if (!paginationParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', paginationParsed.error.flatten());
  }
  const { data, total } = await purchaseOrderService.listPurchaseOrders(filtersParsed.data, paginationParsed.data);
  return ok(c, data, 200, {
    page: paginationParsed.data.page,
    per_page: paginationParsed.data.per_page,
    total,
    request_id: getRequestId(c),
  });
});

purchaseOrderRoutes.get('/purchase-orders/payables', async (c) => {
  const query = c.req.query();
  const paginationParsed = paginationSchema.safeParse(query);
  if (!paginationParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', paginationParsed.error.flatten());
  }
  const { data, total } = await purchaseOrderService.getPayables(paginationParsed.data);
  return ok(c, data, 200, {
    page: paginationParsed.data.page,
    per_page: paginationParsed.data.per_page,
    total,
    request_id: getRequestId(c),
  });
});

purchaseOrderRoutes.get('/purchase-orders/:id', async (c) => {
  const result = await purchaseOrderService.getPurchaseOrder(c.req.param('id'));
  return ok(c, result, 200);
});

purchaseOrderRoutes.put('/purchase-orders/:id', requireRole('admin', 'editor'), validate(updatePurchaseOrderSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updatePurchaseOrderSchema>>(c);
  const result = await purchaseOrderService.updatePurchaseOrder(c.req.param('id'), body);
  c.set('audit', {
    action: 'update',
    targetTable: 'purchase_orders',
    targetId: result.poId,
    newValues: result,
  });
  return ok(c, result, 200);
});

purchaseOrderRoutes.delete('/purchase-orders/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await purchaseOrderService.deletePurchaseOrder(c.req.param('id'));
  c.set('audit', {
    action: 'delete',
    targetTable: 'purchase_orders',
    targetId: result.poId,
    newValues: result,
  });
  return ok(c, result, 200);
});

purchaseOrderRoutes.post('/purchase-orders/:id/order', requireRole('admin', 'editor'), async (c) => {
  const result = await purchaseOrderService.orderPurchaseOrder(c.req.param('id'));
  c.set('audit', {
    action: 'order',
    targetTable: 'purchase_orders',
    targetId: result.poId,
    newValues: result,
  });
  return ok(c, result, 200);
});

purchaseOrderRoutes.post('/purchase-orders/:id/receive', requireRole('admin', 'editor'), async (c) => {
  const user = c.get('user');
  const result = await purchaseOrderService.receivePurchaseOrder(c.req.param('id'), user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'receive',
    targetTable: 'purchase_orders',
    targetId: result.poId,
    newValues: result,
  });
  return ok(c, result, 200);
});

purchaseOrderRoutes.post('/purchase-orders/:id/pay', requireRole('admin', 'editor'), async (c) => {
  const user = c.get('user');
  const result = await purchaseOrderService.payPurchaseOrder(c.req.param('id'), user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'pay',
    targetTable: 'purchase_orders',
    targetId: result.poId,
    newValues: result,
  });
  return ok(c, result, 200);
});
