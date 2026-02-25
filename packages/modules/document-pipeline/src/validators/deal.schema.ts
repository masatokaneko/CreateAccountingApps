import { z } from 'zod';
import { amountSchema, dateSchema } from '@accounting/sdk';

export const createDealSchema = z.object({
  title: z.string().min(1).max(200),
  customer_name: z.string().min(1).max(200),
  customer_contact: z.string().max(200).nullable().optional(),
  customer_email: z.string().email().max(200).nullable().optional(),
  expected_amount: amountSchema.nullable().optional(),
  expected_close_date: dateSchema.nullable().optional(),
  assigned_to: z.string().max(200).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateDealSchema = createDealSchema.partial();

export type CreateDealInput = z.infer<typeof createDealSchema>;
export type UpdateDealInput = z.infer<typeof updateDealSchema>;
