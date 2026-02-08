import { pgTable, uuid, varchar, jsonb, timestamp, uniqueIndex, index } from 'drizzle-orm/pg-core';

export const tags = pgTable('tags', {
  tagId: uuid('tag_id').primaryKey().defaultRandom(),
  category: varchar('category', { length: 100 }).notNull(),
  value: varchar('value', { length: 200 }).notNull(),
  metadata: jsonb('metadata').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('tags_category_value_uq').on(table.category, table.value),
]);

export const entityTags = pgTable('entity_tags', {
  entityTagId: uuid('entity_tag_id').primaryKey().defaultRandom(),
  entityTable: varchar('entity_table', { length: 50 }).notNull(),
  entityId: uuid('entity_id').notNull(),
  tagId: uuid('tag_id').notNull().references(() => tags.tagId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('entity_tags_uq').on(table.entityTable, table.entityId, table.tagId),
  index('idx_entity_tags_entity').on(table.entityTable, table.entityId),
  index('idx_entity_tags_tag').on(table.tagId),
]);
