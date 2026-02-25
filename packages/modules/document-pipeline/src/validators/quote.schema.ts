import { z } from 'zod';
import { amountSchema, dateSchema } from '@accounting/sdk';

export const createQuoteSchema = z.object({
  deal_id: z.string().uuid(),
  title: z.string().min(1).max(300),
  freee_url: z.string().url().max(1000),
  freee_deal_id: z.string().max(100).nullable().optional(),
  amount: amountSchema.nullable().optional(),
  valid_until: dateSchema.nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateQuoteSchema = createQuoteSchema.omit({ deal_id: true }).partial();

export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;
export type UpdateQuoteInput = z.infer<typeof updateQuoteSchema>;
