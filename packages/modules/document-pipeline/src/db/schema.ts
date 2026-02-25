import { pgTable, uuid, varchar, text, date, numeric, boolean, integer, jsonb, timestamp, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// ============================================================
// pipeline_deals — 商談
// ============================================================
export const pipelineDeals = pgTable('pipeline_deals', {
  dealId: uuid('deal_id').primaryKey().defaultRandom(),
  dealNumber: varchar('deal_number', { length: 50 }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  customerName: varchar('customer_name', { length: 200 }).notNull(),
  customerContact: varchar('customer_contact', { length: 200 }),
  customerEmail: varchar('customer_email', { length: 200 }),
  status: varchar('status', { length: 20 }).notNull().default('open'),
  expectedAmount: numeric('expected_amount', { precision: 18, scale: 2 }),
  expectedCloseDate: date('expected_close_date'),
  assignedTo: varchar('assigned_to', { length: 200 }),
  notes: text('notes'),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: varchar('created_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (table) => [
  uniqueIndex('pipeline_deals_number_uq').on(table.dealNumber),
  index('idx_pipeline_deals_status').on(table.status),
  index('idx_pipeline_deals_customer').on(table.customerName),
  index('idx_pipeline_deals_created').on(table.createdAt),
]);

// ============================================================
// pipeline_quotes — 見積書（freee リンク管理）
// ============================================================
export const pipelineQuotes = pgTable('pipeline_quotes', {
  quoteId: uuid('quote_id').primaryKey().defaultRandom(),
  dealId: uuid('deal_id').notNull().references(() => pipelineDeals.dealId, { onDelete: 'cascade' }),
  revision: integer('revision').notNull().default(1),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  title: varchar('title', { length: 300 }).notNull(),
  freeeUrl: varchar('freee_url', { length: 1000 }).notNull(),
  freeeDealId: varchar('freee_deal_id', { length: 100 }),
  amount: numeric('amount', { precision: 18, scale: 2 }),
  validUntil: date('valid_until'),
  notes: text('notes'),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: varchar('created_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (table) => [
  index('idx_pipeline_quotes_deal').on(table.dealId),
  index('idx_pipeline_quotes_status').on(table.status),
  // Partial unique: only one accepted quote per deal
  uniqueIndex('pipeline_quotes_deal_accepted_uq')
    .on(table.dealId)
    .where(sql`status = 'accepted'`),
  // Unique revision per deal (prevents concurrent duplicate revisions)
  uniqueIndex('pipeline_quotes_deal_revision_uq')
    .on(table.dealId, table.revision),
]);

// ============================================================
// pipeline_agreements — 利用規約契約（Google Drive / Box リンク管理）
// ============================================================
export const pipelineAgreements = pgTable('pipeline_agreements', {
  agreementId: uuid('agreement_id').primaryKey().defaultRandom(),
  agreementNumber: varchar('agreement_number', { length: 50 }).notNull(),
  title: varchar('title', { length: 300 }).notNull(),
  customerName: varchar('customer_name', { length: 200 }).notNull(),
  version: varchar('version', { length: 20 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  effectiveDate: date('effective_date').notNull(),
  expiryDate: date('expiry_date'),
  autoRenew: boolean('auto_renew').notNull().default(false),
  documentUrl: varchar('document_url', { length: 1000 }).notNull(),
  documentSource: varchar('document_source', { length: 20 }).notNull(),
  signedAt: timestamp('signed_at', { withTimezone: true }),
  signedBy: varchar('signed_by', { length: 200 }),
  notes: text('notes'),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: varchar('created_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (table) => [
  uniqueIndex('pipeline_agreements_number_uq').on(table.agreementNumber),
  index('idx_pipeline_agreements_status').on(table.status),
  index('idx_pipeline_agreements_customer').on(table.customerName),
]);

// ============================================================
// pipeline_orders — 発注書（Google Drive / Box リンク管理）
// ============================================================
export const pipelineOrders = pgTable('pipeline_orders', {
  orderId: uuid('order_id').primaryKey().defaultRandom(),
  orderNumber: varchar('order_number', { length: 50 }).notNull(),
  dealId: uuid('deal_id').notNull().references(() => pipelineDeals.dealId),
  quoteId: uuid('quote_id').notNull().references(() => pipelineQuotes.quoteId),
  agreementId: uuid('agreement_id').references(() => pipelineAgreements.agreementId),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  customerName: varchar('customer_name', { length: 200 }).notNull(),
  orderDate: date('order_date').notNull(),
  amount: numeric('amount', { precision: 18, scale: 2 }),
  documentUrl: varchar('document_url', { length: 1000 }).notNull(),
  documentSource: varchar('document_source', { length: 20 }).notNull(),
  paymentTerms: varchar('payment_terms', { length: 100 }),
  notes: text('notes'),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: varchar('created_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (table) => [
  uniqueIndex('pipeline_orders_number_uq').on(table.orderNumber),
  uniqueIndex('pipeline_orders_quote_uq').on(table.quoteId),
  index('idx_pipeline_orders_deal').on(table.dealId),
  index('idx_pipeline_orders_status').on(table.status),
  index('idx_pipeline_orders_agreement').on(table.agreementId),
]);

// ============================================================
// pipeline_license_keys — ライセンスキー（実データ台帳管理）
// ============================================================
export const pipelineLicenseKeys = pgTable('pipeline_license_keys', {
  licenseKeyId: uuid('license_key_id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => pipelineOrders.orderId, { onDelete: 'cascade' }),
  keyValue: varchar('key_value', { length: 500 }).notNull(),
  productName: varchar('product_name', { length: 200 }).notNull(),
  productCode: varchar('product_code', { length: 100 }),
  licenseType: varchar('license_type', { length: 20 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('issued'),
  issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  activatedAt: timestamp('activated_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  revokeReason: text('revoke_reason'),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: varchar('created_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('pipeline_license_keys_value_uq').on(table.keyValue),
  index('idx_pipeline_lk_order').on(table.orderId),
  index('idx_pipeline_lk_status').on(table.status),
  index('idx_pipeline_lk_type').on(table.licenseType),
]);

// ============================================================
// pipeline_invoices — 請求書（freee リンク管理）
// ============================================================
export const pipelineInvoices = pgTable('pipeline_invoices', {
  pipelineInvoiceId: uuid('pipeline_invoice_id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => pipelineOrders.orderId),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  title: varchar('title', { length: 300 }).notNull(),
  freeeUrl: varchar('freee_url', { length: 1000 }).notNull(),
  freeeInvoiceId: varchar('freee_invoice_id', { length: 100 }),
  amount: numeric('amount', { precision: 18, scale: 2 }),
  invoiceDate: date('invoice_date'),
  dueDate: date('due_date'),
  notes: text('notes'),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: varchar('created_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (table) => [
  // Partial unique: one non-voided invoice per order
  uniqueIndex('pipeline_invoices_order_uq')
    .on(table.orderId)
    .where(sql`status != 'voided'`),
  index('idx_pipeline_invoices_status').on(table.status),
  index('idx_pipeline_invoices_order').on(table.orderId),
]);
