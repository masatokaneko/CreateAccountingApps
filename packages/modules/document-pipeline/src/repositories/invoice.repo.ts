import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { pipelineInvoices } from '../db/schema.js';

export type InvoiceRow = typeof pipelineInvoices.$inferSelect;

export type InvoiceFilters = {
  status?: string;
  order_id?: string;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  created_at: pipelineInvoices.createdAt,
  invoice_date: pipelineInvoices.invoiceDate,
  due_date: pipelineInvoices.dueDate,
  status: pipelineInvoices.status,
};

export const invoiceRepo = {
  async findAll(
    filters: InvoiceFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<{ data: InvoiceRow[]; total: number }> {
    const db = getDb() as any;
    const where = [isNull(pipelineInvoices.deletedAt)] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(pipelineInvoices.status, filters.status));
    if (filters.order_id) where.push(eq(pipelineInvoices.orderId, filters.order_id));

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? pipelineInvoices.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(pipelineInvoices)
      .where(and(...where))
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(pipelineInvoices)
      .where(and(...where));

    return { data, total: Number(countRows[0]?.count ?? 0) };
  },

  async findById(id: string): Promise<InvoiceRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineInvoices)
      .where(and(eq(pipelineInvoices.pipelineInvoiceId, id), isNull(pipelineInvoices.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async findByOrderId(orderId: string): Promise<InvoiceRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineInvoices)
      .where(
        and(
          eq(pipelineInvoices.orderId, orderId),
          isNull(pipelineInvoices.deletedAt),
          sql`${pipelineInvoices.status} != 'voided'`,
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  },

  async findReceivables(
    pagination: { page: number; per_page: number },
  ): Promise<{ data: InvoiceRow[]; total: number }> {
    const db = getDb() as any;
    const where = and(
      eq(pipelineInvoices.status, 'sent'),
      isNull(pipelineInvoices.deletedAt),
    );
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(pipelineInvoices)
      .where(where)
      .orderBy(asc(pipelineInvoices.dueDate))
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(pipelineInvoices)
      .where(where);

    return { data, total: Number(countRows[0]?.count ?? 0) };
  },

  async create(data: Partial<InvoiceRow>): Promise<InvoiceRow> {
    const db = getDb() as any;
    const rows = await db.insert(pipelineInvoices).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<InvoiceRow>): Promise<InvoiceRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineInvoices)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(pipelineInvoices.pipelineInvoiceId, id), isNull(pipelineInvoices.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async updateStatus(id: string, status: string): Promise<InvoiceRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineInvoices)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(pipelineInvoices.pipelineInvoiceId, id), isNull(pipelineInvoices.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async softDelete(id: string): Promise<InvoiceRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineInvoices)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(pipelineInvoices.pipelineInvoiceId, id), isNull(pipelineInvoices.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },
};
