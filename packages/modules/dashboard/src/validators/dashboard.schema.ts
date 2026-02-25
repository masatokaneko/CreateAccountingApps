import { z } from 'zod';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const dashboardSummarySchema = z.object({
  date: z
    .string()
    .regex(DATE_REGEX, { message: 'Invalid date format (YYYY-MM-DD)' })
    .default(() => {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }),
});

export const monthlyTrendSchema = z.object({
  months: z.coerce.number().int().min(1).max(24).default(6),
});

export type DashboardSummaryQuery = z.infer<typeof dashboardSummarySchema>;
export type MonthlyTrendQuery = z.infer<typeof monthlyTrendSchema>;
