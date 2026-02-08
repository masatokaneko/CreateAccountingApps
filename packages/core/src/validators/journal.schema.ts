import { z } from 'zod';
import { amountSchema, dateSchema, fiscalPeriodSchema, parseAmountToCents } from './common.schema.js';

const journalLineSchema = z
  .object({
    account_code: z.string().min(1).max(20),
    amount: amountSchema,
    currency: z.string().length(3).optional(),
    tax_code: z.string().min(1).max(20).nullable().optional(),
    description: z.string().max(1000).optional(),
    tags: z.array(z.string()).optional(),
    ai_suggested: z.boolean().optional(),
    ai_confidence: z.number().min(0).max(1).nullable().optional(),
  })
  .superRefine((line, ctx) => {
    let amount: bigint;
    try {
      amount = parseAmountToCents(line.amount);
    } catch {
      return; // amountSchema regex already rejects invalid formats
    }

    if (amount === 0n) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'amount must not be 0',
        path: ['amount'],
      });
    }
  });

const journalBaseSchema = z
  .object({
    journal_date: dateSchema,
    description: z.string().max(1000).optional(),
    source_type: z.string().max(50).optional(),
    source_id: z.string().uuid().nullable().optional(),
    fiscal_period: fiscalPeriodSchema.optional(),
    lines: z.array(journalLineSchema).min(2),
    metadata: z.record(z.unknown()).optional(),
  })
  .superRefine((data, ctx) => {
    let total: bigint;
    try {
      total = data.lines.reduce((acc, line) => {
        return acc + parseAmountToCents(line.amount);
      }, 0n);
    } catch {
      return; // individual line validation already handles invalid formats
    }

    if (total !== 0n) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Sum of line amounts must equal 0',
        path: ['lines'],
      });
    }
  });

export const createJournalSchema = journalBaseSchema;
export const updateJournalSchema = journalBaseSchema;

export type CreateJournalInput = z.infer<typeof createJournalSchema>;
export type UpdateJournalInput = z.infer<typeof updateJournalSchema>;
export type JournalLineInput = z.infer<typeof journalLineSchema>;
