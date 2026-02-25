import { Hono } from 'hono';
import { z } from 'zod';
import { validate, requireRole, getRequestId, getValidatedBody, ok, ApiError, paginationSchema } from '@accounting/sdk';
import type { AppEnv } from '@accounting/sdk';
import { dealService } from './services/deal.service.js';
import { quoteService } from './services/quote.service.js';
import { orderService } from './services/order.service.js';
import { licenseKeyService } from './services/license-key.service.js';
import { agreementService } from './services/agreement.service.js';
import { invoiceService } from './services/invoice.service.js';
import { createDealSchema, updateDealSchema } from './validators/deal.schema.js';
import { createQuoteSchema, updateQuoteSchema } from './validators/quote.schema.js';
import { createOrderFromQuoteSchema, updateOrderSchema, confirmOrderSchema } from './validators/order.schema.js';
import { createLicenseKeyBodySchema, revokeKeySchema } from './validators/license-key.schema.js';
import type { CreateLicenseKeyBody } from './validators/license-key.schema.js';
import { createAgreementSchema, updateAgreementSchema, signAgreementSchema } from './validators/agreement.schema.js';
import { createInvoiceSchema, updateInvoiceSchema } from './validators/invoice.schema.js';

export const pipelineRoutes = new Hono<AppEnv>();

// ============================================================
// Helper: extract username from auth context
// ============================================================
function getUsername(c: { get(key: 'user'): { username?: string; email?: string } | undefined }): string | undefined {
  const user = c.get('user');
  return user?.username ?? user?.email ?? undefined;
}

// ============================================================
// Deal list filter schema
// ============================================================
const dealListSchema = z.object({
  status: z.string().optional(),
  customer_name: z.string().optional(),
  assigned_to: z.string().optional(),
});

// ============================================================
// 5.1 商談 (Deal) API
// ============================================================

pipelineRoutes.post('/pipeline/deals', requireRole('admin', 'editor'), validate(createDealSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createDealSchema>>(c);
  const result = await dealService.create(body, getUsername(c));
  c.set('audit', { action: 'create', targetTable: 'pipeline_deals', targetId: result.dealId, newValues: result });
  return ok(c, result, 201);
});

