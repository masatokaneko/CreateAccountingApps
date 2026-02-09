import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, gte, ilike, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { salesOrders, salesOrderLines, taxClasses } from '../db/schema.js';

export type SalesOrderRow = typeof salesOrders.$inferSelect;
export type SalesOrderLineRow = typeof salesOrderLines.$inferSelect;

export type SalesOrderLineWithTax = SalesOrderLineRow & {
  tax_code: string | null;
};

export type SalesOrderWithLines = SalesOrderRow & {
  lines: SalesOrderLineWithTax[];
};

export type SalesOrderFilters = {
  status?: string;
  customer_name?: string;
  date_from?: string;
  date_to?: string;
};

export type SalesOrderListResult = {
  data: SalesOrderRow[];
  total: number;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  order_date: salesOrders.orderDate,
  created_at: salesOrders.createdAt,
  updated_at: salesOrders.updatedAt,
  status: salesOrders.status,
  order_number: salesOrders.orderNumber,
  customer_name: salesOrders.customerName,
  total: salesOrders.total,
};

export const salesOrderRepo = {
  async findAll(
    filters: SalesOrderFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<SalesOrderListResult> {
    const db = getDb() as any;
    const where = [] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(salesOrders.status, filters.status));
    if (filters.customer_name) {
      const escaped = filters.customer_name.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(salesOrders.customerName, `%${escaped}%`));
    }
    if (filters.date_from) where.push(gte(salesOrders.orderDate, filters.date_from));
    if (filters.date_to) where.push(lte(salesOrders.orderDate, filters.date_to));

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? salesOrders.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(salesOrders)
      .where(where.length ? and(...where) : undefined)
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(salesOrders)
      .where(where.length ? and(...where) : undefined);

    const total = Number(countRows[0]?.count ?? 0);

    return { data, total };
  },

  async findById(id: string): Promise<SalesOrderWithLines | null> {
    const db = getDb() as any;
    const rows = await db.select().from(salesOrders).where(eq(salesOrders.salesOrderId, id)).limit(1);
    const order = rows[0];
    if (!order) return null;

    const lines = await db
      .select({
        salesOrderLineId: salesOrderLines.salesOrderLineId,
        salesOrderId: salesOrderLines.salesOrderId,
        itemDescription: salesOrderLines.itemDescription,
        quantity: salesOrderLines.quantity,
        unitPrice: salesOrderLines.unitPrice,
        amount: salesOrderLines.amount,
        taxClassId: salesOrderLines.taxClassId,
        sortOrder: salesOrderLines.sortOrder,
        tax_code: taxClasses.taxCode,
      })
      .from(salesOrderLines)
      .leftJoin(taxClasses, eq(taxClasses.taxClassId, salesOrderLines.taxClassId))
      .where(eq(salesOrderLines.salesOrderId, id))
      .orderBy(salesOrderLines.sortOrder);

    return { ...order, lines };
  },

  async findByNumber(orderNumber: string): Promise<SalesOrderRow | null> {
    const db = getDb() as any;
    const rows = await db.select().from(salesOrders).where(eq(salesOrders.orderNumber, orderNumber)).limit(1);
    return rows[0] ?? null;
  },

  async create(data: {
    order: Omit<SalesOrderRow, 'salesOrderId' | 'createdAt' | 'updatedAt'>;
    lines: Array<Omit<SalesOrderLineRow, 'salesOrderLineId'>>;
  }): Promise<SalesOrderWithLines> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const orderRows = await tx.insert(salesOrders).values(data.order).returning();
      const order = orderRows[0]!;

      await tx
        .insert(salesOrderLines)
        .values(data.lines.map((line) => ({ ...line, salesOrderId: order.salesOrderId })));

      const enrichedLines = await tx
        .select({
          salesOrderLineId: salesOrderLines.salesOrderLineId,
          salesOrderId: salesOrderLines.salesOrderId,
          itemDescription: salesOrderLines.itemDescription,
          quantity: salesOrderLines.quantity,
          unitPrice: salesOrderLines.unitPrice,
          amount: salesOrderLines.amount,
          taxClassId: salesOrderLines.taxClassId,
          sortOrder: salesOrderLines.sortOrder,
          tax_code: taxClasses.taxCode,
        })
        .from(salesOrderLines)
        .leftJoin(taxClasses, eq(taxClasses.taxClassId, salesOrderLines.taxClassId))
        .where(eq(salesOrderLines.salesOrderId, order.salesOrderId))
        .orderBy(salesOrderLines.sortOrder);

      return { ...order, lines: enrichedLines };
    });
  },

  async update(
    id: string,
    data: {
      order: Partial<Omit<SalesOrderRow, 'salesOrderId' | 'createdAt'>>;
      lines: Array<Omit<SalesOrderLineRow, 'salesOrderLineId'>>;
    },
  ): Promise<SalesOrderWithLines | null> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const updated = await tx
        .update(salesOrders)
        .set({ ...data.order, updatedAt: new Date() })
        .where(eq(salesOrders.salesOrderId, id))
        .returning();
      const order = updated[0];
      if (!order) return null;

      await tx.delete(salesOrderLines).where(eq(salesOrderLines.salesOrderId, id));
      await tx
        .insert(salesOrderLines)
        .values(data.lines.map((line) => ({ ...line, salesOrderId: id })));

      const enrichedLines = await tx
        .select({
          salesOrderLineId: salesOrderLines.salesOrderLineId,
          salesOrderId: salesOrderLines.salesOrderId,
          itemDescription: salesOrderLines.itemDescription,
          quantity: salesOrderLines.quantity,
          unitPrice: salesOrderLines.unitPrice,
          amount: salesOrderLines.amount,
          taxClassId: salesOrderLines.taxClassId,
          sortOrder: salesOrderLines.sortOrder,
          tax_code: taxClasses.taxCode,
        })
        .from(salesOrderLines)
        .leftJoin(taxClasses, eq(taxClasses.taxClassId, salesOrderLines.taxClassId))
        .where(eq(salesOrderLines.salesOrderId, id))
        .orderBy(salesOrderLines.sortOrder);

      return { ...order, lines: enrichedLines };
    });
  },

  async updateStatus(id: string, status: string): Promise<SalesOrderRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(salesOrders)
      .set({ status, updatedAt: new Date() })
      .where(eq(salesOrders.salesOrderId, id))
      .returning();
    return rows[0] ?? null;
  },

  async delete(id: string): Promise<SalesOrderRow | null> {
    const db = getDb() as any;
    const rows = await db.delete(salesOrders).where(eq(salesOrders.salesOrderId, id)).returning();
    return rows[0] ?? null;
  },
};
