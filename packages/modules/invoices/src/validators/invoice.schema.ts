import { z } from 'zod';
import { amountSchema, dateSchema } from '@accounting/sdk';

const invoiceLineSchema = z.object({
  item_description: z.string().min(1).max(500),
  quantity: amountSchema,
  unit_price: amountSchema,
  amount: amountSchema,
  tax_class_id: z.string().uuid().nullable().optional(),
  account_code: z.string().min(1).max(20).default('4100'),
  sort_order: z.number().int().min(0).max(32767).optional(),
});

export const createInvoiceSchema = z.object({
  invoice_number: z.string().min(1).max(50),
  sales_order_id: z.string().uuid().nullable().optional(),
  customer_name: z.string().min(1).max(200),
  invoice_date: dateSchema,
  due_date: dateSchema.nullable().optional(),
  lines: z.array(invoiceLineSchema).min(1),
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateInvoiceSchema = z.object({
  invoice_number: z.string().min(1).max(50).optional(),
  sales_order_id: z.string().uuid().nullable().optional(),
  customer_name: z.string().min(1).max(200).optional(),
  invoice_date: dateSchema.optional(),
  due_date: dateSchema.nullable().optional(),
  lines: z.array(invoiceLineSchema).min(1).optional(),
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;
export type InvoiceLineInput = z.infer<typeof invoiceLineSchema>;
