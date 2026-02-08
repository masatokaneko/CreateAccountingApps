import { pgTable, uuid, varchar, text, integer, jsonb, timestamp, index } from 'drizzle-orm/pg-core';

export const documents = pgTable('documents', {
  documentId: uuid('document_id').primaryKey().defaultRandom(),
  fileUrl: text('file_url').notNull(),
  fileType: varchar('file_type', { length: 50 }),
  fileHash: varchar('file_hash', { length: 64 }),
  fileSize: integer('file_size'),
  rawText: text('raw_text'),
  source: varchar('source', { length: 100 }),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  metadata: jsonb('metadata').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('idx_documents_status').on(table.status),
  index('idx_documents_hash').on(table.fileHash),
  index('idx_documents_created').on(table.createdAt),
]);
