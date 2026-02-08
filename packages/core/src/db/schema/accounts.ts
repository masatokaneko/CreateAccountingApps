import { pgTable, uuid, varchar, boolean, jsonb, timestamp, index, uniqueIndex } from 'drizzle-orm/pg-core';

export const accounts = pgTable('accounts', {
  accountId: uuid('account_id').primaryKey().defaultRandom(),
  accountCode: varchar('account_code', { length: 20 }).notNull(),
  accountName: varchar('account_name', { length: 200 }).notNull(),
  accountType: varchar('account_type', { length: 20 }).notNull(),
  normalBalance: varchar('normal_balance', { length: 6 }).notNull(),
  parentAccountId: uuid('parent_account_id').references((): any => accounts.accountId),
  isActive: boolean('is_active').notNull().default(true),
  metadata: jsonb('metadata').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('accounts_code_uq').on(table.accountCode),
  index('idx_accounts_type').on(table.accountType),
  index('idx_accounts_parent').on(table.parentAccountId),
]);
