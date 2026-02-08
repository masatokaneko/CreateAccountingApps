import { Hono } from 'hono';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import { validate } from '../middleware/validate.js';
import { getValidatedBody, ok } from '../helpers.js';
import { createUserSchema } from '../../validators/auth.schema.js';
import { userRepo } from '../../repositories/user.repo.js';
import { ApiError } from '../errors.js';
import { requireRole } from '../middleware/rbac.js';
import type { AppEnv } from '../types.js';

const roleSchema = z.enum(['admin', 'editor', 'viewer', 'ai_agent']);

const updateUserSchema = z
  .object({
    username: z.string().min(1).max(100).optional(),
    email: z.string().email().optional(),
    password: z.string().min(8).optional(),
    role: roleSchema.optional(),
    must_change_password: z.boolean().optional(),
    is_active: z.boolean().optional(),
    metadata: z.record(z.unknown()).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field must be provided' });

export const userRoutes = new Hono<AppEnv>();

userRoutes.post('/users', requireRole('admin'), validate(createUserSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createUserSchema>>(c);
  const existing = body.email ? await userRepo.findByEmail(body.email) : null;
  if (existing) throw new ApiError('CONFLICT', 'Email already exists');
  const existingUsername = await userRepo.findByUsername(body.username);
  if (existingUsername) throw new ApiError('CONFLICT', 'Username already exists');

  const hash = await bcrypt.hash(body.password, 10);
  const user = await userRepo.create({
    username: body.username,
    email: body.email ?? null,
    passwordHash: hash,
    role: body.role ?? 'editor',
    mustChangePassword: body.must_change_password ?? false,
    isActive: body.is_active ?? true,
    metadata: body.metadata ?? {},
  });

  c.set('audit', {
    action: 'create',
    targetTable: 'users',
    targetId: user.userId,
    newValues: user,
  });

  return ok(c, user, 201);
});

userRoutes.get('/users', requireRole('admin'), async (c) => {
  const users = await userRepo.findAll();
  return ok(c, users, 200);
});

userRoutes.get('/users/:id', requireRole('admin', 'editor', 'viewer'), async (c) => {
  const user = await userRepo.findById(c.req.param('id'));
  if (!user) throw new ApiError('NOT_FOUND', 'User not found');
  return ok(c, user, 200);
});

userRoutes.put('/users/:id', requireRole('admin', 'editor'), validate(updateUserSchema), async (c) => {
  const auth = c.get('user');
  const targetId = c.req.param('id');
  if (!auth) throw new ApiError('UNAUTHORIZED', 'Authentication required');
  if (auth.role !== 'admin' && auth.userId !== targetId) {
    throw new ApiError('FORBIDDEN', 'Cannot update other users');
  }

  const body = getValidatedBody<z.infer<typeof updateUserSchema>>(c);
  const updates: Record<string, unknown> = {};
  if (body.username) updates.username = body.username;
  if (body.email) updates.email = body.email;
  if (body.role && auth.role === 'admin') updates.role = body.role;
  if (typeof body.must_change_password === 'boolean') updates.mustChangePassword = body.must_change_password;
  if (typeof body.is_active === 'boolean' && auth.role === 'admin') updates.isActive = body.is_active;
  if (body.metadata) updates.metadata = body.metadata;
  if (body.password) updates.passwordHash = await bcrypt.hash(body.password, 10);

  if (body.email) {
    const existing = await userRepo.findByEmail(body.email);
    if (existing && existing.userId !== targetId) throw new ApiError('CONFLICT', 'Email already exists');
  }
  if (body.username) {
    const existing = await userRepo.findByUsername(body.username);
    if (existing && existing.userId !== targetId) throw new ApiError('CONFLICT', 'Username already exists');
  }

  const updated = await userRepo.update(targetId, updates);
  if (!updated) throw new ApiError('NOT_FOUND', 'User not found');

  c.set('audit', {
    action: 'update',
    targetTable: 'users',
    targetId: updated.userId,
    newValues: updated,
  });

  return ok(c, updated, 200);
});

userRoutes.delete('/users/:id', requireRole('admin'), async (c) => {
  const updated = await userRepo.deactivate(c.req.param('id'));
  if (!updated) throw new ApiError('NOT_FOUND', 'User not found');
  c.set('audit', {
    action: 'deactivate',
    targetTable: 'users',
    targetId: updated.userId,
    newValues: updated,
  });
  return ok(c, updated, 200);
});
