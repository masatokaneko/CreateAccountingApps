import { z } from 'zod';
import { dateSchema, fiscalPeriodSchema, isPastOrToday } from './common.schema.js';

const accountTypeSchema = z.enum(['asset', 'liability', 'equity', 'revenue', 'expense']);

export const trialBalanceQuerySchema = z
  .object({
    date_to: dateSchema.optional(),
    fiscal_period: fiscalPeriodSchema.optional(),
    account_type: accountTypeSchema.optional(),
    include_zero: z.coerce.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    const hasDateTo = Boolean(data.date_to);
    const hasPeriod = Boolean(data.fiscal_period);

    if (hasDateTo === hasPeriod) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Specify either date_to or fiscal_period (not both)',
        path: ['date_to'],
      });
    }

    if (data.date_to && !isPastOrToday(data.date_to)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'date_to must be today or in the past',
        path: ['date_to'],
      });
    }
  });

export const profitLossQuerySchema = z
  .object({
    fiscal_period: fiscalPeriodSchema.optional(),
    date_from: dateSchema.optional(),
    date_to: dateSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.date_from && data.date_to) {
      if (data.date_from > data.date_to) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'date_from must be before or equal to date_to',
          path: ['date_from'],
        });
      }
    }
  });

export const balanceSheetQuerySchema = z.object({
  date: dateSchema,
});

export const generalLedgerQuerySchema = z
  .object({
    account_code: z.string().min(1).max(20),
    date_from: dateSchema,
    date_to: dateSchema,
  })
  .superRefine((data, ctx) => {
    if (data.date_from > data.date_to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'date_from must be before or equal to date_to',
        path: ['date_from'],
      });
    }
  });

export type TrialBalanceQueryInput = z.infer<typeof trialBalanceQuerySchema>;
export type ProfitLossQueryInput = z.infer<typeof profitLossQuerySchema>;
export type BalanceSheetQueryInput = z.infer<typeof balanceSheetQuerySchema>;
export type GeneralLedgerQueryInput = z.infer<typeof generalLedgerQuerySchema>;
