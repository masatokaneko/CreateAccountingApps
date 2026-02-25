import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, gte, ilike, isNull, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { pipelineDeals } from '../db/schema.js';

export type DealRow = typeof pipelineDeals.$inferSelect;

export type DealFilters = {
  status?: string;
  customer_name?: string;
  assigned_to?: string;
  date_from?: string;
  date_to?: string;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  created_at: pipelineDeals.createdAt,
  updated_at: pipelineDeals.updatedAt,
  deal_number: pipelineDeals.dealNumber,
  customer_name: pipelineDeals.customerName,
  expected_amount: pipelineDeals.expectedAmount,
  status: pipelineDeals.status,
};

export const dealRepo = {
  async findAll(
    filters: DealFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<{ data: DealRow[]; total: number }> {
    const db = getDb() as any;
    const where = [isNull(pipelineDeals.deletedAt)] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(pipelineDeals.status, filters.status));
    if (filters.customer_name) {
      const escaped = filters.customer_name.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(pipelineDeals.customerName, `%${escaped}%`));
    }
    if (filters.assigned_to) {
      const escaped = filters.assigned_to.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(pipelineDeals.assignedTo, `%${escaped}%`));
    }
    if (filters.date_from) where.push(gte(pipelineDeals.createdAt, new Date(filters.date_from)));
    if (filters.date_to) where.push(lte(pipelineDeals.createdAt, new Date(filters.date_to)));

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? pipelineDeals.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(pipelineDeals)
      .where(and(...where))
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(pipelineDeals)
      .where(and(...where));

    return { data, total: Number(countRows[0]?.count ?? 0) };
  },

  async findById(id: string): Promise<DealRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineDeals)
      .where(and(eq(pipelineDeals.dealId, id), isNull(pipelineDeals.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async findByNumber(dealNumber: string): Promise<DealRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineDeals)
      .where(and(eq(pipelineDeals.dealNumber, dealNumber), isNull(pipelineDeals.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async generateDealNumber(): Promise<string> {
    const db = getDb() as any;
    const now = new Date();
    const prefix = `DL-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rows = await db
      .select({ dealNumber: pipelineDeals.dealNumber })
      .from(pipelineDeals)
      .where(ilike(pipelineDeals.dealNumber, `${prefix}-%`))
      .orderBy(desc(pipelineDeals.dealNumber))
      .limit(1);

    const lastNum = rows[0]
      ? parseInt(rows[0].dealNumber.split('-').pop() ?? '0', 10)
      : 0;
    return `${prefix}-${String(lastNum + 1).padStart(4, '0')}`;
  },

  async create(data: Partial<DealRow>): Promise<DealRow> {
    const db = getDb() as any;
    const rows = await db.insert(pipelineDeals).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<DealRow>): Promise<DealRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineDeals)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(pipelineDeals.dealId, id), isNull(pipelineDeals.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async updateStatus(id: string, status: string): Promise<DealRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineDeals)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(pipelineDeals.dealId, id), isNull(pipelineDeals.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async softDelete(id: string): Promise<DealRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineDeals)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(pipelineDeals.dealId, id), isNull(pipelineDeals.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },
};
