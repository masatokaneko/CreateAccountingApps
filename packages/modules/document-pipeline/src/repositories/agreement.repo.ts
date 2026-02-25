import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, ilike, isNull, sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';
import { pipelineAgreements } from '../db/schema.js';

export type AgreementRow = typeof pipelineAgreements.$inferSelect;

export type AgreementFilters = {
  status?: string;
  customer_name?: string;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  created_at: pipelineAgreements.createdAt,
  effective_date: pipelineAgreements.effectiveDate,
  agreement_number: pipelineAgreements.agreementNumber,
  customer_name: pipelineAgreements.customerName,
  status: pipelineAgreements.status,
};

export const agreementRepo = {
  async findAll(
    filters: AgreementFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<{ data: AgreementRow[]; total: number }> {
    const db = getDb() as any;
    const where = [isNull(pipelineAgreements.deletedAt)] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(pipelineAgreements.status, filters.status));
    if (filters.customer_name) {
      const escaped = filters.customer_name.replace(/[%_\\]/g, '\\$&');
      where.push(ilike(pipelineAgreements.customerName, `%${escaped}%`));
    }

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? pipelineAgreements.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(pipelineAgreements)
      .where(and(...where))
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(pipelineAgreements)
      .where(and(...where));

    return { data, total: Number(countRows[0]?.count ?? 0) };
  },

  async findById(id: string): Promise<AgreementRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineAgreements)
      .where(and(eq(pipelineAgreements.agreementId, id), isNull(pipelineAgreements.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async generateAgreementNumber(): Promise<string> {
    const db = getDb() as any;
    const now = new Date();
    const prefix = `SA-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rows = await db
      .select({ agreementNumber: pipelineAgreements.agreementNumber })
      .from(pipelineAgreements)
      .where(ilike(pipelineAgreements.agreementNumber, `${prefix}-%`))
      .orderBy(desc(pipelineAgreements.agreementNumber))
      .limit(1);

    const lastNum = rows[0]
      ? parseInt(rows[0].agreementNumber.split('-').pop() ?? '0', 10)
      : 0;
    return `${prefix}-${String(lastNum + 1).padStart(4, '0')}`;
  },

  async create(data: Partial<AgreementRow>): Promise<AgreementRow> {
    const db = getDb() as any;
    const rows = await db.insert(pipelineAgreements).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<AgreementRow>): Promise<AgreementRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineAgreements)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(pipelineAgreements.agreementId, id), isNull(pipelineAgreements.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async updateStatus(id: string, status: string, extra?: Partial<AgreementRow>): Promise<AgreementRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineAgreements)
      .set({ status, ...extra, updatedAt: new Date() })
      .where(and(eq(pipelineAgreements.agreementId, id), isNull(pipelineAgreements.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async softDelete(id: string): Promise<AgreementRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineAgreements)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(pipelineAgreements.agreementId, id), isNull(pipelineAgreements.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },
};
