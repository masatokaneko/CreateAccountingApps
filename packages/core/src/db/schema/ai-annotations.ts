import { pgTable, uuid, varchar, text, numeric, integer, jsonb, timestamp, index } from 'drizzle-orm/pg-core';

export const aiAnnotations = pgTable('ai_annotations', {
  annotationId: uuid('annotation_id').primaryKey().defaultRandom(),
  targetTable: varchar('target_table', { length: 50 }).notNull(),
  targetId: uuid('target_id').notNull(),
  modelName: varchar('model_name', { length: 100 }).notNull(),
  taskType: varchar('task_type', { length: 50 }).notNull(),
  inputSummary: text('input_summary'),
  outputJson: jsonb('output_json').notNull(),
  confidence: numeric('confidence', { precision: 3, scale: 2 }),
  processingMs: integer('processing_ms'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('idx_ai_annotations_target').on(table.targetTable, table.targetId),
  index('idx_ai_annotations_model').on(table.modelName, table.taskType),
  index('idx_ai_annotations_created').on(table.createdAt),
]);
