import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { getValidatedBody, ok } from '../helpers.js';
import { createApiKeySchema } from '../../validators/auth.schema.js';
import { authService } from '../../services/auth.service.js';
import { userRepo } from '../../repositories/user.repo.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

export const apiKeyRoutes = new Hono<AppEnv>();

apiKeyRoutes.post('/auth/api-keys', requireRole('admin', 'editor'), validate(createApiKeySchema), async (c) => {
  const user = c.get('user');
  if (!user) throw new ApiError('UNAUTHORIZED', 'Authentication required');
  const body = getValidatedBody<z.infer<typeof createApiKeySchema>>(c);
  const result = await authService.generateApiKey(user.userId, body.name);
  return ok(c, result, 201);
});

apiKeyRoutes.get('/auth/api-keys', async (c) => {
  const user = c.get('user');
  if (!user) throw new ApiError('UNAUTHORIZED', 'Authentication required');
  const keys = await userRepo.findApiKeysByUser(user.userId);
  return ok(c, keys, 200);
});

apiKeyRoutes.delete('/auth/api-keys/:id', requireRole('admin', 'editor'), async (c) => {
  const user = c.get('user');
  if (!user) throw new ApiError('UNAUTHORIZED', 'Authentication required');
  const key = await userRepo.findApiKeyById(c.req.param('id'));
  if (!key) throw new ApiError('NOT_FOUND', 'API key not found');
  if (key.userId !== user.userId && user.role !== 'admin') {
    throw new ApiError('FORBIDDEN', 'Cannot delete API key');
  }
  const result = await userRepo.deactivateApiKey(key.keyId);
  return ok(c, result, 200);
});
