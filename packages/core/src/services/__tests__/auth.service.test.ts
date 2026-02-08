import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { generateKeyPairSync } from 'node:crypto';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import bcrypt from 'bcrypt';
import { getDb } from '../../db/index.js';
import { users, apiKeys, refreshTokens } from '../../db/schema/index.js';
import type { Database } from '../../db/index.js';

// Generate RSA key pair for tests
const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const tmpDir = join(import.meta.dirname ?? '.', '..', '..', '..', '.test-keys');
const privateKeyPath = join(tmpDir, 'private.pem');
const publicKeyPath = join(tmpDir, 'public.pem');

// Write keys to temp files before mocking
mkdirSync(tmpDir, { recursive: true });
writeFileSync(privateKeyPath, privateKey as string);
writeFileSync(publicKeyPath, publicKey as string);

// Mock env to provide JWT key paths and other required fields
vi.mock('../../config/env.js', () => ({
  getClosedPeriods: () => [],
  getEnv: () => ({
    DATABASE_URL: process.env.DATABASE_URL,
    CLOSED_PERIODS: '',
    NODE_ENV: 'test',
    JWT_PRIVATE_KEY_PATH: privateKeyPath,
    JWT_PUBLIC_KEY_PATH: publicKeyPath,
    JWT_ISSUER: 'accounting-api-test',
    JWT_ACCESS_TOKEN_EXPIRES_IN: '15m',
    JWT_REFRESH_TOKEN_EXPIRES_IN: '7d',
  }),
}));

const { authService } = await import('../auth.service.js');

let db: Database;

const TEST_PASSWORD = 'TestPassword123!';
let testPasswordHash: string;

beforeAll(async () => {
  db = getDb();
  testPasswordHash = await bcrypt.hash(TEST_PASSWORD, 4); // low rounds for test speed
});

afterAll(async () => {
  await db.execute(sql`DELETE FROM refresh_tokens WHERE user_id IN (SELECT user_id FROM users WHERE username LIKE 'test_%')`);
  await db.execute(sql`DELETE FROM api_keys WHERE user_id IN (SELECT user_id FROM users WHERE username LIKE 'test_%')`);
  await db.execute(sql`DELETE FROM users WHERE username LIKE 'test_%'`);
  // Clean up temp keys
  try { rmSync(tmpDir, { recursive: true }); } catch {}
});

async function cleanAuthData() {
  await db.execute(sql`DELETE FROM refresh_tokens WHERE user_id IN (SELECT user_id FROM users WHERE username LIKE 'test_%')`);
  await db.execute(sql`DELETE FROM api_keys WHERE user_id IN (SELECT user_id FROM users WHERE username LIKE 'test_%')`);
  await db.execute(sql`DELETE FROM users WHERE username LIKE 'test_%'`);
}

