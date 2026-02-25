import { z } from 'zod';
import { amountSchema, dateSchema } from '@accounting/sdk';

export const documentSourceEnum = z.enum(['google_drive', 'box']);

export const createOrderFromQuoteSchema = z.object({
  quote_id: z.string().uuid(),
  document_url: z.string().url().max(1000),
  document_source: documentSourceEnum,
  order_date: dateSchema,
  amount: amountSchema.nullable().optional(),
  payment_terms: z.string().max(100).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateOrderSchema = z.object({
  document_url: z.string().url().max(1000).optional(),
  document_source: documentSourceEnum.optional(),
  order_date: dateSchema.optional(),
  amount: amountSchema.nullable().optional(),
  payment_terms: z.string().max(100).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const confirmOrderSchema = z.object({
  agreement_id: z.string().uuid(),
});

export type CreateOrderFromQuoteInput = z.infer<typeof createOrderFromQuoteSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
export type ConfirmOrderInput = z.infer<typeof confirmOrderSchema>;
