import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { getValidatedBody, ok } from '../helpers.js';
import { aiService } from '../../services/ai.service.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const suggestSchema = z.object({ document_id: z.string().uuid() });
const suggestFromDescriptionSchema = z.object({ description: z.string().min(1).max(2000) });

export const aiRoutes = new Hono<AppEnv>();

aiRoutes.post('/ai/suggest-journal', requireRole('admin', 'editor', 'ai_agent'), validate(suggestSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof suggestSchema>>(c);
  const result = await aiService.suggestJournal(body.document_id);
  return ok(c, result, 200);
});

aiRoutes.post('/ai/suggest-journal-from-description', requireRole('admin', 'editor', 'ai_agent'), validate(suggestFromDescriptionSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof suggestFromDescriptionSchema>>(c);
  const result = await aiService.suggestJournalFromDescription(body.description);
  return ok(c, result, 200);
});

aiRoutes.get('/ai/account-dictionary', requireRole('admin', 'editor', 'viewer', 'ai_agent'), async (c) => {
  const result = await aiService.getAccountDictionary();
  return ok(c, result, 200);
});

aiRoutes.get('/ai/flat-transactions', requireRole('admin', 'editor', 'ai_agent'), async (c) => {
  const parsed = z
    .object({
      date_from: z.string().optional(),
      date_to: z.string().optional(),
      account_code: z.string().optional(),
      limit: z.coerce.number().int().min(1).max(1000).optional(),
    })
    .safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await aiService.getFlatTransactions(parsed.data);
  return ok(c, result, 200);
});

aiRoutes.get('/ai/llm-view', requireRole('admin', 'editor', 'ai_agent'), async (c) => {
  const parsed = z
    .object({
      date_from: z.string().optional(),
      date_to: z.string().optional(),
      limit: z.coerce.number().int().min(1).max(1000).optional(),
    })
    .safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await aiService.getLlmView(parsed.data);
  return ok(c, result, 200);
});

aiRoutes.get('/ai/annotations', requireRole('admin', 'editor', 'ai_agent'), async (c) => {
  const parsed = z
    .object({
      target_table: z.string().optional(),
      target_id: z.string().uuid().optional(),
      model_name: z.string().optional(),
      task_type: z.string().optional(),
      date_from: z.string().optional(),
      date_to: z.string().optional(),
    })
    .safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await aiService.listAnnotations(parsed.data);
  return ok(c, result, 200);
});
