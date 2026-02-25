import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, ilike, isNull, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { pipelineQuotes } from '../db/schema.js';

export type QuoteRow = typeof pipelineQuotes.$inferSelect;

export type QuoteFilters = {
  status?: string;
  deal_id?: string;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  created_at: pipelineQuotes.createdAt,
  revision: pipelineQuotes.revision,
  status: pipelineQuotes.status,
};

export const quoteRepo = {
  async findAll(
    filters: QuoteFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<{ data: QuoteRow[]; total: number }> {
    const db = getDb() as any;
    const where = [isNull(pipelineQuotes.deletedAt)] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(pipelineQuotes.status, filters.status));
    if (filters.deal_id) where.push(eq(pipelineQuotes.dealId, filters.deal_id));

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? pipelineQuotes.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(pipelineQuotes)
      .where(and(...where))
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(pipelineQuotes)
      .where(and(...where));

    return { data, total: Number(countRows[0]?.count ?? 0) };
  },

  async findById(id: string): Promise<QuoteRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineQuotes)
      .where(and(eq(pipelineQuotes.quoteId, id), isNull(pipelineQuotes.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async findByDealId(dealId: string): Promise<QuoteRow[]> {
    const db = getDb() as any;
    return db
      .select()
      .from(pipelineQuotes)
      .where(and(eq(pipelineQuotes.dealId, dealId), isNull(pipelineQuotes.deletedAt)))
      .orderBy(desc(pipelineQuotes.revision));
  },

  async findAcceptedByDealId(dealId: string): Promise<QuoteRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineQuotes)
      .where(
        and(
          eq(pipelineQuotes.dealId, dealId),
          eq(pipelineQuotes.status, 'accepted'),
          isNull(pipelineQuotes.deletedAt),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  },

  async getMaxRevision(dealId: string): Promise<number> {
    const db = getDb() as any;
    const rows = await db
      .select({ maxRev: sql<number>`coalesce(max(${pipelineQuotes.revision}), 0)` })
      .from(pipelineQuotes)
      .where(eq(pipelineQuotes.dealId, dealId));
    return Number(rows[0]?.maxRev ?? 0);
  },

  async create(data: Partial<QuoteRow>): Promise<QuoteRow> {
    const db = getDb() as any;
    const rows = await db.insert(pipelineQuotes).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<QuoteRow>): Promise<QuoteRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineQuotes)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(pipelineQuotes.quoteId, id), isNull(pipelineQuotes.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async updateStatus(id: string, status: string): Promise<QuoteRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineQuotes)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(pipelineQuotes.quoteId, id), isNull(pipelineQuotes.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async softDelete(id: string): Promise<QuoteRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineQuotes)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(pipelineQuotes.quoteId, id), isNull(pipelineQuotes.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },
};
