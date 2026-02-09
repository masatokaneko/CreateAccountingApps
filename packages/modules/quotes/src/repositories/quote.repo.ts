import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, gte, ilike, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { quotes, quoteLines, taxClasses } from '../db/schema.js';

export type QuoteRow = typeof quotes.$inferSelect;
export type QuoteLineRow = typeof quoteLines.$inferSelect;

export type QuoteLineWithTax = QuoteLineRow & {
  tax_code: string | null;
};

export type QuoteWithLines = QuoteRow & {
  lines: QuoteLineWithTax[];
};

export type QuoteFilters = {
  status?: string;
  customer_name?: string;
  date_from?: string;
  date_to?: string;
};

export type QuoteListResult = {
  data: QuoteRow[];
  total: number;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  quote_date: quotes.quoteDate,
  created_at: quotes.createdAt,
  updated_at: quotes.updatedAt,
  status: quotes.status,
  quote_number: quotes.quoteNumber,
  customer_name: quotes.customerName,
  total: quotes.total,
};

export const quoteRepo = {
  async findAll(
    filters: QuoteFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<QuoteListResult> {
    const db = getDb() as any;
    const where = [] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(quotes.status, filters.status));
    if (filters.customer_name) {
      const escaped = filters.customer_name.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(quotes.customerName, `%${escaped}%`));
    }
    if (filters.date_from) where.push(gte(quotes.quoteDate, filters.date_from));
    if (filters.date_to) where.push(lte(quotes.quoteDate, filters.date_to));

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? quotes.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(quotes)
      .where(where.length ? and(...where) : undefined)
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(quotes)
      .where(where.length ? and(...where) : undefined);

    const total = Number(countRows[0]?.count ?? 0);

    return { data, total };
  },

  async findById(id: string): Promise<QuoteWithLines | null> {
    const db = getDb() as any;
    const quoteRows = await db.select().from(quotes).where(eq(quotes.quoteId, id)).limit(1);
    const quote = quoteRows[0];
    if (!quote) return null;

    const lines = await db
      .select({
        quoteLineId: quoteLines.quoteLineId,
        quoteId: quoteLines.quoteId,
        itemDescription: quoteLines.itemDescription,
        quantity: quoteLines.quantity,
        unitPrice: quoteLines.unitPrice,
        amount: quoteLines.amount,
        taxClassId: quoteLines.taxClassId,
        sortOrder: quoteLines.sortOrder,
        tax_code: taxClasses.taxCode,
      })
      .from(quoteLines)
      .leftJoin(taxClasses, eq(taxClasses.taxClassId, quoteLines.taxClassId))
      .where(eq(quoteLines.quoteId, id))
      .orderBy(quoteLines.sortOrder);

    return { ...quote, lines };
  },

  async findByNumber(quoteNumber: string): Promise<QuoteRow | null> {
    const db = getDb() as any;
    const rows = await db.select().from(quotes).where(eq(quotes.quoteNumber, quoteNumber)).limit(1);
    return rows[0] ?? null;
  },

  async create(data: {
    quote: Omit<QuoteRow, 'quoteId' | 'createdAt' | 'updatedAt'>;
    lines: Array<Omit<QuoteLineRow, 'quoteLineId'>>;
  }): Promise<QuoteWithLines> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const quoteRows = await tx.insert(quotes).values(data.quote).returning();
      const quote = quoteRows[0]!;

      const insertedLines = await tx
        .insert(quoteLines)
        .values(data.lines.map((line) => ({ ...line, quoteId: quote.quoteId })))
        .returning();

      const enrichedLines = await tx
        .select({
          quoteLineId: quoteLines.quoteLineId,
          quoteId: quoteLines.quoteId,
          itemDescription: quoteLines.itemDescription,
          quantity: quoteLines.quantity,
          unitPrice: quoteLines.unitPrice,
          amount: quoteLines.amount,
          taxClassId: quoteLines.taxClassId,
          sortOrder: quoteLines.sortOrder,
          tax_code: taxClasses.taxCode,
        })
        .from(quoteLines)
        .leftJoin(taxClasses, eq(taxClasses.taxClassId, quoteLines.taxClassId))
        .where(eq(quoteLines.quoteId, quote.quoteId))
        .orderBy(quoteLines.sortOrder);

      return { ...quote, lines: enrichedLines };
    });
  },

  async update(
    id: string,
    data: {
      quote: Partial<Omit<QuoteRow, 'quoteId' | 'createdAt'>>;
      lines: Array<Omit<QuoteLineRow, 'quoteLineId'>>;
    },
  ): Promise<QuoteWithLines | null> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const updated = await tx
        .update(quotes)
        .set({ ...data.quote, updatedAt: new Date() })
        .where(eq(quotes.quoteId, id))
        .returning();
      const quote = updated[0];
      if (!quote) return null;

      await tx.delete(quoteLines).where(eq(quoteLines.quoteId, id));
      await tx
        .insert(quoteLines)
        .values(data.lines.map((line) => ({ ...line, quoteId: id })));

      const enrichedLines = await tx
        .select({
          quoteLineId: quoteLines.quoteLineId,
          quoteId: quoteLines.quoteId,
          itemDescription: quoteLines.itemDescription,
          quantity: quoteLines.quantity,
          unitPrice: quoteLines.unitPrice,
          amount: quoteLines.amount,
          taxClassId: quoteLines.taxClassId,
          sortOrder: quoteLines.sortOrder,
          tax_code: taxClasses.taxCode,
        })
        .from(quoteLines)
        .leftJoin(taxClasses, eq(taxClasses.taxClassId, quoteLines.taxClassId))
        .where(eq(quoteLines.quoteId, id))
        .orderBy(quoteLines.sortOrder);

      return { ...quote, lines: enrichedLines };
    });
  },

  async updateStatus(id: string, status: string): Promise<QuoteRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(quotes)
      .set({ status, updatedAt: new Date() })
      .where(eq(quotes.quoteId, id))
      .returning();
    return rows[0] ?? null;
  },

  async delete(id: string): Promise<QuoteRow | null> {
    const db = getDb() as any;
    const rows = await db.delete(quotes).where(eq(quotes.quoteId, id)).returning();
    return rows[0] ?? null;
  },
};
