import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { getValidatedBody, ok } from '../helpers.js';
import { tagRepo } from '../../repositories/tag.repo.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const tagSchema = z.object({
  category: z.string().min(1).max(100),
  value: z.string().min(1).max(200),
  metadata: z.record(z.unknown()).optional(),
});

const updateTagSchema = tagSchema.partial().refine((data) => Object.keys(data).length > 0, {
  message: 'At least one field must be provided',
});

export const tagRoutes = new Hono<AppEnv>();

tagRoutes.post('/tags', requireRole('admin', 'editor'), validate(tagSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof tagSchema>>(c);
  const result = await tagRepo.create({
    category: body.category,
    value: body.value,
    metadata: body.metadata ?? {},
  });
  return ok(c, result, 201);
});

tagRoutes.get('/tags', async (c) => {
  const result = await tagRepo.findAll();
  return ok(c, result, 200);
});

tagRoutes.put('/tags/:id', requireRole('admin', 'editor'), validate(updateTagSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateTagSchema>>(c);
  const updated = await tagRepo.update(c.req.param('id'), {
    category: body.category,
    value: body.value,
    metadata: body.metadata,
  });
  if (!updated) throw new ApiError('NOT_FOUND', 'Tag not found');
  return ok(c, updated, 200);
});

tagRoutes.delete('/tags/:id', requireRole('admin'), async (c) => {
  await tagRepo.delete(c.req.param('id'));
  return ok(c, { deleted: true }, 200);
});
