import { pgTable, uuid, varchar, text, date, numeric, jsonb, timestamp, index, smallint, uniqueIndex } from 'drizzle-orm/pg-core';

export const taxClasses = pgTable('tax_classes', {
  taxClassId: uuid('tax_class_id').primaryKey().defaultRandom(),
  taxCode: varchar('tax_code', { length: 20 }).notNull(),
});

export const invoices = pgTable('invoices', {
  invoiceId: uuid('invoice_id').primaryKey().defaultRandom(),
  invoiceNumber: varchar('invoice_number', { length: 50 }).notNull(),
  salesOrderId: uuid('sales_order_id'),
  customerName: varchar('customer_name', { length: 200 }).notNull(),
  invoiceDate: date('invoice_date').notNull(),
  dueDate: date('due_date'),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  subtotal: numeric('subtotal', { precision: 18, scale: 2 }).notNull().default('0'),
  taxAmount: numeric('tax_amount', { precision: 18, scale: 2 }).notNull().default('0'),
  total: numeric('total', { precision: 18, scale: 2 }).notNull().default('0'),
  journalId: uuid('journal_id'),
  notes: text('notes'),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: varchar('created_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('invoices_number_uq').on(table.invoiceNumber),
  index('idx_inv_status').on(table.status),
  index('idx_inv_date').on(table.invoiceDate),
  index('idx_inv_customer').on(table.customerName),
  index('idx_inv_so').on(table.salesOrderId),
]);

export const invoiceLines = pgTable('invoice_lines', {
  invoiceLineId: uuid('invoice_line_id').primaryKey().defaultRandom(),
  invoiceId: uuid('invoice_id').notNull().references(() => invoices.invoiceId, { onDelete: 'cascade' }),
  itemDescription: text('item_description').notNull(),
  quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 18, scale: 2 }).notNull(),
  amount: numeric('amount', { precision: 18, scale: 2 }).notNull(),
  taxClassId: uuid('tax_class_id').references(() => taxClasses.taxClassId),
  accountCode: varchar('account_code', { length: 20 }).notNull().default('4100'),
  sortOrder: smallint('sort_order').notNull().default(0),
}, (table) => [
  index('idx_invlines_invoice').on(table.invoiceId),
]);
