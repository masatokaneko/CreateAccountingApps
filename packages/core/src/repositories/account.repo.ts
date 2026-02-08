import { and, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { accounts, journalLines } from '../db/schema/index.js';
import type { Account } from '../types/domain.js';

export type AccountFilters = {
  is_active?: boolean;
  account_type?: string;
  parent_id?: string | null;
  search?: string;
  flat?: boolean;
};

export type AccountTree = Account & { children?: AccountTree[] };

export const accountRepo = {
  async findAll(filters: AccountFilters = {}): Promise<AccountTree[]> {
    const db = getDb();
    const where = [] as Array<ReturnType<typeof and>>;

    if (typeof filters.is_active === 'boolean') {
      where.push(eq(accounts.isActive, filters.is_active));
    }
    if (filters.account_type) {
      where.push(eq(accounts.accountType, filters.account_type));
    }
    if (filters.parent_id !== undefined) {
      if (filters.parent_id === null) {
        where.push(isNull(accounts.parentAccountId));
      } else {
        where.push(eq(accounts.parentAccountId, filters.parent_id));
      }
    }
    if (filters.search) {
      const pattern = `%${filters.search}%`;
      where.push(or(ilike(accounts.accountCode, pattern), ilike(accounts.accountName, pattern)));
    }

    const rows = await db
      .select()
      .from(accounts)
      .where(where.length ? and(...where) : undefined)
      .orderBy(accounts.accountCode);

    if (filters.flat) return rows;

    const map = new Map<string, AccountTree>();
    for (const row of rows) {
      map.set(row.accountId, { ...row, children: [] });
    }

    const roots: AccountTree[] = [];
    for (const node of map.values()) {
      if (node.parentAccountId && map.has(node.parentAccountId)) {
        map.get(node.parentAccountId)?.children?.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  },

  async findById(id: string): Promise<Account | null> {
    const db = getDb();
    const rows = await db.select().from(accounts).where(eq(accounts.accountId, id)).limit(1);
    return rows[0] ?? null;
  },

  async findByCode(code: string): Promise<Account | null> {
    const db = getDb();
    const rows = await db.select().from(accounts).where(eq(accounts.accountCode, code)).limit(1);
    return rows[0] ?? null;
  },

  async findByCodes(codes: string[]): Promise<Account[]> {
    const db = getDb();
    if (codes.length === 0) return [];
    return db.select().from(accounts).where(inArray(accounts.accountCode, codes));
  },

  async create(data: Omit<Account, 'accountId' | 'createdAt' | 'updatedAt'>): Promise<Account> {
    const db = getDb();
    const rows = await db.insert(accounts).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<Omit<Account, 'accountId' | 'createdAt'>>): Promise<Account | null> {
    const db = getDb();
    const rows = await db
      .update(accounts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(accounts.accountId, id))
      .returning();
    return rows[0] ?? null;
  },

  async deactivate(id: string): Promise<Account | null> {
    return this.update(id, { isActive: false });
  },

  async activate(id: string): Promise<Account | null> {
    return this.update(id, { isActive: true });
  },

  async hasJournalLines(id: string): Promise<boolean> {
    const db = getDb();
    const rows = await db
      .select({ count: journalLines.lineId })
      .from(journalLines)
      .where(eq(journalLines.accountId, id))
      .limit(1);
    return Boolean(rows[0]);
  },
};
