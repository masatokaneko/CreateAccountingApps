import { pgTable, uuid, varchar, date, boolean, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const fiscalPeriods = pgTable('fiscal_periods', {
  fiscalPeriodId: uuid('fiscal_period_id').primaryKey().defaultRandom(),
  period: varchar('period', { length: 7 }).notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  isClosed: boolean('is_closed').notNull().default(false),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  closedBy: varchar('closed_by', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('fiscal_periods_period_uq').on(table.period),
]);
