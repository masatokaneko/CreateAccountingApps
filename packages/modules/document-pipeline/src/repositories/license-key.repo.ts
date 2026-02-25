import type { AnyColumn } from 'drizzle-orm';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { getDb } from '../db/connection.js';
import { pipelineLicenseKeys } from '../db/schema.js';

export type LicenseKeyRow = typeof pipelineLicenseKeys.$inferSelect;

export type LicenseKeyFilters = {
  status?: string;
  order_id?: string;
  license_type?: string;
};

const ORDERABLE_FIELDS: Record<string, AnyColumn> = {
  created_at: pipelineLicenseKeys.createdAt,
  issued_at: pipelineLicenseKeys.issuedAt,
  status: pipelineLicenseKeys.status,
  product_name: pipelineLicenseKeys.productName,
  license_type: pipelineLicenseKeys.licenseType,
};

export const licenseKeyRepo = {
  async findAll(
    filters: LicenseKeyFilters,
    pagination: { page: number; per_page: number; sort: string; order: 'asc' | 'desc' },
  ): Promise<{ data: LicenseKeyRow[]; total: number }> {
    const db = getDb() as any;
    const where = [] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(pipelineLicenseKeys.status, filters.status));
    if (filters.order_id) where.push(eq(pipelineLicenseKeys.orderId, filters.order_id));
    if (filters.license_type) where.push(eq(pipelineLicenseKeys.licenseType, filters.license_type));

    const orderColumn = ORDERABLE_FIELDS[pagination.sort] ?? pipelineLicenseKeys.createdAt;
    const orderExpr = pagination.order === 'asc' ? asc(orderColumn) : desc(orderColumn);
    const offset = (pagination.page - 1) * pagination.per_page;

    const data = await db
      .select()
      .from(pipelineLicenseKeys)
      .where(where.length ? and(...where) : undefined)
      .orderBy(orderExpr)
      .limit(pagination.per_page)
      .offset(offset);

    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(pipelineLicenseKeys)
      .where(where.length ? and(...where) : undefined);

    return { data, total: Number(countRows[0]?.count ?? 0) };
  },

  async findById(id: string): Promise<LicenseKeyRow | null> {
    const db = getDb() as any;
    const rows = await db
      .select()
      .from(pipelineLicenseKeys)
      .where(eq(pipelineLicenseKeys.licenseKeyId, id))
      .limit(1);
    return rows[0] ?? null;
  },

  async findByOrderId(orderId: string): Promise<LicenseKeyRow[]> {
    const db = getDb() as any;
    return db
      .select()
      .from(pipelineLicenseKeys)
      .where(eq(pipelineLicenseKeys.orderId, orderId))
      .orderBy(pipelineLicenseKeys.createdAt);
  },

  async countByOrderId(orderId: string): Promise<number> {
    const db = getDb() as any;
    const rows = await db
      .select({ count: sql<number>`count(*)` })
      .from(pipelineLicenseKeys)
      .where(eq(pipelineLicenseKeys.orderId, orderId));
    return Number(rows[0]?.count ?? 0);
  },

  generateKeyValue(): string {
    return randomUUID().toUpperCase();
  },

  async create(data: Partial<LicenseKeyRow>): Promise<LicenseKeyRow> {
    const db = getDb() as any;
    const rows = await db.insert(pipelineLicenseKeys).values(data).returning();
    return rows[0]!;
  },

  async updateStatus(id: string, status: string, extra?: Partial<LicenseKeyRow>): Promise<LicenseKeyRow | null> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineLicenseKeys)
      .set({ status, ...extra, updatedAt: new Date() })
      .where(eq(pipelineLicenseKeys.licenseKeyId, id))
      .returning();
    return rows[0] ?? null;
  },

  async revokeByOrderId(orderId: string, reason: string): Promise<number> {
    const db = getDb() as any;
    const rows = await db
      .update(pipelineLicenseKeys)
      .set({
        status: 'revoked',
        revokedAt: new Date(),
        revokeReason: reason,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(pipelineLicenseKeys.orderId, orderId),
          sql`${pipelineLicenseKeys.status} IN ('issued', 'active')`,
        ),
      )
      .returning();
    return rows.length;
  },

  async delete(id: string): Promise<LicenseKeyRow | null> {
    const db = getDb() as any;
    const rows = await db
      .delete(pipelineLicenseKeys)
      .where(
        and(
          eq(pipelineLicenseKeys.licenseKeyId, id),
          eq(pipelineLicenseKeys.status, 'issued'),
        ),
      )
      .returning();
    return rows[0] ?? null;
  },
};
