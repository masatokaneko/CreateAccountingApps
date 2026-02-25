import { z } from 'zod';
import { dateSchema } from './common.schema.js';

export const cashFlowQuerySchema = z
  .object({
    date_from: dateSchema,
    date_to: dateSchema,
    granularity: z.enum(['daily', 'monthly']).default('monthly'),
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

export type CashFlowQueryInput = z.infer<typeof cashFlowQuerySchema>;
