import { z } from 'zod';
import { amountSchema, dateSchema } from '@accounting/sdk';

const salesOrderLineSchema = z.object({
  item_description: z.string().min(1).max(1000),
  quantity: amountSchema,
  unit_price: amountSchema,
  amount: amountSchema,
  tax_class_id: z.string().uuid().nullable().optional(),
});

export const createSalesOrderSchema = z.object({
  order_number: z.string().min(1).max(50),
  quote_id: z.string().uuid().nullable().optional(),
  customer_name: z.string().min(1).max(200),
  order_date: dateSchema,
  delivery_date: dateSchema.nullable().optional(),
  lines: z.array(salesOrderLineSchema).min(1),
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateSalesOrderSchema = createSalesOrderSchema;

export type CreateSalesOrderInput = z.infer<typeof createSalesOrderSchema>;
export type UpdateSalesOrderInput = z.infer<typeof updateSalesOrderSchema>;
export type SalesOrderLineInput = z.infer<typeof salesOrderLineSchema>;
