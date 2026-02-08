import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { getValidatedBody, ok } from '../helpers.js';
import { tagRepo } from '../../repositories/tag.repo.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const attachSchema = z.object({
  entity_table: z.string().min(1).max(50),
  entity_id: z.string().uuid(),
  tag_id: z.string().uuid(),
});

const listSchema = z.object({
  entity_table: z.string().min(1).max(50),
  entity_id: z.string().uuid(),
});

export const entityTagRoutes = new Hono<AppEnv>();

entityTagRoutes.post('/entity-tags', requireRole('admin', 'editor'), validate(attachSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof attachSchema>>(c);
  const result = await tagRepo.attach({
    entityTable: body.entity_table,
    entityId: body.entity_id,
    tagId: body.tag_id,
  });
  return ok(c, result, 201);
});

entityTagRoutes.delete('/entity-tags/:id', requireRole('admin', 'editor'), async (c) => {
  await tagRepo.detach(c.req.param('id'));
  return ok(c, { deleted: true }, 200);
});

entityTagRoutes.get('/entity-tags', async (c) => {
  const parsed = listSchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await tagRepo.findByEntity(parsed.data.entity_table, parsed.data.entity_id);
  return ok(c, result, 200);
});
