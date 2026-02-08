import { z } from 'zod';
import { uuidSchema } from './common.schema.js';

const accountTypeSchema = z.enum(['asset', 'liability', 'equity', 'revenue', 'expense']);

const accountCodeSchema = z
  .string()
  .min(1)
  .max(20)
  .regex(/^[A-Za-z0-9]+$/, { message: 'account_code must be alphanumeric' });

const accountNameSchema = z.string().min(1).max(200);

export const createAccountSchema = z.object({
  account_code: accountCodeSchema,
  account_name: accountNameSchema,
  account_type: accountTypeSchema,
  parent_account_id: uuidSchema.nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateAccountSchema = z
  .object({
    account_code: accountCodeSchema.optional(),
    account_name: accountNameSchema.optional(),
    account_type: accountTypeSchema.optional(),
    parent_account_id: uuidSchema.nullable().optional(),
    metadata: z.record(z.unknown()).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
