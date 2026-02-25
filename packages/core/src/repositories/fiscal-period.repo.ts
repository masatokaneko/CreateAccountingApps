import { eq, sql, and } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { fiscalPeriods } from '../db/schema/index.js';
import { journals } from '../db/schema/index.js';

export const fiscalPeriodRepo = {
  async findAll() {
    const db = getDb();
    return db
      .select()
      .from(fiscalPeriods)
      .orderBy(sql`${fiscalPeriods.period} desc`);
  },

  async findByPeriod(period: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(fiscalPeriods)
      .where(eq(fiscalPeriods.period, period))
      .limit(1);
    return rows[0] ?? null;
  },

  async closePeriod(period: string, closedBy?: string) {
    const db = getDb();
    const now = new Date();
    const rows = await db
      .update(fiscalPeriods)
      .set({ isClosed: true, closedAt: now, closedBy: closedBy ?? null })
      .where(eq(fiscalPeriods.period, period))
      .returning();
    return rows[0] ?? null;
  },

  async reopenPeriod(period: string) {
    const db = getDb();
    const rows = await db
      .update(fiscalPeriods)
      .set({ isClosed: false, closedAt: null, closedBy: null })
      .where(eq(fiscalPeriods.period, period))
      .returning();
    return rows[0] ?? null;
  },

  async ensureExists(period: string) {
    const db = getDb();
    const existing = await this.findByPeriod(period);
    if (existing) return existing;

    // Derive start/end dates from period string (YYYY-MM)
    const [yearStr, monthStr] = period.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const startDate = `${yearStr}-${monthStr!.padStart(2, '0')}-01`;
    const lastDay = new Date(Date.UTC(year, month, 0));
    const endDate = `${lastDay.getUTCFullYear()}-${String(lastDay.getUTCMonth() + 1).padStart(2, '0')}-${String(lastDay.getUTCDate()).padStart(2, '0')}`;

    const rows = await db
      .insert(fiscalPeriods)
      .values({ period, startDate, endDate })
      .onConflictDoNothing()
      .returning();

    // If conflict occurred, re-fetch
    if (rows.length === 0) {
      return this.findByPeriod(period);
    }
    return rows[0]!;
  },

  async countDraftJournals(period: string): Promise<number> {
    const db = getDb();
    const rows = await db.execute(sql`
      select count(*)::int as cnt
      from ${journals}
      where ${journals.status} = 'draft'
        and ${journals.fiscalPeriod} = ${period}
    `);
    return (rows as any[])[0]?.cnt ?? 0;
  },
};
