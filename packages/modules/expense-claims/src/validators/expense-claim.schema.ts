import { z } from 'zod';
import { amountSchema, dateSchema } from '@accounting/sdk';

const expenseClaimLineSchema = z.object({
  expense_date: dateSchema,
  description: z.string().min(1).max(500),
  amount: amountSchema,
  tax_class_id: z.string().uuid().nullable().optional(),
  account_code: z.string().min(1).max(20),
  document_id: z.string().uuid().nullable().optional(),
  sort_order: z.number().int().min(0).max(32767).optional(),
});

export const createExpenseClaimSchema = z.object({
  claim_number: z.string().min(1).max(50),
  claimant_name: z.string().min(1).max(200),
  claim_date: dateSchema,
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
  lines: z.array(expenseClaimLineSchema).min(1),
});

export const updateExpenseClaimSchema = z.object({
  claim_number: z.string().min(1).max(50).optional(),
  claimant_name: z.string().min(1).max(200).optional(),
  claim_date: dateSchema.optional(),
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
  lines: z.array(expenseClaimLineSchema).min(1).optional(),
});

export type CreateExpenseClaimInput = z.infer<typeof createExpenseClaimSchema>;
export type UpdateExpenseClaimInput = z.infer<typeof updateExpenseClaimSchema>;
export type ExpenseClaimLineInput = z.infer<typeof expenseClaimLineSchema>;
