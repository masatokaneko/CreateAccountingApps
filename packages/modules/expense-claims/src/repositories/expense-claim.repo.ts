import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, gte, ilike, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { expenseClaims, expenseClaimLines } from '../db/schema.js';

export type ExpenseClaimFilters = {
  status?: string;
  claimant_name?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
};

export type ExpenseClaimWithLines = typeof expenseClaims.$inferSelect & {
  lines: Array<typeof expenseClaimLines.$inferSelect>;
};

export type ExpenseClaimListResult = {
  data: Array<typeof expenseClaims.$inferSelect>;
  total: number;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  claim_date: expenseClaims.claimDate,
  created_at: expenseClaims.createdAt,
  updated_at: expenseClaims.updatedAt,
  status: expenseClaims.status,
  claim_number: expenseClaims.claimNumber,
  total_amount: expenseClaims.totalAmount,
};

export const expenseClaimRepo = {
  async findAll(
    filters: ExpenseClaimFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<ExpenseClaimListResult> {
    const db = getDb() as any;
    const where = [] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(expenseClaims.status, filters.status));
    if (filters.claimant_name) {
      const escaped = filters.claimant_name.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(expenseClaims.claimantName, `%${escaped}%`));
    }
    if (filters.date_from) where.push(gte(expenseClaims.claimDate, filters.date_from));
    if (filters.date_to) where.push(lte(expenseClaims.claimDate, filters.date_to));
    if (filters.search) {
      const escaped = filters.search.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(expenseClaims.notes, `%${escaped}%`));
    }

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? expenseClaims.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(expenseClaims)
      .where(where.length ? and(...where) : undefined)
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(expenseClaims)
      .where(where.length ? and(...where) : undefined);

    const total = Number(countRows[0]?.count ?? 0);

    return { data, total };
  },

  async findById(id: string): Promise<ExpenseClaimWithLines | null> {
    const db = getDb() as any;
    const rows = await db.select().from(expenseClaims).where(eq(expenseClaims.claimId, id)).limit(1);
    const claim = rows[0];
    if (!claim) return null;

    const lines = await db
      .select()
      .from(expenseClaimLines)
      .where(eq(expenseClaimLines.claimId, id))
      .orderBy(expenseClaimLines.sortOrder);

    return { ...claim, lines };
  },

  async findByNumber(claimNumber: string): Promise<ExpenseClaimWithLines | null> {
    const db = getDb() as any;
    const rows = await db.select().from(expenseClaims).where(eq(expenseClaims.claimNumber, claimNumber)).limit(1);
    const claim = rows[0];
    if (!claim) return null;

    const lines = await db
      .select()
      .from(expenseClaimLines)
      .where(eq(expenseClaimLines.claimId, claim.claimId))
      .orderBy(expenseClaimLines.sortOrder);

    return { ...claim, lines };
  },

  async create(data: {
    claim: Omit<typeof expenseClaims.$inferInsert, 'claimId' | 'createdAt' | 'updatedAt'>;
    lines: Array<Omit<typeof expenseClaimLines.$inferInsert, 'lineId'>>;
  }): Promise<ExpenseClaimWithLines> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const claimRows = await tx.insert(expenseClaims).values(data.claim).returning();
      const claim = claimRows[0]!;

      const lines = data.lines.length > 0
        ? await tx
            .insert(expenseClaimLines)
            .values(data.lines.map((line: any) => ({ ...line, claimId: claim.claimId })))
            .returning()
        : [];

      return { ...claim, lines };
    });
  },

  async update(
    id: string,
    data: {
      claim: Partial<Omit<typeof expenseClaims.$inferInsert, 'claimId' | 'createdAt'>>;
      lines?: Array<Omit<typeof expenseClaimLines.$inferInsert, 'lineId'>>;
    },
  ): Promise<ExpenseClaimWithLines | null> {
    const db = getDb() as any;
    return db.transaction(async (tx: any) => {
      const updated = await tx
        .update(expenseClaims)
        .set({ ...data.claim, updatedAt: new Date() })
        .where(eq(expenseClaims.claimId, id))
        .returning();
      const claim = updated[0];
      if (!claim) return null;

      if (data.lines) {
        await tx.delete(expenseClaimLines).where(eq(expenseClaimLines.claimId, id));
        const lines = data.lines.length > 0
          ? await tx
              .insert(expenseClaimLines)
              .values(data.lines.map((line: any) => ({ ...line, claimId: id })))
              .returning()
          : [];
        return { ...claim, lines };
      }

      const lines = await tx
        .select()
        .from(expenseClaimLines)
        .where(eq(expenseClaimLines.claimId, id))
        .orderBy(expenseClaimLines.sortOrder);

      return { ...claim, lines };
    });
  },

  async updateStatus(id: string, status: string, journalId?: string): Promise<typeof expenseClaims.$inferSelect | null> {
    const db = getDb() as any;
    const set: Record<string, unknown> = { status, updatedAt: new Date() };
    if (journalId !== undefined) set.journalId = journalId;
    const rows = await db
      .update(expenseClaims)
      .set(set)
      .where(eq(expenseClaims.claimId, id))
      .returning();
    return rows[0] ?? null;
  },

  async delete(id: string): Promise<typeof expenseClaims.$inferSelect | null> {
    return this.updateStatus(id, 'deleted');
  },
};
