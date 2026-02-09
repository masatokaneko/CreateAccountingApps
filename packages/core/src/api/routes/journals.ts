import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { getRequestId, getValidatedBody, ok } from '../helpers.js';
import { journalService } from '../../services/journal.service.js';
import { createJournalSchema, updateJournalSchema } from '../../validators/journal.schema.js';
import { paginationSchema } from '../../validators/common.schema.js';
import { importOptionsSchema, exportOptionsSchema } from '../../validators/journal-import.schema.js';
import { journalImportService } from '../../services/journal-import.service.js';
import { journalExportService } from '../../services/journal-export.service.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const listSchema = z.object({
  status: z.string().optional(),
  fiscal_period: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  source_type: z.string().optional(),
  account_code: z.string().optional(),
  search: z.string().optional(),
  ai_suggested: z.coerce.boolean().optional(),
  min_confidence: z.coerce.number().optional(),
  max_confidence: z.coerce.number().optional(),
});

const bulkConfirmSchema = z.object({
  journal_ids: z.array(z.string().uuid()).min(1),
});

export const journalRoutes = new Hono<AppEnv>();

journalRoutes.post('/journals', requireRole('admin', 'editor', 'ai_agent'), validate(createJournalSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof createJournalSchema>>(c);
  const user = c.get('user');
  const result = await journalService.createJournal(body, user?.username ?? user?.email ?? undefined);
  c.set('audit', {
    action: 'create',
    targetTable: 'journals',
    targetId: result.journalId,
    newValues: result,
  });
  return ok(c, result, 201);
});

journalRoutes.get('/journals', async (c) => {
  const query = c.req.query();
  const filtersParsed = listSchema.safeParse(query);
  if (!filtersParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid query', filtersParsed.error.flatten());
  }
  const paginationParsed = paginationSchema.safeParse(query);
  if (!paginationParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid pagination', paginationParsed.error.flatten());
  }
  const { data, total } = await journalService.listJournals(filtersParsed.data, paginationParsed.data);
  return ok(c, data, 200, {
    page: paginationParsed.data.page,
    per_page: paginationParsed.data.per_page,
    total,
    request_id: getRequestId(c),
  });
});

journalRoutes.get('/journals/:id', async (c) => {
  const result = await journalService.getJournal(c.req.param('id'));
  return ok(c, result, 200);
});

journalRoutes.put('/journals/:id', requireRole('admin', 'editor'), validate(updateJournalSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateJournalSchema>>(c);
  const result = await journalService.updateJournal(c.req.param('id'), body);
  c.set('audit', {
    action: 'update',
    targetTable: 'journals',
    targetId: result.journalId,
    newValues: result,
  });
  return ok(c, result, 200);
});

journalRoutes.patch('/journals/:id', requireRole('admin', 'editor'), validate(updateJournalSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateJournalSchema>>(c);
  const result = await journalService.updateJournal(c.req.param('id'), body);
  c.set('audit', {
    action: 'update',
    targetTable: 'journals',
    targetId: result.journalId,
    newValues: result,
  });
  return ok(c, result, 200);
});

journalRoutes.post('/journals/:id/confirm', requireRole('admin', 'editor'), async (c) => {
  const result = await journalService.confirmJournal(c.req.param('id'));
  c.set('audit', {
    action: 'confirm',
    targetTable: 'journals',
    targetId: result.journalId,
    newValues: result,
  });
  return ok(c, result, 200);
});

journalRoutes.post('/journals/bulk-confirm', requireRole('admin', 'editor'), validate(bulkConfirmSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof bulkConfirmSchema>>(c);
  const result = await journalService.bulkConfirmJournals(body.journal_ids);
  return ok(c, result, 200);
});

// Import journals from CSV
journalRoutes.post('/journals/import', requireRole('admin', 'editor'), async (c) => {
  const body = await c.req.text();
  const query = c.req.query();
  const optionsParsed = importOptionsSchema.safeParse(query);
  if (!optionsParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid options', optionsParsed.error.flatten());
  }
  const user = c.get('user');
  const result = await journalImportService.importJournals(body, optionsParsed.data, user?.username ?? user?.email ?? undefined);
  return ok(c, result, 200);
});

// Export journals as CSV
journalRoutes.get('/journals/export', async (c) => {
  const query = c.req.query();
  const optionsParsed = exportOptionsSchema.safeParse(query);
  if (!optionsParsed.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid options', optionsParsed.error.flatten());
  }
  const csv = await journalExportService.exportJournals(optionsParsed.data);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="journals-export.csv"`,
    },
  });
});

journalRoutes.post('/journals/:id/reverse', requireRole('admin', 'editor'), async (c) => {
  const result = await journalService.reverseJournal(c.req.param('id'));
  c.set('audit', {
    action: 'reverse',
    targetTable: 'journals',
    targetId: result.journalId,
    newValues: result,
  });
  return ok(c, result, 200);
});

journalRoutes.delete('/journals/:id', requireRole('admin', 'editor'), async (c) => {
  const result = await journalService.deleteJournal(c.req.param('id'));
  c.set('audit', {
    action: 'delete',
    targetTable: 'journals',
    targetId: result.journalId,
    newValues: result,
  });
  return ok(c, result, 200);
});
