import { pgTable, uuid, varchar, text, date, numeric, jsonb, timestamp, index, smallint, uniqueIndex } from 'drizzle-orm/pg-core';

export const taxClasses = pgTable('tax_classes', {
  taxClassId: uuid('tax_class_id').primaryKey().defaultRandom(),
  taxCode: varchar('tax_code', { length: 20 }).notNull(),
});

export const salesOrders = pgTable('sales_orders', {
  salesOrderId: uuid('sales_order_id').primaryKey().defaultRandom(),
  orderNumber: varchar('order_number', { length: 50 }).notNull(),
  quoteId: uuid('quote_id'),
  customerName: varchar('customer_name', { length: 200 }).notNull(),
  orderDate: date('order_date').notNull(),
  deliveryDate: date('delivery_date'),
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
  uniqueIndex('sales_orders_number_uq').on(table.orderNumber),
  index('idx_so_status').on(table.status),
  index('idx_so_date').on(table.orderDate),
  index('idx_so_customer').on(table.customerName),
  index('idx_so_quote').on(table.quoteId),
]);

export const salesOrderLines = pgTable('sales_order_lines', {
  salesOrderLineId: uuid('sales_order_line_id').primaryKey().defaultRandom(),
  salesOrderId: uuid('sales_order_id').notNull().references(() => salesOrders.salesOrderId, { onDelete: 'cascade' }),
  itemDescription: text('item_description').notNull(),
  quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 18, scale: 2 }).notNull(),
  amount: numeric('amount', { precision: 18, scale: 2 }).notNull(),
  taxClassId: uuid('tax_class_id').references(() => taxClasses.taxClassId),
  sortOrder: smallint('sort_order').notNull().default(0),
}, (table) => [
  index('idx_solines_order').on(table.salesOrderId),
]);