pipelineRoutes.get('/pipeline/deals', async (c) => {
  const query = c.req.query();
  const filters = dealListSchema.safeParse(query);
  if (!filters.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', filters.error.flatten());
  const pagination = paginationSchema.safeParse(query);
  if (!pagination.success) throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', pagination.error.flatten());
  const { data, total } = await dealService.list(filters.data, pagination.data);
  return ok(c, data, 200, { page: pagination.data.page, per_page: pagination.data.per_page, total, request_id: getRequestId(c) });
});

pipelineRoutes.get('/pipeline/deals/:id', async (c) => {
  const result = await dealService.get(c.req.param('id'));
  return ok(c, result, 200);
});

pipelineRoutes.put('/pipeline/deals/:id', requireRole('admin', 'editor'), validate(updateDealSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateDealSchema>>(c);
  const result = await dealService.update(c.req.param('id'), body);
  c.set('audit', { action: 'update', targetTable: 'pipeline_deals', targetId: result.dealId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.delete('/pipeline/deals/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await dealService.delete(c.req.param('id'));
  c.set('audit', { action: 'delete', targetTable: 'pipeline_deals', targetId: result.dealId, newValues: result });
  return ok(c, result, 200);
});

// Deal status transitions
for (const action of ['qualify', 'propose', 'win', 'lose', 'cancel'] as const) {
  pipelineRoutes.post(`/pipeline/deals/:id/${action}`, requireRole('admin', 'editor'), async (c) => {
    const result = await dealService.transition(c.req.param('id'), action);
    c.set('audit', { action, targetTable: 'pipeline_deals', targetId: result.dealId, newValues: result });
    return ok(c, result, 200);
  });
}

// Deal → Quotes listing
pipelineRoutes.get('/pipeline/deals/:id/quotes', async (c) => {
  const result = await quoteService.listByDeal(c.req.param('id'));
  return ok(c, result, 200);
});

// ============================================================
// Quote list filter schema
// ============================================================
const quoteListSchema = z.object({
  status: z.string().optional(),
  deal_id: z.string().uuid().optional(),
});

// ============================================================
// 5.2 見積書 (Quote) API
// ============================================================

pipelineRoutes.post('/pipeline/quotes', requireRole('admin', 'editor'), validate(createQuoteSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createQuoteSchema>>(c);
  const result = await quoteService.create(body, getUsername(c));
  c.set('audit', { action: 'create', targetTable: 'pipeline_quotes', targetId: result.quoteId, newValues: result });
  return ok(c, result, 201);
});

pipelineRoutes.get('/pipeline/quotes', async (c) => {
  const query = c.req.query();
  const filters = quoteListSchema.safeParse(query);
  if (!filters.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', filters.error.flatten());
  const pagination = paginationSchema.safeParse(query);
  if (!pagination.success) throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', pagination.error.flatten());
  const { data, total } = await quoteService.list(filters.data, pagination.data);
  return ok(c, data, 200, { page: pagination.data.page, per_page: pagination.data.per_page, total, request_id: getRequestId(c) });
});

pipelineRoutes.get('/pipeline/quotes/:id', async (c) => {
  const result = await quoteService.get(c.req.param('id'));
  return ok(c, result, 200);
});

pipelineRoutes.put('/pipeline/quotes/:id', requireRole('admin', 'editor'), validate(updateQuoteSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateQuoteSchema>>(c);
  const result = await quoteService.update(c.req.param('id'), body);
  c.set('audit', { action: 'update', targetTable: 'pipeline_quotes', targetId: result.quoteId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.delete('/pipeline/quotes/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await quoteService.delete(c.req.param('id'));
  c.set('audit', { action: 'delete', targetTable: 'pipeline_quotes', targetId: result.quoteId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/quotes/:id/send', requireRole('admin', 'editor'), async (c) => {
  const result = await quoteService.send(c.req.param('id'));
  c.set('audit', { action: 'send', targetTable: 'pipeline_quotes', targetId: result.quoteId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/quotes/:id/accept', requireRole('admin', 'editor'), async (c) => {
  const result = await quoteService.accept(c.req.param('id'));
  c.set('audit', { action: 'accept', targetTable: 'pipeline_quotes', targetId: result.quoteId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/quotes/:id/reject', requireRole('admin', 'editor'), async (c) => {
  const result = await quoteService.reject(c.req.param('id'));
  c.set('audit', { action: 'reject', targetTable: 'pipeline_quotes', targetId: result.quoteId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/quotes/:id/revise', requireRole('admin', 'editor'), async (c) => {
  const result = await quoteService.revise(c.req.param('id'), getUsername(c));
  c.set('audit', { action: 'revise', targetTable: 'pipeline_quotes', targetId: result.quoteId, newValues: result });
  return ok(c, result, 201);
});

// ============================================================
// Order list filter schema
// ============================================================
const orderListSchema = z.object({
  status: z.string().optional(),
  customer_name: z.string().optional(),
  deal_id: z.string().uuid().optional(),
  agreement_id: z.string().uuid().optional(),
});

const cancelOrderSchema = z.object({
  reason: z.string().min(1).max(2000).optional().default('Order cancelled'),
});

// ============================================================
// 5.3 発注書 (Order) API
// ============================================================

pipelineRoutes.post('/pipeline/orders/from-quote', requireRole('admin', 'editor'), validate(createOrderFromQuoteSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createOrderFromQuoteSchema>>(c);
  const result = await orderService.createFromQuote(body, getUsername(c));
  c.set('audit', { action: 'create', targetTable: 'pipeline_orders', targetId: result.orderId, newValues: result });
  return ok(c, result, 201);
});

pipelineRoutes.get('/pipeline/orders', async (c) => {
  const query = c.req.query();
  const filters = orderListSchema.safeParse(query);
  if (!filters.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', filters.error.flatten());
  const pagination = paginationSchema.safeParse(query);
  if (!pagination.success) throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', pagination.error.flatten());
  const { data, total } = await orderService.list(filters.data, pagination.data);
  return ok(c, data, 200, { page: pagination.data.page, per_page: pagination.data.per_page, total, request_id: getRequestId(c) });
});

pipelineRoutes.get('/pipeline/orders/:id', async (c) => {
  const result = await orderService.get(c.req.param('id'));
  return ok(c, result, 200);
});

pipelineRoutes.put('/pipeline/orders/:id', requireRole('admin', 'editor'), validate(updateOrderSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateOrderSchema>>(c);
  const result = await orderService.update(c.req.param('id'), body);
  c.set('audit', { action: 'update', targetTable: 'pipeline_orders', targetId: result.orderId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.delete('/pipeline/orders/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await orderService.delete(c.req.param('id'));
  c.set('audit', { action: 'delete', targetTable: 'pipeline_orders', targetId: result.orderId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/orders/:id/confirm', requireRole('admin', 'editor'), validate(confirmOrderSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof confirmOrderSchema>>(c);
  const result = await orderService.confirm(c.req.param('id'), body);
  c.set('audit', { action: 'confirm', targetTable: 'pipeline_orders', targetId: result.orderId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/orders/:id/fulfill', requireRole('admin', 'editor'), async (c) => {
  const result = await orderService.fulfill(c.req.param('id'));
  c.set('audit', { action: 'fulfill', targetTable: 'pipeline_orders', targetId: result.orderId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/orders/:id/complete', requireRole('admin', 'editor'), async (c) => {
  const result = await orderService.complete(c.req.param('id'));
  c.set('audit', { action: 'complete', targetTable: 'pipeline_orders', targetId: result.orderId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/orders/:id/cancel', requireRole('admin', 'editor'), validate(cancelOrderSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof cancelOrderSchema>>(c);
  const result = await orderService.cancel(c.req.param('id'), body.reason);
  c.set('audit', { action: 'cancel', targetTable: 'pipeline_orders', targetId: result.orderId, newValues: result });
  return ok(c, result, 200);
});

// ============================================================
// License Key list filter schema
// ============================================================
const licenseListSchema = z.object({
  status: z.string().optional(),
  order_id: z.string().uuid().optional(),
  license_type: z.string().optional(),
});

// ============================================================
// 5.4 ライセンスキー (License Key) API
// ============================================================

// Issue license key for an order (order_id from URL path, not body)
pipelineRoutes.post('/pipeline/orders/:orderId/licenses', requireRole('admin', 'editor'), validate(createLicenseKeyBodySchema), async (c) => {
  const body = getValidatedBody<CreateLicenseKeyBody>(c);
  const result = await licenseKeyService.issue({ ...body, order_id: c.req.param('orderId') }, getUsername(c));
  c.set('audit', { action: 'issue', targetTable: 'pipeline_license_keys', targetId: result.licenseKeyId, newValues: result });
  return ok(c, result, 201);
});

// List license keys for an order (viewer+ required for license key access)
pipelineRoutes.get('/pipeline/orders/:orderId/licenses', requireRole('admin', 'editor', 'viewer'), async (c) => {
  const result = await licenseKeyService.listByOrder(c.req.param('orderId'));
  return ok(c, result, 200);
});

// All license keys (searchable, viewer+ required)
pipelineRoutes.get('/pipeline/licenses', requireRole('admin', 'editor', 'viewer'), async (c) => {
  const query = c.req.query();
  const filters = licenseListSchema.safeParse(query);
  if (!filters.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', filters.error.flatten());
  const pagination = paginationSchema.safeParse(query);
  if (!pagination.success) throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', pagination.error.flatten());
  const { data, total } = await licenseKeyService.list(filters.data, pagination.data);
  return ok(c, data, 200, { page: pagination.data.page, per_page: pagination.data.per_page, total, request_id: getRequestId(c) });
});

pipelineRoutes.get('/pipeline/licenses/:id', requireRole('admin', 'editor', 'viewer'), async (c) => {
  const result = await licenseKeyService.get(c.req.param('id'));
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/licenses/:id/activate', requireRole('admin', 'editor'), async (c) => {
  const result = await licenseKeyService.activate(c.req.param('id'));
  c.set('audit', { action: 'activate', targetTable: 'pipeline_license_keys', targetId: result.licenseKeyId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/licenses/:id/revoke', requireRole('admin', 'editor'), validate(revokeKeySchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof revokeKeySchema>>(c);
  const result = await licenseKeyService.revoke(c.req.param('id'), body);
  c.set('audit', { action: 'revoke', targetTable: 'pipeline_license_keys', targetId: result.licenseKeyId, newValues: result });
  return ok(c, result, 200);
});

// ============================================================
// Agreement list filter schema
// ============================================================
const agreementListSchema = z.object({
  status: z.string().optional(),
  customer_name: z.string().optional(),
});

// ============================================================
// 5.5 利用規約契約 (Agreement) API
// ============================================================

pipelineRoutes.post('/pipeline/agreements', requireRole('admin', 'editor'), validate(createAgreementSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createAgreementSchema>>(c);
  const result = await agreementService.create(body, getUsername(c));
  c.set('audit', { action: 'create', targetTable: 'pipeline_agreements', targetId: result.agreementId, newValues: result });
  return ok(c, result, 201);
});

pipelineRoutes.get('/pipeline/agreements', async (c) => {
  const query = c.req.query();
  const filters = agreementListSchema.safeParse(query);
  if (!filters.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', filters.error.flatten());
  const pagination = paginationSchema.safeParse(query);
  if (!pagination.success) throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', pagination.error.flatten());
  const { data, total } = await agreementService.list(filters.data, pagination.data);
  return ok(c, data, 200, { page: pagination.data.page, per_page: pagination.data.per_page, total, request_id: getRequestId(c) });
});

pipelineRoutes.get('/pipeline/agreements/:id', async (c) => {
  const result = await agreementService.get(c.req.param('id'));
  return ok(c, result, 200);
});

pipelineRoutes.put('/pipeline/agreements/:id', requireRole('admin', 'editor'), validate(updateAgreementSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateAgreementSchema>>(c);
  const result = await agreementService.update(c.req.param('id'), body);
  c.set('audit', { action: 'update', targetTable: 'pipeline_agreements', targetId: result.agreementId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.delete('/pipeline/agreements/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await agreementService.delete(c.req.param('id'));
  c.set('audit', { action: 'delete', targetTable: 'pipeline_agreements', targetId: result.agreementId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/agreements/:id/send', requireRole('admin', 'editor'), async (c) => {
  const result = await agreementService.send(c.req.param('id'));
  c.set('audit', { action: 'send', targetTable: 'pipeline_agreements', targetId: result.agreementId, newValues: result });
  return ok(c, result, 200);
});

// BRA-04: sign requires admin only (per permission model in requirements)
pipelineRoutes.post('/pipeline/agreements/:id/sign', requireRole('admin'), validate(signAgreementSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof signAgreementSchema>>(c);
  const result = await agreementService.sign(c.req.param('id'), body);
  c.set('audit', { action: 'sign', targetTable: 'pipeline_agreements', targetId: result.agreementId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/agreements/:id/terminate', requireRole('admin', 'editor'), async (c) => {
  const result = await agreementService.terminate(c.req.param('id'));
  c.set('audit', { action: 'terminate', targetTable: 'pipeline_agreements', targetId: result.agreementId, newValues: result });
  return ok(c, result, 200);
});

// ============================================================
// Invoice list filter schema
// ============================================================
const invoiceListSchema = z.object({
  status: z.string().optional(),
  order_id: z.string().uuid().optional(),
});

// ============================================================
// 5.6 請求書 (Invoice) API
// ============================================================

pipelineRoutes.post('/pipeline/invoices', requireRole('admin', 'editor'), validate(createInvoiceSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createInvoiceSchema>>(c);
  const result = await invoiceService.create(body, getUsername(c));
  c.set('audit', { action: 'create', targetTable: 'pipeline_invoices', targetId: result.pipelineInvoiceId, newValues: result });
  return ok(c, result, 201);
});

// receivables must be defined before :id to avoid route conflict
pipelineRoutes.get('/pipeline/invoices/receivables', async (c) => {
  const query = c.req.query();
  const pagination = paginationSchema.safeParse(query);
  if (!pagination.success) throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', pagination.error.flatten());
  const { data, total } = await invoiceService.receivables(pagination.data);
  return ok(c, data, 200, { page: pagination.data.page, per_page: pagination.data.per_page, total, request_id: getRequestId(c) });
});

pipelineRoutes.get('/pipeline/invoices', async (c) => {
  const query = c.req.query();
  const filters = invoiceListSchema.safeParse(query);
  if (!filters.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', filters.error.flatten());
  const pagination = paginationSchema.safeParse(query);
  if (!pagination.success) throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', pagination.error.flatten());
  const { data, total } = await invoiceService.list(filters.data, pagination.data);
  return ok(c, data, 200, { page: pagination.data.page, per_page: pagination.data.per_page, total, request_id: getRequestId(c) });
});

pipelineRoutes.get('/pipeline/invoices/:id', async (c) => {
  const result = await invoiceService.get(c.req.param('id'));
  return ok(c, result, 200);
});

pipelineRoutes.put('/pipeline/invoices/:id', requireRole('admin', 'editor'), validate(updateInvoiceSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateInvoiceSchema>>(c);
  const result = await invoiceService.update(c.req.param('id'), body);
  c.set('audit', { action: 'update', targetTable: 'pipeline_invoices', targetId: result.pipelineInvoiceId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.delete('/pipeline/invoices/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await invoiceService.delete(c.req.param('id'));
  c.set('audit', { action: 'delete', targetTable: 'pipeline_invoices', targetId: result.pipelineInvoiceId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/invoices/:id/send', requireRole('admin', 'editor'), async (c) => {
  const result = await invoiceService.send(c.req.param('id'));
  c.set('audit', { action: 'send', targetTable: 'pipeline_invoices', targetId: result.pipelineInvoiceId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/invoices/:id/pay', requireRole('admin', 'editor'), async (c) => {
  const result = await invoiceService.pay(c.req.param('id'));
  c.set('audit', { action: 'pay', targetTable: 'pipeline_invoices', targetId: result.pipelineInvoiceId, newValues: result });
  return ok(c, result, 200);
});

pipelineRoutes.post('/pipeline/invoices/:id/void', requireRole('admin', 'editor'), async (c) => {
  const result = await invoiceService.void(c.req.param('id'));
  c.set('audit', { action: 'void', targetTable: 'pipeline_invoices', targetId: result.pipelineInvoiceId, newValues: result });
  return ok(c, result, 200);
});
