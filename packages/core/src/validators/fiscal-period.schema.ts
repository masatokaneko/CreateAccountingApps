import { z } from 'zod';
import { fiscalPeriodSchema } from './common.schema.js';

export const periodParamSchema = z.object({
  period: fiscalPeriodSchema,
});

export type PeriodParam = z.infer<typeof periodParamSchema>;
