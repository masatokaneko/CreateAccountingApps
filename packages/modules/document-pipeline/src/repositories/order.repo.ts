import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, ilike, isNull, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { pipelineOrders } from '../db/schema.js';

export type OrderRow = typeof pipelineOrders.$inferSelect;

export type OrderFilters = {
  status?: string;
  customer_name?: string;
  deal_id?: string;
  agreement_id?: string;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  created_at: pipelineOrders.createdAt,
  order_date: pipelineOrders.orderDate,
  order_number: pipelineOrders.orderNumber,
  customer_name: pipelineOrders.customerName,
  status: pipelineOrders.status,
};

export const orderRepo = {
  async findAll(
    filters: OrderFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<{ data: OrderRow[]; total: number }> {
    const db = getDb() as any;
    const where = [isNull(pipelineOrders.deletedAt)] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(pipelineOrders.status, filters.status));
    if (filters.customer_name) {
      const escaped = filters.customer_name.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(pipelineOrders.customerName, `%${escaped}%`));
    }
    if (filters.deal_id) where.push(eq(pipelineOrders.dealId, filters.deal_id));
    if (filters.agreement_id) where.push(eq(pipelineOrders.agreementId, filters.agreement_id));

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? pipelineOrders.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(pipelineOrders)
      .where(and(...where))
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(pipelineOrders)
      .where(and(...where));

    return { data, total: Number(countRows[0]?.count ?? 0) };
  },

  async findById(id: string): Promise<OrderRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineOrders)
      .where(and(eq(pipelineOrders.orderId, id), isNull(pipelineOrders.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async findByQuoteId(quoteId: string): Promise<OrderRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineOrders)
      .where(and(eq(pipelineOrders.quoteId, quoteId), isNull(pipelineOrders.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async generateOrderNumber(): Promise<string> {
    const db = getDb() as any;
    const now = new Date();
    const prefix = `ORD-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rows = await db
      .select({ orderNumber: pipelineOrders.orderNumber })
      .from(pipelineOrders)
      .where(ilike(pipelineOrders.orderNumber, `${prefix}-%`))
      .orderBy(desc(pipelineOrders.orderNumber))
      .limit(1);

    const lastNum = rows[0]
      ? parseInt(rows[0].orderNumber.split('-').pop() ?? '0', 10)
      : 0;
    return `${prefix}-${String(lastNum + 1).padStart(4, '0')}`;
  },

  async create(data: Partial<OrderRow>): Promise<OrderRow> {
    const db = getDb() as any;
    const rows = await db.insert(pipelineOrders).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<OrderRow>): Promise<OrderRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineOrders)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(pipelineOrders.orderId, id), isNull(pipelineOrders.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async updateStatus(id: string, status: string, extra?: Partial<OrderRow>): Promise<OrderRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineOrders)
      .set({ status, ...extra, updatedAt: new Date() })
      .where(and(eq(pipelineOrders.orderId, id), isNull(pipelineOrders.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async softDelete(id: string): Promise<OrderRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineOrders)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(pipelineOrders.orderId, id), isNull(pipelineOrders.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },
};
