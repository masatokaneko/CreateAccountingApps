import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { KeyLike } from 'jose';
import { importPKCS8, importSPKI, jwtVerify, SignJWT } from 'jose';
import { ApiError } from '../api/errors.js';
import { getEnv } from '../config/env.js';
import { userRepo } from '../repositories/user.repo.js';
import type { AuthUser } from '../api/types.js';

function toAuthUser(user: { userId: string; username: string; email: string | null; role: string; isActive: boolean }): AuthUser {
  return {
    userId: user.userId,
    username: user.username,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  };
}

let cachedPrivateKey: KeyLike | null = null;
let cachedPublicKey: KeyLike | null = null;

async function getPrivateKey() {
  if (cachedPrivateKey) return cachedPrivateKey;
  const env = getEnv();
  const pem = await readFile(env.JWT_PRIVATE_KEY_PATH, 'utf8');
  cachedPrivateKey = await importPKCS8(pem, 'RS256');
  return cachedPrivateKey;
}

async function getPublicKey() {
  if (cachedPublicKey) return cachedPublicKey;
  const env = getEnv();
  const pem = await readFile(env.JWT_PUBLIC_KEY_PATH, 'utf8');
  cachedPublicKey = await importSPKI(pem, 'RS256');
  return cachedPublicKey;
}

function parseDurationToMs(value: string): number {
  const match = /^([0-9]+)([smhd])$/.exec(value);
  if (!match) {
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric * 1000;
    throw new Error(`Invalid duration: ${value}`);
  }
  const amount = Number(match[1]);
  const unit = match[2];
  switch (unit) {
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    default:
      return amount * 1000;
  }
}

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export const authService = {
  async login(email: string, password: string, meta?: { ipAddress?: string; userAgent?: string }) {
    const user = await userRepo.findByEmail(email);
    if (!user || !user.passwordHash) throw new ApiError('UNAUTHORIZED', 'Invalid credentials');
    if (!user.isActive) throw new ApiError('FORBIDDEN', 'User inactive');
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new ApiError('UNAUTHORIZED', 'Invalid credentials');

    const accessToken = await this.issueAccessToken(user);
    const refreshToken = await this.issueRefreshToken(user.userId, meta);

    return {
      user: toAuthUser(user),
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  },

  async refreshToken(token: string) {
    const tokenHash = hashToken(token);
    const record = await userRepo.findRefreshToken(tokenHash);
    if (!record) throw new ApiError('UNAUTHORIZED', 'Refresh token invalid');
    if (record.expiresAt.getTime() < Date.now()) throw new ApiError('UNAUTHORIZED', 'Refresh token expired');

    const user = await userRepo.findById(record.userId);
    if (!user || !user.isActive) throw new ApiError('UNAUTHORIZED', 'User inactive');

    const accessToken = await this.issueAccessToken(user);
    return { access_token: accessToken };
  },

  async logout(tokenId: string) {
    const revoked = await userRepo.revokeRefreshToken(tokenId);
    if (!revoked) throw new ApiError('NOT_FOUND', 'Refresh token not found');
    return { revoked: true };
  },

  async revokeRefreshToken(rawToken: string) {
    const tokenHash = hashToken(rawToken);
    const record = await userRepo.findRefreshToken(tokenHash);
    if (!record) throw new ApiError('NOT_FOUND', 'Refresh token not found');
    await userRepo.revokeRefreshToken(record.tokenId);
    return { revoked: true };
  },

  async changePassword(userId: string, oldPw: string, newPw: string) {
    const user = await userRepo.findById(userId);
    if (!user || !user.passwordHash) throw new ApiError('NOT_FOUND', 'User not found');
    const ok = await bcrypt.compare(oldPw, user.passwordHash);
    if (!ok) throw new ApiError('UNAUTHORIZED', 'Invalid credentials');

    const hash = await bcrypt.hash(newPw, 10);
    await userRepo.update(userId, { passwordHash: hash, mustChangePassword: false });
    await userRepo.revokeAllUserTokens(userId);

    return { changed: true };
  },

  async generateApiKey(userId: string, name?: string) {
    const user = await userRepo.findById(userId);
    if (!user) throw new ApiError('NOT_FOUND', 'User not found');

    const prefix = randomBytes(4).toString('hex');
    const secret = randomBytes(24).toString('hex');
    const rawKey = `ak_${prefix}.${secret}`;
    const hash = await bcrypt.hash(rawKey, 10);

    await userRepo.createApiKey({
      userId,
      keyHash: hash,
      keyPrefix: prefix,
      name: name ?? null,
      isActive: true,
    });

    return { api_key: rawKey, key_prefix: prefix };
  },

  async validateApiKey(keyPrefix: string, rawKey: string) {
    const apiKey = await userRepo.findApiKeyByPrefix(keyPrefix);
    if (!apiKey || !apiKey.isActive) throw new ApiError('UNAUTHORIZED', 'Invalid API key');
    const ok = await bcrypt.compare(rawKey, apiKey.keyHash);
    if (!ok) throw new ApiError('UNAUTHORIZED', 'Invalid API key');

    const user = await userRepo.findById(apiKey.userId);
    if (!user || !user.isActive) throw new ApiError('UNAUTHORIZED', 'User inactive');

    await userRepo.updateLastUsed(apiKey.keyId);
    return toAuthUser(user);
  },

  async validateJwt(token: string) {
    const env = getEnv();
    const publicKey = await getPublicKey();
    const { payload } = await jwtVerify(token, publicKey, {
      issuer: env.JWT_ISSUER,
    });

    const userId = payload.sub;
    if (!userId || typeof userId !== 'string') throw new ApiError('UNAUTHORIZED', 'Invalid token');
    const user = await userRepo.findById(userId);
    if (!user || !user.isActive) throw new ApiError('UNAUTHORIZED', 'User inactive');
    return toAuthUser(user);
  },

  async issueAccessToken(user: { userId: string; username: string; role: string }) {
    const env = getEnv();
    const privateKey = await getPrivateKey();
    return new SignJWT({ role: user.role, username: user.username })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setSubject(user.userId)
      .setIssuer(env.JWT_ISSUER)
      .setIssuedAt()
      .setExpirationTime(env.JWT_ACCESS_TOKEN_EXPIRES_IN)
      .sign(privateKey);
  },

  async issueRefreshToken(userId: string, meta?: { ipAddress?: string; userAgent?: string }) {
    const env = getEnv();
    const raw = randomBytes(48).toString('hex');
    const tokenHash = hashToken(raw);
    const expiresAt = new Date(Date.now() + parseDurationToMs(env.JWT_REFRESH_TOKEN_EXPIRES_IN));

    await userRepo.createRefreshToken({
      userId,
      tokenHash,
      expiresAt,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
    });

    return raw;
  },
};
