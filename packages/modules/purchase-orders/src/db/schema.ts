import { pgTable, uuid, varchar, text, date, numeric, jsonb, timestamp, index, smallint, uniqueIndex } from 'drizzle-orm/pg-core';

export const purchaseOrders = pgTable('purchase_orders', {
  poId: uuid('po_id').primaryKey().defaultRandom(),
  poNumber: varchar('po_number', { length: 50 }).notNull(),
  supplierName: varchar('supplier_name', { length: 200 }).notNull(),
  orderDate: date('order_date').notNull(),
  expectedDate: date('expected_date'),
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
  uniqueIndex('po_number_uq').on(table.poNumber),
  index('idx_po_status').on(table.status),
  index('idx_po_date').on(table.orderDate),
  index('idx_po_supplier').on(table.supplierName),
]);

export const purchaseOrderLines = pgTable('purchase_order_lines', {
  lineId: uuid('line_id').primaryKey().defaultRandom(),
  poId: uuid('po_id').notNull().references(() => purchaseOrders.poId, { onDelete: 'cascade' }),
  itemDescription: text('item_description').notNull(),
  quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 18, scale: 2 }).notNull(),
  amount: numeric('amount', { precision: 18, scale: 2 }).notNull(),
  taxClassId: uuid('tax_class_id'),
  accountCode: varchar('account_code', { length: 20 }).notNull().default('7100'),
  sortOrder: smallint('sort_order').notNull().default(0),
}, (table) => [
  index('idx_polines_po').on(table.poId),
]);
