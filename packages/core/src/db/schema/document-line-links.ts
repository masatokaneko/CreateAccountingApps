import { pgTable, uuid, timestamp, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { documents } from './documents';
import { journalLines } from './journals';

export const documentLineLinks = pgTable('document_line_links', {
  linkId: uuid('link_id').primaryKey().defaultRandom(),
  documentId: uuid('document_id').notNull().references(() => documents.documentId, { onDelete: 'cascade' }),
  lineId: uuid('line_id').notNull().references(() => journalLines.lineId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('doc_line_links_uq').on(table.documentId, table.lineId),
  index('idx_doc_line_links_doc').on(table.documentId),
  index('idx_doc_line_links_line').on(table.lineId),
]);
