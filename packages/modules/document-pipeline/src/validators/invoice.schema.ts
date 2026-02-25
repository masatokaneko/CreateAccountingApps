import { z } from 'zod';
import { amountSchema, dateSchema } from '@accounting/sdk';

export const createInvoiceSchema = z.object({
  order_id: z.string().uuid(),
  title: z.string().min(1).max(300),
  freee_url: z.string().url().max(1000),
  freee_invoice_id: z.string().max(100).nullable().optional(),
  amount: amountSchema.nullable().optional(),
  invoice_date: dateSchema.nullable().optional(),
  due_date: dateSchema.nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateInvoiceSchema = createInvoiceSchema.omit({ order_id: true }).partial();

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;
