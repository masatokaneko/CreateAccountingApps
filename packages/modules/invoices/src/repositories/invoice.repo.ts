import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, gte, ilike, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { invoices, invoiceLines, taxClasses } from '../db/schema.js';

export type InvoiceRow = typeof invoices.$inferSelect;
export type InvoiceLineRow = typeof invoiceLines.$inferSelect;

export type InvoiceLineWithTax = InvoiceLineRow & {
  tax_code: string | null;
};

export type InvoiceWithLines = InvoiceRow & {
  lines: InvoiceLineWithTax[];
};

export type InvoiceFilters = {
  status?: string;
  customer_name?: string;
  date_from?: string;
  date_to?: string;
};

export type InvoiceListResult = {
  data: InvoiceRow[];
  total: number;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  invoice_date: invoices.invoiceDate,
  due_date: invoices.dueDate,
  created_at: invoices.createdAt,
  updated_at: invoices.updatedAt,
  status: invoices.status,
  invoice_number: invoices.invoiceNumber,
  customer_name: invoices.customerName,
  total: invoices.total,
};

export const invoiceRepo = {
  async findAll(
    filters: InvoiceFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<InvoiceListResult> {
    const db = getDb() as any;
    const where = [] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(invoices.status, filters.status));
    if (filters.customer_name) {
      const escaped = filters.customer_name.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(invoices.customerName, `%${escaped}%`));
    }
    if (filters.date_from) where.push(gte(invoices.invoiceDate, filters.date_from));
    if (filters.date_to) where.push(lte(invoices.invoiceDate, filters.date_to));

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? invoices.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(invoices)
      .where(where.length ? and(...where) : undefined)
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(invoices)
      .where(where.length ? and(...where) : undefined);

    const total = Number(countRows[0]?.count ?? 0);

    return { data, total };
  },

  async findById(id: string): Promise<InvoiceWithLines | null> {
    const db = getDb() as any;
    const rows = await db.select().from(invoices).where(eq(invoices.invoiceId, id)).limit(1);
    const invoice = rows[0];
    if (!invoice) return null;

    const lines = await db
      .select({
        invoiceLineId: invoiceLines.invoiceLineId,
        invoiceId: invoiceLines.invoiceId,
        itemDescription: invoiceLines.itemDescription,
        quantity: invoiceLines.quantity,
        unitPrice: invoiceLines.unitPrice,
        amount: invoiceLines.amount,
        taxClassId: invoiceLines.taxClassId,
        accountCode: invoiceLines.accountCode,
        sortOrder: invoiceLines.sortOrder,
        tax_code: taxClasses.taxCode,
      })
      .from(invoiceLines)
      .leftJoin(taxClasses, eq(taxClasses.taxClassId, invoiceLines.taxClassId))
      .where(eq(invoiceLines.invoiceId, id))
      .orderBy(invoiceLines.sortOrder);

    return { ...invoice, lines };
  },

  async findByNumber(invoiceNumber: string): Promise<InvoiceRow | null> {
    const db = getDb() as any;
    const rows = await db.select().from(invoices).where(eq(invoices.invoiceNumber, invoiceNumber)).limit(1);
    return rows[0] ?? null;
  },

  async create(data: {
    invoice: Omit<InvoiceRow, 'invoiceId' | 'createdAt' | 'updatedAt'>;
    lines: Array<Omit<InvoiceLineRow, 'invoiceLineId'>>;
  }): Promise<InvoiceWithLines> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const invoiceRows = await tx.insert(invoices).values(data.invoice).returning();
      const invoice = invoiceRows[0]!;

      await tx
        .insert(invoiceLines)
        .values(data.lines.map((line: any) => ({ ...line, invoiceId: invoice.invoiceId })));

      const enrichedLines = await tx
        .select({
          invoiceLineId: invoiceLines.invoiceLineId,
          invoiceId: invoiceLines.invoiceId,
          itemDescription: invoiceLines.itemDescription,
          quantity: invoiceLines.quantity,
          unitPrice: invoiceLines.unitPrice,
          amount: invoiceLines.amount,
          taxClassId: invoiceLines.taxClassId,
          accountCode: invoiceLines.accountCode,
          sortOrder: invoiceLines.sortOrder,
          tax_code: taxClasses.taxCode,
        })
        .from(invoiceLines)
        .leftJoin(taxClasses, eq(taxClasses.taxClassId, invoiceLines.taxClassId))
        .where(eq(invoiceLines.invoiceId, invoice.invoiceId))
        .orderBy(invoiceLines.sortOrder);

      return { ...invoice, lines: enrichedLines };
    });
  },

  async update(
    id: string,
    data: {
      invoice: Partial<Omit<InvoiceRow, 'invoiceId' | 'createdAt'>>;
      lines?: Array<Omit<InvoiceLineRow, 'invoiceLineId'>>;
    },
  ): Promise<InvoiceWithLines | null> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const updated = await tx
        .update(invoices)
        .set({ ...data.invoice, updatedAt: new Date() })
        .where(eq(invoices.invoiceId, id))
        .returning();
      const invoice = updated[0];
      if (!invoice) return null;

      if (data.lines) {
        await tx.delete(invoiceLines).where(eq(invoiceLines.invoiceId, id));
        if (data.lines.length > 0) {
          await tx
            .insert(invoiceLines)
            .values(data.lines.map((line: any) => ({ ...line, invoiceId: id })));
        }
      }

      const enrichedLines = await tx
        .select({
          invoiceLineId: invoiceLines.invoiceLineId,
          invoiceId: invoiceLines.invoiceId,
          itemDescription: invoiceLines.itemDescription,
          quantity: invoiceLines.quantity,
          unitPrice: invoiceLines.unitPrice,
          amount: invoiceLines.amount,
          taxClassId: invoiceLines.taxClassId,
          accountCode: invoiceLines.accountCode,
          sortOrder: invoiceLines.sortOrder,
          tax_code: taxClasses.taxCode,
        })
        .from(invoiceLines)
        .leftJoin(taxClasses, eq(taxClasses.taxClassId, invoiceLines.taxClassId))
        .where(eq(invoiceLines.invoiceId, id))
        .orderBy(invoiceLines.sortOrder);

      return { ...invoice, lines: enrichedLines };
    });
  },

  async updateStatus(id: string, status: string, journalId?: string): Promise<InvoiceRow | null> {
    const db = getDb() as any;
    const set: Record<string, unknown> = { status, updatedAt: new Date() };
    if (journalId !== undefined) set.journalId = journalId;
    const rows = await db
      .update(invoices)
      .set(set)
      .where(eq(invoices.invoiceId, id))
      .returning();
    return rows[0] ?? null;
  },

  async delete(id: string): Promise<InvoiceRow | null> {
    const db = getDb() as any;
    const rows = await db.delete(invoices).where(eq(invoices.invoiceId, id)).returning();
    return rows[0] ?? null;
  },

  async findReceivables(
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<InvoiceListResult> {
    const db = getDb() as any;
    const where = eq(invoices.status, 'sent');

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? invoices.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(invoices)
      .where(where)
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(invoices)
      .where(where);

    const total = Number(countRows[0]?.count ?? 0);

    return { data, total };
  },
};
