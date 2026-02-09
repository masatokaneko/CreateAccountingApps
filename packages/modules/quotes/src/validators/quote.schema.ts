import { z } from 'zod';
import { amountSchema, dateSchema } from '@accounting/sdk';

const quoteLineSchema = z.object({
  item_description: z.string().min(1).max(1000),
  quantity: amountSchema,
  unit_price: amountSchema,
  amount: amountSchema,
  tax_class_id: z.string().uuid().nullable().optional(),
});

export const createQuoteSchema = z.object({
  quote_number: z.string().min(1).max(50),
  customer_name: z.string().min(1).max(200),
  quote_date: dateSchema,
  valid_until: dateSchema.nullable().optional(),
  lines: z.array(quoteLineSchema).min(1),
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateQuoteSchema = createQuoteSchema;

export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;
export type UpdateQuoteInput = z.infer<typeof updateQuoteSchema>;
export type QuoteLineInput = z.infer<typeof quoteLineSchema>;
