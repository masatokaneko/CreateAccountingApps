import { and, eq, gte, lte } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { auditLogs } from '../db/schema/index.js';
import type { AuditLog } from '../types/domain.js';

export type AuditLogFilters = {
  user_id?: string;
  action?: string;
  target_table?: string;
  target_id?: string;
  date_from?: string;
  date_to?: string;
};

export const auditLogRepo = {
  async create(data: Omit<AuditLog, 'logId' | 'createdAt'>): Promise<AuditLog> {
    const db = getDb();
    const rows = await db.insert(auditLogs).values(data).returning();
    return rows[0]!;
  },

  async findAll(filters: AuditLogFilters = {}): Promise<AuditLog[]> {
    const db = getDb();
    const where = [] as Array<ReturnType<typeof and>>;
    if (filters.user_id) where.push(eq(auditLogs.userId, filters.user_id));
    if (filters.action) where.push(eq(auditLogs.action, filters.action));
    if (filters.target_table) where.push(eq(auditLogs.targetTable, filters.target_table));
    if (filters.target_id) where.push(eq(auditLogs.targetId, filters.target_id));
    if (filters.date_from) where.push(gte(auditLogs.createdAt, new Date(filters.date_from)));
    if (filters.date_to) where.push(lte(auditLogs.createdAt, new Date(filters.date_to)));

    return db.select().from(auditLogs).where(where.length ? and(...where) : undefined).orderBy(auditLogs.createdAt);
  },
};
