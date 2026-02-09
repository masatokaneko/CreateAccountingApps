import { z } from 'zod';
import { dateSchema, fiscalPeriodSchema } from './common.schema.js';

export const taxSummaryQuerySchema = z
  .object({
    fiscal_period: fiscalPeriodSchema.optional(),
    date_from: dateSchema.optional(),
    date_to: dateSchema.optional(),
  })
  .superRefine((data, ctx) => {
    const hasPeriod = Boolean(data.fiscal_period);
    const hasDateFrom = Boolean(data.date_from);
    const hasDateTo = Boolean(data.date_to);

    if (!hasPeriod && !hasDateFrom && !hasDateTo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Specify fiscal_period or date_from/date_to',
        path: ['fiscal_period'],
      });
    }

    if (hasPeriod && (hasDateFrom || hasDateTo)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Cannot specify both fiscal_period and date range',
        path: ['fiscal_period'],
      });
    }

    if (data.date_from && data.date_to && data.date_from > data.date_to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'date_from must be before or equal to date_to',
        path: ['date_from'],
      });
    }
  });

export type TaxSummaryQueryInput = z.infer<typeof taxSummaryQuerySchema>;