async function createTestUser(overrides: Partial<{
  username: string;
  email: string;
  role: string;
  isActive: boolean;
}> = {}) {
  const username = overrides.username ?? `test_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const rows = await db.insert(users).values({
    username,
    email: overrides.email ?? `${username}@test.example.com`,
    passwordHash: testPasswordHash,
    role: overrides.role ?? 'editor',
    isActive: overrides.isActive ?? true,
    mustChangePassword: false,
    metadata: {},
  }).returning();
  return rows[0]!;
}

describe('authService', () => {
  beforeEach(async () => {
    await cleanAuthData();
  });

  describe('login', () => {
    it('should login with valid credentials and return tokens', async () => {
      const user = await createTestUser({ email: 'login-test@test.example.com' });

      const result = await authService.login(user.email!, TEST_PASSWORD);

      expect(result.user.userId).toBe(user.userId);
      expect(result.user.username).toBe(user.username);
      expect(result.user.role).toBe('editor');
      expect(result.access_token).toBeDefined();
      expect(typeof result.access_token).toBe('string');
      expect(result.refresh_token).toBeDefined();
      expect(typeof result.refresh_token).toBe('string');
    });

    it('should reject login with wrong password', async () => {
      const user = await createTestUser({ email: 'wrong-pw@test.example.com' });

      await expect(authService.login(user.email!, 'WrongPassword!')).rejects.toThrow(
        'Invalid credentials',
      );
    });

    it('should reject login with non-existent email', async () => {
      await expect(authService.login('noone@test.example.com', TEST_PASSWORD)).rejects.toThrow(
        'Invalid credentials',
      );
    });

    it('should reject login for inactive user', async () => {
      const user = await createTestUser({
        email: 'inactive@test.example.com',
        isActive: false,
      });

      await expect(authService.login(user.email!, TEST_PASSWORD)).rejects.toThrow(
        'User inactive',
      );
    });
  });

  describe('validateJwt', () => {
    it('should validate a valid JWT and return user info', async () => {
      const user = await createTestUser({ email: 'jwt-test@test.example.com' });
      const loginResult = await authService.login(user.email!, TEST_PASSWORD);

      const authUser = await authService.validateJwt(loginResult.access_token);

      expect(authUser.userId).toBe(user.userId);
      expect(authUser.username).toBe(user.username);
      expect(authUser.role).toBe('editor');
      expect(authUser.isActive).toBe(true);
    });

    it('should reject an invalid JWT', async () => {
      await expect(authService.validateJwt('invalid.token.here')).rejects.toThrow();
    });

    it('should reject JWT for deactivated user', async () => {
      const user = await createTestUser({ email: 'deactivated-jwt@test.example.com' });
      const loginResult = await authService.login(user.email!, TEST_PASSWORD);

      // Deactivate user after login
      await db.execute(sql`UPDATE users SET is_active = false WHERE user_id = ${user.userId}::uuid`);

      await expect(authService.validateJwt(loginResult.access_token)).rejects.toThrow(
        'User inactive',
      );
    });
  });

  describe('refreshToken', () => {
    it('should issue new access token from refresh token', async () => {
      const user = await createTestUser({ email: 'refresh-test@test.example.com' });
      const loginResult = await authService.login(user.email!, TEST_PASSWORD);

      const result = await authService.refreshToken(loginResult.refresh_token);

      expect(result.access_token).toBeDefined();
      expect(typeof result.access_token).toBe('string');
      // New access token should be valid
      const authUser = await authService.validateJwt(result.access_token);
      expect(authUser.userId).toBe(user.userId);
    });

    it('should reject invalid refresh token', async () => {
      await expect(authService.refreshToken('invalid-refresh-token')).rejects.toThrow(
        'Refresh token invalid',
      );
    });
  });

  describe('changePassword', () => {
    it('should change password successfully', async () => {
      const user = await createTestUser({ email: 'changepw@test.example.com' });
      const newPassword = 'NewPassword456!';

      const result = await authService.changePassword(user.userId, TEST_PASSWORD, newPassword);
      expect(result.changed).toBe(true);

      // Should login with new password
      const loginResult = await authService.login(user.email!, newPassword);
      expect(loginResult.user.userId).toBe(user.userId);
    });

    it('should reject change with wrong old password', async () => {
      const user = await createTestUser({ email: 'changepw-fail@test.example.com' });

      await expect(
        authService.changePassword(user.userId, 'WrongOldPassword!', 'NewPw123!'),
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('API key management', () => {
    it('should generate and validate an API key', async () => {
      const user = await createTestUser({ email: 'apikey@test.example.com' });

      const keyResult = await authService.generateApiKey(user.userId, 'test-key');
      expect(keyResult.api_key).toBeDefined();
      expect(keyResult.api_key).toMatch(/^ak_/);
      expect(keyResult.key_prefix).toBeDefined();

      // Validate the generated key
      const authUser = await authService.validateApiKey(keyResult.key_prefix, keyResult.api_key);
      expect(authUser.userId).toBe(user.userId);
      expect(authUser.role).toBe('editor');
    });

    it('should reject invalid API key', async () => {
      await expect(authService.validateApiKey('fake', 'ak_fake.invalid')).rejects.toThrow(
        'Invalid API key',
      );
    });

    it('should reject API key for non-existent user', async () => {
      await expect(
        authService.generateApiKey('00000000-0000-0000-0000-000000000000'),
      ).rejects.toThrow('User not found');
    });
  });

  describe('role-based access', () => {
    it('should return correct role in auth user for admin', async () => {
      const user = await createTestUser({
        email: 'admin-rbac@test.example.com',
        role: 'admin',
      });
      const loginResult = await authService.login(user.email!, TEST_PASSWORD);
      expect(loginResult.user.role).toBe('admin');

      const jwtUser = await authService.validateJwt(loginResult.access_token);
      expect(jwtUser.role).toBe('admin');
    });

    it('should return correct role in auth user for viewer', async () => {
      const user = await createTestUser({
        email: 'viewer-rbac@test.example.com',
        role: 'viewer',
      });
      const loginResult = await authService.login(user.email!, TEST_PASSWORD);
      expect(loginResult.user.role).toBe('viewer');
    });

    it('should return correct role in auth user for ai_agent', async () => {
      const user = await createTestUser({
        email: 'ai-rbac@test.example.com',
        role: 'ai_agent',
      });
      const loginResult = await authService.login(user.email!, TEST_PASSWORD);
      expect(loginResult.user.role).toBe('ai_agent');
    });
  });
});
