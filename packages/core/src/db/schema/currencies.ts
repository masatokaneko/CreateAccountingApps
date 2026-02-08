import { pgTable, uuid, varchar, numeric, smallint, boolean, date, index, uniqueIndex } from 'drizzle-orm/pg-core';

export const currencies = pgTable('currencies', {
  currencyCode: varchar('currency_code', { length: 3 }).primaryKey(),
  currencyName: varchar('currency_name', { length: 100 }).notNull(),
  decimalPlaces: smallint('decimal_places').notNull().default(2),
  isActive: boolean('is_active').notNull().default(true),
});

export const currencyRates = pgTable('currency_rates', {
  rateId: uuid('rate_id').primaryKey().defaultRandom(),
  baseCurrency: varchar('base_currency', { length: 3 }).notNull().references(() => currencies.currencyCode),
  targetCurrency: varchar('target_currency', { length: 3 }).notNull().references(() => currencies.currencyCode),
  rate: numeric('rate', { precision: 18, scale: 8 }).notNull(),
  rateDate: date('rate_date').notNull(),
  source: varchar('source', { length: 100 }),
}, (table) => [
  uniqueIndex('currency_rates_pair_date_uq').on(table.baseCurrency, table.targetCurrency, table.rateDate),
  index('idx_crates_pair_date').on(table.baseCurrency, table.targetCurrency),
]);
