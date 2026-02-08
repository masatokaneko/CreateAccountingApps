import { and, eq } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { entityTags, tags } from '../db/schema/index.js';
import type { EntityTag, Tag } from '../types/domain.js';

export const tagRepo = {
  async findAll(): Promise<Tag[]> {
    const db = getDb();
    return db.select().from(tags).orderBy(tags.category, tags.value);
  },

  async create(data: Omit<Tag, 'tagId' | 'createdAt'>): Promise<Tag> {
    const db = getDb();
    const rows = await db.insert(tags).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<Omit<Tag, 'tagId' | 'createdAt'>>): Promise<Tag | null> {
    const db = getDb();
    const rows = await db.update(tags).set(data).where(eq(tags.tagId, id)).returning();
    return rows[0] ?? null;
  },

  async delete(id: string): Promise<void> {
    const db = getDb();
    await db.delete(tags).where(eq(tags.tagId, id));
  },

  async attach(data: Omit<EntityTag, 'entityTagId' | 'createdAt'>): Promise<EntityTag> {
    const db = getDb();
    const rows = await db.insert(entityTags).values(data).returning();
    return rows[0]!;
  },

  async detach(id: string): Promise<void> {
    const db = getDb();
    await db.delete(entityTags).where(eq(entityTags.entityTagId, id));
  },

  async findByEntity(entityTable: string, entityId: string): Promise<EntityTag[]> {
    const db = getDb();
    return db
      .select()
      .from(entityTags)
      .where(and(eq(entityTags.entityTable, entityTable), eq(entityTags.entityId, entityId)))
      .orderBy(entityTags.createdAt);
  },
};
