import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { apiKeys, refreshTokens, users } from '../db/schema/index.js';
import type { ApiKey, RefreshToken, User } from '../types/domain.js';

export const userRepo = {
  async findAll(): Promise<User[]> {
    const db = getDb();
    return db.select().from(users).orderBy(users.createdAt);
  },

  async findById(id: string): Promise<User | null> {
    const db = getDb();
    const rows = await db.select().from(users).where(eq(users.userId, id)).limit(1);
    return rows[0] ?? null;
  },

  async findByEmail(email: string): Promise<User | null> {
    const db = getDb();
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return rows[0] ?? null;
  },

  async findByUsername(username: string): Promise<User | null> {
    const db = getDb();
    const rows = await db.select().from(users).where(eq(users.username, username)).limit(1);
    return rows[0] ?? null;
  },

  async create(data: Omit<User, 'userId' | 'createdAt'>): Promise<User> {
    const db = getDb();
    const rows = await db.insert(users).values(data).returning();
    return rows[0]!;
  },

  async update(id: string, data: Partial<Omit<User, 'userId' | 'createdAt'>>): Promise<User | null> {
    const db = getDb();
    const rows = await db.update(users).set(data).where(eq(users.userId, id)).returning();
    return rows[0] ?? null;
  },

  async deactivate(id: string): Promise<User | null> {
    return this.update(id, { isActive: false });
  },

  async createApiKey(data: Omit<ApiKey, 'keyId' | 'createdAt' | 'lastUsedAt'>): Promise<ApiKey> {
    const db = getDb();
    const rows = await db.insert(apiKeys).values(data).returning();
    return rows[0]!;
  },

  async findApiKeysByUser(userId: string): Promise<ApiKey[]> {
    const db = getDb();
    return db.select().from(apiKeys).where(eq(apiKeys.userId, userId)).orderBy(apiKeys.createdAt);
  },

  async findApiKeyByPrefix(prefix: string): Promise<ApiKey | null> {
    const db = getDb();
    const rows = await db.select().from(apiKeys).where(eq(apiKeys.keyPrefix, prefix)).limit(1);
    return rows[0] ?? null;
  },

  async findApiKeyById(id: string): Promise<ApiKey | null> {
    const db = getDb();
    const rows = await db.select().from(apiKeys).where(eq(apiKeys.keyId, id)).limit(1);
    return rows[0] ?? null;
  },

  async deactivateApiKey(keyId: string): Promise<ApiKey | null> {
    const db = getDb();
    const rows = await db
      .update(apiKeys)
      .set({ isActive: false })
      .where(eq(apiKeys.keyId, keyId))
      .returning();
    return rows[0] ?? null;
  },

  async updateLastUsed(keyId: string): Promise<void> {
    const db = getDb();
    await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.keyId, keyId));
  },

  async createRefreshToken(data: Omit<RefreshToken, 'tokenId' | 'createdAt' | 'revokedAt'>): Promise<RefreshToken> {
    const db = getDb();
    const rows = await db.insert(refreshTokens).values(data).returning();
    return rows[0]!;
  },

  async findRefreshToken(tokenHash: string): Promise<RefreshToken | null> {
    const db = getDb();
    const rows = await db
      .select()
      .from(refreshTokens)
      .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async revokeRefreshToken(tokenId: string): Promise<RefreshToken | null> {
    const db = getDb();
    const rows = await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.tokenId, tokenId))
      .returning();
    return rows[0] ?? null;
  },

  async revokeAllUserTokens(userId: string): Promise<number> {
    const db = getDb();
    const rows = await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)))
      .returning({ tokenId: refreshTokens.tokenId });
    return rows.length;
  },
};
