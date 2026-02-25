import { pgTable, uuid, varchar, text, date, numeric, jsonb, timestamp, index, smallint, uniqueIndex } from 'drizzle-orm/pg-core';

export const expenseClaims = pgTable('expense_claims', {
  claimId: uuid('claim_id').primaryKey().defaultRandom(),
  claimNumber: varchar('claim_number', { length: 50 }).notNull(),
  claimantName: varchar('claimant_name', { length: 200 }).notNull(),
  claimDate: date('claim_date').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  totalAmount: numeric('total_amount', { precision: 18, scale: 2 }).notNull().default('0'),
  journalId: uuid('journal_id'),
  notes: text('notes'),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: varchar('created_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('claims_number_uq').on(table.claimNumber),
  index('idx_claims_status').on(table.status),
  index('idx_claims_date').on(table.claimDate),
  index('idx_claims_claimant').on(table.claimantName),
]);

export const expenseClaimLines = pgTable('expense_claim_lines', {
  lineId: uuid('line_id').primaryKey().defaultRandom(),
  claimId: uuid('claim_id').notNull().references(() => expenseClaims.claimId, { onDelete: 'cascade' }),
  expenseDate: date('expense_date').notNull(),
  description: text('description').notNull(),
  amount: numeric('amount', { precision: 18, scale: 2 }).notNull(),
  taxClassId: uuid('tax_class_id'),
  accountCode: varchar('account_code', { length: 20 }).notNull(),
  documentId: uuid('document_id'),
  sortOrder: smallint('sort_order').notNull().default(0),
}, (table) => [
  index('idx_eclines_claim').on(table.claimId),
]);
