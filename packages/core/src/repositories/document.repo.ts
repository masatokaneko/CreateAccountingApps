import { and, eq, gte, ilike, lte } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { documents } from '../db/schema/index.js';
import type { Document } from '../types/domain.js';

export type DocumentFilters = {
  status?: string;
  file_type?: string;
  source?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
};

export const documentRepo = {
  async findAll(filters: DocumentFilters = {}): Promise<Document[]> {
    const db = getDb();
    const where = [] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(documents.status, filters.status));
    if (filters.file_type) where.push(eq(documents.fileType, filters.file_type));
    if (filters.source) where.push(eq(documents.source, filters.source));
    if (filters.date_from) where.push(gte(documents.createdAt, new Date(filters.date_from)));
    if (filters.date_to) where.push(lte(documents.createdAt, new Date(filters.date_to)));
    if (filters.search) where.push(ilike(documents.rawText, `%${filters.search}%`));

    return db.select().from(documents).where(where.length ? and(...where) : undefined).orderBy(documents.createdAt);
  },

  async findById(id: string): Promise<Document | null> {
    const db = getDb();
    const rows = await db.select().from(documents).where(eq(documents.documentId, id)).limit(1);
    return rows[0] ?? null;
  },

  async create(data: Omit<Document, 'documentId' | 'createdAt'>): Promise<Document> {
    const db = getDb();
    const rows = await db.insert(documents).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<Omit<Document, 'documentId' | 'createdAt'>>): Promise<Document | null> {
    const db = getDb();
    const rows = await db.update(documents).set(data).where(eq(documents.documentId, id)).returning();
    return rows[0] ?? null;
  },

  async delete(id: string): Promise<Document | null> {
    const db = getDb();
    const rows = await db.delete(documents).where(eq(documents.documentId, id)).returning();
    return rows[0] ?? null;
  },
};
