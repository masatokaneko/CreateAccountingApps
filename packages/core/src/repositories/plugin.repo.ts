import { and, eq, ilike } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { plugins } from '../db/schema/index.js';
import type { Plugin } from '../types/domain.js';

export type PluginFilters = {
  status?: string;
  search?: string;
};

export const pluginRepo = {
  async findAll(filters: PluginFilters = {}): Promise<Plugin[]> {
    const db = getDb();
    const where = [] as Array<ReturnType<typeof and>>;
    if (filters.status) where.push(eq(plugins.status, filters.status));
    if (filters.search) where.push(ilike(plugins.name, `%${filters.search}%`));
    return db.select().from(plugins).where(where.length ? and(...where) : undefined).orderBy(plugins.createdAt);
  },

  async findById(id: string): Promise<Plugin | null> {
    const db = getDb();
    const rows = await db.select().from(plugins).where(eq(plugins.pluginId, id)).limit(1);
    return rows[0] ?? null;
  },

  async create(data: Omit<Plugin, 'pluginId' | 'createdAt' | 'updatedAt'>): Promise<Plugin> {
    const db = getDb();
    const rows = await db.insert(plugins).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<Omit<Plugin, 'pluginId' | 'createdAt'>>): Promise<Plugin | null> {
    const db = getDb();
    const rows = await db
      .update(plugins)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(plugins.pluginId, id))
      .returning();
    return rows[0] ?? null;
  },

  async activate(id: string): Promise<Plugin | null> {
    return this.update(id, { status: 'active' });
  },

  async deactivate(id: string): Promise<Plugin | null> {
    return this.update(id, { status: 'inactive' });
  },

  async remove(id: string): Promise<void> {
    const db = getDb();
    await db.delete(plugins).where(eq(plugins.pluginId, id));
  },
};
