import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, gte, ilike, inArray, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { accounts, journalLines, journals, taxClasses } from '../db/schema/index.js';
import type { Journal, JournalLine } from '../types/domain.js';

export type JournalFilters = {
  status?: string;
  fiscal_period?: string;
  date_from?: string;
  date_to?: string;
  source_type?: string;
  account_code?: string;
  search?: string;
  ai_suggested?: boolean;
  min_confidence?: number;
  max_confidence?: number;
};

export type JournalWithLines = Journal & {
  lines: Array<JournalLine & {
    account_code: string;
    account_name: string;
    account_type: string;
    tax_code: string | null;
  }>;
};

export type JournalListResult = {
  data: Journal[];
  total: number;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  journal_date: journals.journalDate,
  created_at: journals.createdAt,
  updated_at: journals.updatedAt,
  status: journals.status,
  fiscal_period: journals.fiscalPeriod,
};

export const journalRepo = {
  async findAll(
    filters: JournalFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<JournalListResult> {
    const db = getDb();
    const where = [] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(journals.status, filters.status));
    if (filters.fiscal_period) where.push(eq(journals.fiscalPeriod, filters.fiscal_period));
    if (filters.date_from) where.push(gte(journals.journalDate, filters.date_from));
    if (filters.date_to) where.push(lte(journals.journalDate, filters.date_to));
    if (filters.source_type) where.push(eq(journals.sourceType, filters.source_type));
    if (filters.search) {
      const escaped = filters.search.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(journals.description, `%${escaped}%`));
    }

    if (filters.account_code) {
      where.push(
        sql`${journals.journalId} in (select ${journalLines.journalId} from ${journalLines} inner join ${accounts} on ${accounts.accountId} = ${journalLines.accountId} where ${accounts.accountCode} = ${filters.account_code})`,
      );
    }

    if (typeof filters.ai_suggested === 'boolean') {
      where.push(
        sql`${journals.journalId} in (select ${journalLines.journalId} from ${journalLines} where ${journalLines.aiSuggested} = ${filters.ai_suggested})`,
      );
    }

    if (filters.min_confidence !== undefined) {
      where.push(
        sql`${journals.journalId} in (select ${journalLines.journalId} from ${journalLines} where ${journalLines.aiConfidence} >= ${filters.min_confidence})`,
      );
    }

    if (filters.max_confidence !== undefined) {
      where.push(
        sql`${journals.journalId} in (select ${journalLines.journalId} from ${journalLines} where ${journalLines.aiConfidence} <= ${filters.max_confidence})`,
      );
    }

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? journals.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);

    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(journals)
      .where(where.length ? and(...where) : undefined)
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(journals)
      .where(where.length ? and(...where) : undefined);

    const total = Number(countRows[0]?.count ?? 0);

    return { data, total };
  },

  async findById(id: string): Promise<JournalWithLines | null> {
    const db = getDb();
    const journalRows = await db.select().from(journals).where(eq(journals.journalId, id)).limit(1);
    const journal = journalRows[0];
    if (!journal) return null;

    const lines = await db
      .select({
        lineId: journalLines.lineId,
        journalId: journalLines.journalId,
        accountId: journalLines.accountId,
        lineNo: journalLines.lineNo,
        amount: journalLines.amount,
        currency: journalLines.currency,
        amountInCurrency: journalLines.amountInCurrency,
        taxClassId: journalLines.taxClassId,
        description: journalLines.description,
        tags: journalLines.tags,
        aiSuggested: journalLines.aiSuggested,
        aiConfidence: journalLines.aiConfidence,
        metadata: journalLines.metadata,
        createdAt: journalLines.createdAt,
        account_code: accounts.accountCode,
        account_name: accounts.accountName,
        account_type: accounts.accountType,
        tax_code: taxClasses.taxCode,
      })
      .from(journalLines)
      .innerJoin(accounts, eq(accounts.accountId, journalLines.accountId))
      .leftJoin(taxClasses, eq(taxClasses.taxClassId, journalLines.taxClassId))
      .where(eq(journalLines.journalId, id))
      .orderBy(journalLines.lineNo);

    return { ...journal, lines };
  },

  async create(data: {
    journal: Omit<Journal, 'journalId' | 'createdAt' | 'updatedAt'>;
    lines: Array<Omit<JournalLine, 'lineId' | 'createdAt'>>;
  }): Promise<JournalWithLines> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const journalRows = await tx.insert(journals).values(data.journal).returning();
      const journal = journalRows[0]!;
      const lines = await tx
        .insert(journalLines)
        .values(data.lines.map((line) => ({ ...line, journalId: journal.journalId })))
        .returning();

      const enrichedLines = await tx
        .select({
          lineId: journalLines.lineId,
          journalId: journalLines.journalId,
          accountId: journalLines.accountId,
          lineNo: journalLines.lineNo,
          amount: journalLines.amount,
          currency: journalLines.currency,
          amountInCurrency: journalLines.amountInCurrency,
          taxClassId: journalLines.taxClassId,
          description: journalLines.description,
          tags: journalLines.tags,
          aiSuggested: journalLines.aiSuggested,
          aiConfidence: journalLines.aiConfidence,
          metadata: journalLines.metadata,
          createdAt: journalLines.createdAt,
          account_code: accounts.accountCode,
          account_name: accounts.accountName,
          account_type: accounts.accountType,
          tax_code: taxClasses.taxCode,
        })
        .from(journalLines)
        .innerJoin(accounts, eq(accounts.accountId, journalLines.accountId))
        .leftJoin(taxClasses, eq(taxClasses.taxClassId, journalLines.taxClassId))
        .where(inArray(journalLines.lineId, lines.map((line) => line.lineId)))
        .orderBy(journalLines.lineNo);

      return { ...journal, lines: enrichedLines };
    });
  },

  async update(
    id: string,
    data: {
      journal: Partial<Omit<Journal, 'journalId' | 'createdAt'>>;
      lines: Array<Omit<JournalLine, 'lineId' | 'createdAt'>>;
    },
  ): Promise<JournalWithLines | null> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const updated = await tx
        .update(journals)
        .set({ ...data.journal, updatedAt: new Date() })
        .where(eq(journals.journalId, id))
        .returning();
      const journal = updated[0];
      if (!journal) return null;

      await tx.delete(journalLines).where(eq(journalLines.journalId, id));
      const lines = await tx
        .insert(journalLines)
        .values(data.lines.map((line) => ({ ...line, journalId: id })))
        .returning();

      const enrichedLines = await tx
        .select({
          lineId: journalLines.lineId,
          journalId: journalLines.journalId,
          accountId: journalLines.accountId,
          lineNo: journalLines.lineNo,
          amount: journalLines.amount,
          currency: journalLines.currency,
          amountInCurrency: journalLines.amountInCurrency,
          taxClassId: journalLines.taxClassId,
          description: journalLines.description,
          tags: journalLines.tags,
          aiSuggested: journalLines.aiSuggested,
          aiConfidence: journalLines.aiConfidence,
          metadata: journalLines.metadata,
          createdAt: journalLines.createdAt,
          account_code: accounts.accountCode,
          account_name: accounts.accountName,
          account_type: accounts.accountType,
          tax_code: taxClasses.taxCode,
        })
        .from(journalLines)
        .innerJoin(accounts, eq(accounts.accountId, journalLines.accountId))
        .leftJoin(taxClasses, eq(taxClasses.taxClassId, journalLines.taxClassId))
        .where(inArray(journalLines.lineId, lines.map((line) => line.lineId)))
        .orderBy(journalLines.lineNo);

      return { ...journal, lines: enrichedLines };
    });
  },

  async updateStatus(id: string, status: string): Promise<Journal | null> {
    const db = getDb();
    const rows = await db
      .update(journals)
      .set({ status, updatedAt: new Date() })
      .where(eq(journals.journalId, id))
      .returning();
    return rows[0] ?? null;
  },

  async bulkUpdateStatus(ids: string[], status: string): Promise<number> {
    if (ids.length === 0) return 0;
    const db = getDb();
    const rows = await db
      .update(journals)
      .set({ status, updatedAt: new Date() })
      .where(inArray(journals.journalId, ids))
      .returning({ journalId: journals.journalId });
    return rows.length;
  },

  async delete(id: string): Promise<Journal | null> {
    return this.updateStatus(id, 'deleted');
  },
};
