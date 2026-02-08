import { pgTable, uuid, varchar, text, date, numeric, boolean, jsonb, timestamp, index, smallint, unique, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { documents } from './documents';
import { accounts } from './accounts';
import { currencies } from './currencies';
import { taxClasses } from './tax-classes';

export const journals = pgTable('journals', {
  journalId: uuid('journal_id').primaryKey().defaultRandom(),
  journalDate: date('journal_date').notNull(),
  description: text('description'),
  sourceType: varchar('source_type', { length: 50 }),
  sourceId: uuid('source_id').references(() => documents.documentId),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  fiscalPeriod: varchar('fiscal_period', { length: 7 }),
  createdBy: varchar('created_by', { length: 200 }),
  metadata: jsonb('metadata').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('idx_journals_date').on(table.journalDate),
  index('idx_journals_status').on(table.status),
  index('idx_journals_period').on(table.fiscalPeriod),
  index('idx_journals_source').on(table.sourceType, table.sourceId),
  index('idx_journals_created_by').on(table.createdBy),
  index('idx_journals_date_status').on(table.journalDate, table.status),
]);

export const journalLines = pgTable('journal_lines', {
  lineId: uuid('line_id').primaryKey().defaultRandom(),
  journalId: uuid('journal_id').notNull().references(() => journals.journalId, { onDelete: 'cascade' }),
  accountId: uuid('account_id').notNull().references(() => accounts.accountId),
  lineNo: smallint('line_no').notNull(),
  amount: numeric('amount', { precision: 18, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('JPY').references(() => currencies.currencyCode),
  amountInCurrency: numeric('amount_in_currency', { precision: 18, scale: 2 }),
  taxClassId: uuid('tax_class_id').references(() => taxClasses.taxClassId),
  description: text('description'),
  tags: jsonb('tags').notNull().default([]),
  aiSuggested: boolean('ai_suggested').notNull().default(false),
  aiConfidence: numeric('ai_confidence', { precision: 3, scale: 2 }),
  metadata: jsonb('metadata').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('idx_jlines_journal').on(table.journalId),
  index('idx_jlines_account').on(table.accountId),
  index('idx_jlines_journal_account').on(table.journalId, table.accountId),
  index('idx_jlines_tax_class').on(table.taxClassId),
  unique('uq_jlines_journal_lineno').on(table.journalId, table.lineNo),
  check('chk_jlines_amount_nonzero', sql`amount <> 0`),
]);
