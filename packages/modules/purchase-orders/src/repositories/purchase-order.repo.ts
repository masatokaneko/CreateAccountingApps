import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, gte, ilike, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { purchaseOrders, purchaseOrderLines } from '../db/schema.js';

export type PurchaseOrderFilters = {
  status?: string;
  supplier_name?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
};

export type PurchaseOrderWithLines = typeof purchaseOrders.$inferSelect & {
  lines: Array<typeof purchaseOrderLines.$inferSelect>;
};

export type PurchaseOrderListResult = {
  data: Array<typeof purchaseOrders.$inferSelect>;
  total: number;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  order_date: purchaseOrders.orderDate,
  created_at: purchaseOrders.createdAt,
  updated_at: purchaseOrders.updatedAt,
  status: purchaseOrders.status,
  po_number: purchaseOrders.poNumber,
  total: purchaseOrders.total,
};

export const purchaseOrderRepo = {
  async findAll(
    filters: PurchaseOrderFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<PurchaseOrderListResult> {
    const db = getDb() as any;
    const where = [] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(purchaseOrders.status, filters.status));
    if (filters.supplier_name) {
      const escaped = filters.supplier_name.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(purchaseOrders.supplierName, `%${escaped}%`));
    }
    if (filters.date_from) where.push(gte(purchaseOrders.orderDate, filters.date_from));
    if (filters.date_to) where.push(lte(purchaseOrders.orderDate, filters.date_to));
    if (filters.search) {
      const escaped = filters.search.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(purchaseOrders.notes, `%${escaped}%`));
    }

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? purchaseOrders.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(purchaseOrders)
      .where(where.length ? and(...where) : undefined)
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(purchaseOrders)
      .where(where.length ? and(...where) : undefined);

    const total = Number(countRows[0]?.count ?? 0);

    return { data, total };
  },

  async findById(id: string): Promise<PurchaseOrderWithLines | null> {
    const db = getDb() as any;
    const rows = await db.select().from(purchaseOrders).where(eq(purchaseOrders.poId, id)).limit(1);
    const po = rows[0];
    if (!po) return null;

    const lines = await db
      .select()
      .from(purchaseOrderLines)
      .where(eq(purchaseOrderLines.poId, id))
      .orderBy(purchaseOrderLines.sortOrder);

    return { ...po, lines };
  },

  async findByNumber(poNumber: string): Promise<PurchaseOrderWithLines | null> {
    const db = getDb() as any;
    const rows = await db.select().from(purchaseOrders).where(eq(purchaseOrders.poNumber, poNumber)).limit(1);
    const po = rows[0];
    if (!po) return null;

    const lines = await db
      .select()
      .from(purchaseOrderLines)
      .where(eq(purchaseOrderLines.poId, po.poId))
      .orderBy(purchaseOrderLines.sortOrder);

    return { ...po, lines };
  },

  async create(data: {
    po: Omit<typeof purchaseOrders.$inferInsert, 'poId' | 'createdAt' | 'updatedAt'>;
    lines: Array<Omit<typeof purchaseOrderLines.$inferInsert, 'lineId'>>;
  }): Promise<PurchaseOrderWithLines> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const poRows = await tx.insert(purchaseOrders).values(data.po).returning();
      const po = poRows[0]!;

      const lines = data.lines.length > 0
        ? await tx
            .insert(purchaseOrderLines)
            .values(data.lines.map((line: any) => ({ ...line, poId: po.poId })))
            .returning()
        : [];

      return { ...po, lines };
    });
  },

  async update(
    id: string,
    data: {
      po: Partial<Omit<typeof purchaseOrders.$inferInsert, 'poId' | 'createdAt'>>;
      lines?: Array<Omit<typeof purchaseOrderLines.$inferInsert, 'lineId'>>;
    },
  ): Promise<PurchaseOrderWithLines | null> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const updated = await tx
        .update(purchaseOrders)
        .set({ ...data.po, updatedAt: new Date() })
        .where(eq(purchaseOrders.poId, id))
        .returning();
      const po = updated[0];
      if (!po) return null;

      if (data.lines) {
        await tx.delete(purchaseOrderLines).where(eq(purchaseOrderLines.poId, id));
        const lines = data.lines.length > 0
          ? await tx
              .insert(purchaseOrderLines)
              .values(data.lines.map((line: any) => ({ ...line, poId: id })))
              .returning()
          : [];
        return { ...po, lines };
      }

      const lines = await tx
        .select()
        .from(purchaseOrderLines)
        .where(eq(purchaseOrderLines.poId, id))
        .orderBy(purchaseOrderLines.sortOrder);

      return { ...po, lines };
    });
  },

  async updateStatus(id: string, status: string, journalId?: string): Promise<typeof purchaseOrders.$inferSelect | null> {
    const db = getDb() as any;
    const set: Record<string, unknown> = { status, updatedAt: new Date() };
    if (journalId !== undefined) set.journalId = journalId;
    const rows = await db
      .update(purchaseOrders)
      .set(set)
      .where(eq(purchaseOrders.poId, id))
      .returning();
    return rows[0] ?? null;
  },

  async delete(id: string): Promise<typeof purchaseOrders.$inferSelect | null> {
    return this.updateStatus(id, 'deleted');
  },

  async findPayables(
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<PurchaseOrderListResult> {
    const db = getDb() as any;
    const where = and(
      eq(purchaseOrders.status, 'received'),
    );

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? purchaseOrders.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(purchaseOrders)
      .where(where)
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(purchaseOrders)
      .where(where);

    const total = Number(countRows[0]?.count ?? 0);

    return { data, total };
  },
};
