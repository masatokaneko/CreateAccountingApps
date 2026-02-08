import { and, eq, gte, lte } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { aiAnnotations } from '../db/schema/index.js';
import type { AiAnnotation } from '../types/domain.js';

export type AnnotationFilters = {
  target_table?: string;
  target_id?: string;
  model_name?: string;
  task_type?: string;
  date_from?: string;
  date_to?: string;
};

export const aiRepo = {
  async createAnnotation(data: Omit<AiAnnotation, 'annotationId' | 'createdAt'>): Promise<AiAnnotation> {
    const db = getDb();
    const rows = await db.insert(aiAnnotations).values(data).returning();
    return rows[0]!;
  },

  async findAnnotations(filters: AnnotationFilters = {}): Promise<AiAnnotation[]> {
    const db = getDb();
    const where = [] as Array<ReturnType<typeof and>>;
    if (filters.target_table) where.push(eq(aiAnnotations.targetTable, filters.target_table));
    if (filters.target_id) where.push(eq(aiAnnotations.targetId, filters.target_id));
    if (filters.model_name) where.push(eq(aiAnnotations.modelName, filters.model_name));
    if (filters.task_type) where.push(eq(aiAnnotations.taskType, filters.task_type));
    if (filters.date_from) where.push(gte(aiAnnotations.createdAt, new Date(filters.date_from)));
    if (filters.date_to) where.push(lte(aiAnnotations.createdAt, new Date(filters.date_to)));

    return db.select().from(aiAnnotations).where(where.length ? and(...where) : undefined).orderBy(aiAnnotations.createdAt);
  },

  async findAnnotationById(id: string): Promise<AiAnnotation | null> {
    const db = getDb();
    const rows = await db.select().from(aiAnnotations).where(eq(aiAnnotations.annotationId, id)).limit(1);
    return rows[0] ?? null;
  },
};
