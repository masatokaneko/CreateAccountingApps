import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { ok, getValidatedBody } from '../helpers.js';
import { requireRole } from '../middleware/rbac.js';
import { documentService, type UploadFile } from '../../services/document.service.js';
import { ApiError } from '../errors.js';
import type { AppEnv } from '../types.js';

const listSchema = z.object({
  status: z.string().optional(),
  file_type: z.string().optional(),
  source: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  search: z.string().optional(),
});

const metadataSchema = z.record(z.string(), z.unknown()).optional();

const uploadFileSchema = z.object({
  name: z.string().min(1, 'File name is required'),
  size: z.number().int().positive('File size must be positive'),
  type: z.string().min(1, 'File type is required'),
});

export const documentRoutes = new Hono<AppEnv>();

documentRoutes.post('/documents', requireRole('admin', 'editor'), async (c) => {
  const body = await c.req.parseBody();
  const file = body.file;
  if (!file || typeof file !== 'object' || typeof (file as any).arrayBuffer !== 'function') {
    throw new ApiError('VALIDATION_ERROR', 'file is required');
  }
  const fileValidation = uploadFileSchema.safeParse({ name: (file as any).name, size: (file as any).size, type: (file as any).type });
  if (!fileValidation.success) throw new ApiError('VALIDATION_ERROR', 'Invalid file', fileValidation.error.flatten());
  const metadataRaw = body.metadata;
  let metadata: Record<string, unknown> | undefined;
  if (typeof metadataRaw === 'string') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(metadataRaw);
    } catch {
      throw new ApiError('VALIDATION_ERROR', 'metadata must be valid JSON');
    }
    const validated = metadataSchema.safeParse(parsed);
    if (!validated.success) throw new ApiError('VALIDATION_ERROR', 'Invalid metadata', validated.error.flatten());
    metadata = validated.data;
  }

  const doc = await documentService.upload(file as unknown as UploadFile, metadata);
  c.set('audit', {
    action: 'create',
    targetTable: 'documents',
    targetId: doc.documentId,
    newValues: doc,
  });
  return ok(c, doc, 201);
});

documentRoutes.get('/documents', async (c) => {
  const parsed = listSchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid query', parsed.error.flatten());
  const result = await documentService.listDocuments(parsed.data);
  return ok(c, result, 200);
});

documentRoutes.get('/documents/:id', async (c) => {
  const result = await documentService.getDocument(c.req.param('id'));
  return ok(c, result, 200);
});

const updateDocumentSchema = z.object({
  status: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

documentRoutes.patch('/documents/:id', requireRole('admin', 'editor'), validate(updateDocumentSchema), async (c) => {
  const body = getValidatedBody<z.infer<typeof updateDocumentSchema>>(c);
  const result = await documentService.updateDocument(c.req.param('id'), body);
  c.set('audit', {
    action: 'update',
    targetTable: 'documents',
    targetId: result.documentId,
    newValues: result,
  });
  return ok(c, result, 200);
});

documentRoutes.delete('/documents/:id', requireRole('admin'), async (c) => {
  const result = await documentService.deleteDocument(c.req.param('id'));
  c.set('audit', {
    action: 'delete',
    targetTable: 'documents',
    targetId: result.documentId,
    newValues: result,
  });
  return ok(c, result, 200);
});
