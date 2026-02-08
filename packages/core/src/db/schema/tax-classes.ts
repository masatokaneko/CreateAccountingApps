import { pgTable, uuid, varchar, numeric, boolean, jsonb, uniqueIndex } from 'drizzle-orm/pg-core';

export const taxClasses = pgTable('tax_classes', {
  taxClassId: uuid('tax_class_id').primaryKey().defaultRandom(),
  taxCode: varchar('tax_code', { length: 20 }).notNull(),
  taxName: varchar('tax_name', { length: 100 }).notNull(),
  rate: numeric('rate', { precision: 5, scale: 4 }).notNull(),
  taxType: varchar('tax_type', { length: 20 }).notNull().default('both'),
  calcMethod: varchar('calc_method', { length: 20 }).notNull().default('exclusive'),
  rounding: varchar('rounding', { length: 20 }).notNull().default('round_down'),
  isActive: boolean('is_active').notNull().default(true),
  metadata: jsonb('metadata').notNull().default({}),
}, (table) => [
  uniqueIndex('tax_classes_code_uq').on(table.taxCode),
]);
