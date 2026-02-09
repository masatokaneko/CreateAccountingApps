import { pgTable, uuid, varchar, text, date, numeric, jsonb, timestamp, index, smallint, uniqueIndex } from 'drizzle-orm/pg-core';

export const taxClasses = pgTable('tax_classes', {
  taxClassId: uuid('tax_class_id').primaryKey().defaultRandom(),
  taxCode: varchar('tax_code', { length: 20 }).notNull(),
});

export const quotes = pgTable('quotes', {
  quoteId: uuid('quote_id').primaryKey().defaultRandom(),
  quoteNumber: varchar('quote_number', { length: 50 }).notNull(),
  customerName: varchar('customer_name', { length: 200 }).notNull(),
  quoteDate: date('quote_date').notNull(),
  validUntil: date('valid_until'),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  subtotal: numeric('subtotal', { precision: 18, scale: 2 }).notNull().default('0'),
  taxAmount: numeric('tax_amount', { precision: 18, scale: 2 }).notNull().default('0'),
  total: numeric('total', { precision: 18, scale: 2 }).notNull().default('0'),
  notes: text('notes'),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: varchar('created_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('quotes_number_uq').on(table.quoteNumber),
  index('idx_quotes_status').on(table.status),
  index('idx_quotes_date').on(table.quoteDate),
  index('idx_quotes_customer').on(table.customerName),
]);

export const quoteLines = pgTable('quote_lines', {
  quoteLineId: uuid('quote_line_id').primaryKey().defaultRandom(),
  quoteId: uuid('quote_id').notNull().references(() => quotes.quoteId, { onDelete: 'cascade' }),
  itemDescription: text('item_description').notNull(),
  quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 18, scale: 2 }).notNull(),
  amount: numeric('amount', { precision: 18, scale: 2 }).notNull(),
  taxClassId: uuid('tax_class_id').references(() => taxClasses.taxClassId),
  sortOrder: smallint('sort_order').notNull().default(0),
}, (table) => [
  index('idx_qlines_quote').on(table.quoteId),
]);
