import { pgTable, uuid, varchar, text, jsonb, timestamp, index, uniqueIndex } from 'drizzle-orm/pg-core';

export const plugins = pgTable('plugins', {
  pluginId: uuid('plugin_id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  version: varchar('version', { length: 20 }).notNull(),
  description: text('description'),
  author: varchar('author', { length: 200 }),
  entryPoint: varchar('entry_point', { length: 500 }).notNull(),
  permissions: text('permissions').array().notNull().default([]),
  hooks: text('hooks').array().notNull().default([]),
  configSchema: jsonb('config_schema').default({}),
  configValues: jsonb('config_values').default({}),
  status: varchar('status', { length: 20 }).notNull().default('registered'),
  errorMessage: text('error_message'),
  lastHealthCheck: timestamp('last_health_check', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('plugins_name_uq').on(table.name),
  index('idx_plugins_status').on(table.status),
]);
