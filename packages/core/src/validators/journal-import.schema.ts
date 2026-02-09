import { z } from 'zod';

export const importOptionsSchema = z.object({
  skip_header: z.coerce.boolean().default(true),
  date_format: z.enum(['YYYY-MM-DD', 'YYYY/MM/DD']).default('YYYY-MM-DD'),
});

export const exportOptionsSchema = z.object({
  fiscal_period: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  status: z.string().optional(),
});

export type ImportOptions = z.infer<typeof importOptionsSchema>;
export type ExportOptions = z.infer<typeof exportOptionsSchema>;
