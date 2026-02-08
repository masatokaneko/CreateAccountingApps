import { pgTable, uuid, varchar, jsonb, timestamp, index } from 'drizzle-orm/pg-core';
import { users } from './users';

export const auditLogs = pgTable('audit_logs', {
  logId: uuid('log_id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.userId),
  action: varchar('action', { length: 50 }).notNull(),
  targetTable: varchar('target_table', { length: 50 }).notNull(),
  targetId: uuid('target_id').notNull(),
  oldValues: jsonb('old_values'),
  newValues: jsonb('new_values'),
  ipAddress: varchar('ip_address', { length: 45 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('idx_audit_logs_user_created').on(table.userId, table.createdAt),
  index('idx_audit_logs_target').on(table.targetTable, table.targetId),
  index('idx_audit_logs_action').on(table.action),
]);
