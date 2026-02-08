import { z } from 'zod';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const FISCAL_PERIOD_REGEX = /^\d{4}-\d{2}$/;
const AMOUNT_REGEX = /^-?\d{1,16}(?:\.\d{1,2})?$/;

function isValidDateString(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const parts = value.split('-').map((part) => Number(part));
  const year = parts[0]!;
  const month = parts[1]!;
  const day = parts[2]!;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isValidFiscalPeriod(value: string): boolean {
  if (!FISCAL_PERIOD_REGEX.test(value)) return false;
  const [, month] = value.split('-');
  const monthNum = Number(month);
  return monthNum >= 1 && monthNum <= 12;
}

export function parseAmountToCents(value: string): bigint {
  const negative = value.startsWith('-');
  const normalized = negative ? value.slice(1) : value;
  const [intPart, fracPart = ''] = normalized.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const cents = BigInt(intPart || '0') * 100n + BigInt(paddedFrac || '0');
  return negative ? -cents : cents;
}

export function centsToString(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const intPart = abs / 100n;
  const frac = abs % 100n;
  const str = `${intPart.toString()}.${frac.toString().padStart(2, '0')}`;
  return negative ? `-${str}` : str;
}

export function negateAmount(value: string): string {
  return centsToString(-parseAmountToCents(value));
}

export function isPastOrToday(value: string): boolean {
  if (!isValidDateString(value)) return false;
  const parts = value.split('-').map((part) => Number(part));
  const year = parts[0]!;
  const month = parts[1]!;
  const day = parts[2]!;
  const target = Date.UTC(year, month - 1, day);
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return target <= today;
}

export const uuidSchema = z.string().uuid();

export const dateSchema = z
  .string()
  .regex(DATE_REGEX, { message: 'Invalid date format (YYYY-MM-DD)' })
  .refine((value) => isValidDateString(value), { message: 'Invalid date value' });

export const fiscalPeriodSchema = z
  .string()
  .regex(FISCAL_PERIOD_REGEX, { message: 'Invalid fiscal period format (YYYY-MM)' })
  .refine((value) => isValidFiscalPeriod(value), { message: 'Invalid fiscal period value' });

export const amountSchema = z
  .string()
  .regex(AMOUNT_REGEX, { message: 'Invalid amount format' });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(200).default(50),
  sort: z.string().min(1).default('created_at'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationParams = z.infer<typeof paginationSchema>;
