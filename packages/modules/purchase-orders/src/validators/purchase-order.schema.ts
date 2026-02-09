import { z } from 'zod';
import { amountSchema, dateSchema } from '@accounting/sdk';

const purchaseOrderLineSchema = z.object({
  item_description: z.string().min(1).max(500),
  quantity: amountSchema,
  unit_price: amountSchema,
  amount: amountSchema,
  tax_class_id: z.string().uuid().nullable().optional(),
  account_code: z.string().min(1).max(20).default('7100'),
  sort_order: z.number().int().min(0).max(32767).optional(),
});

export const createPurchaseOrderSchema = z.object({
  po_number: z.string().min(1).max(50),
  supplier_name: z.string().min(1).max(200),
  order_date: dateSchema,
  expected_date: dateSchema.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
  lines: z.array(purchaseOrderLineSchema).min(1),
});

export const updatePurchaseOrderSchema = z.object({
  po_number: z.string().min(1).max(50).optional(),
  supplier_name: z.string().min(1).max(200).optional(),
  order_date: dateSchema.optional(),
  expected_date: dateSchema.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
  lines: z.array(purchaseOrderLineSchema).min(1).optional(),
});

export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>;
export type PurchaseOrderLineInput = z.infer<typeof purchaseOrderLineSchema>;
