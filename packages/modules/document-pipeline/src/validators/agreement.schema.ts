import { z } from 'zod';
import { dateSchema } from '@accounting/sdk';

export const documentSourceEnum = z.enum(['google_drive', 'box']);

export const createAgreementSchema = z.object({
  title: z.string().min(1).max(300),
  customer_name: z.string().min(1).max(200),
  version: z.string().min(1).max(20),
  effective_date: dateSchema,
  expiry_date: dateSchema.nullable().optional(),
  auto_renew: z.boolean().optional().default(false),
  document_url: z.string().url().max(1000),
  document_source: documentSourceEnum,
  notes: z.string().max(5000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateAgreementSchema = createAgreementSchema.partial();

export const signAgreementSchema = z.object({
  signed_by: z.string().min(1).max(200),
});

export type CreateAgreementInput = z.infer<typeof createAgreementSchema>;
export type UpdateAgreementInput = z.infer<typeof updateAgreementSchema>;
export type SignAgreementInput = z.infer<typeof signAgreementSchema>;
