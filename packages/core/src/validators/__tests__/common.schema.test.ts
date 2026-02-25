import { describe, it, expect } from 'vitest';
import { dateSchema, amountSchema, fiscalPeriodSchema, paginationSchema, uuidSchema } from '../common.schema.js';

describe('dateSchema', () => {
  it('should accept valid date', () => {
    expect(dateSchema.safeParse('2025-01-15').success).toBe(true);
  });

  it('should accept leap year date', () => {
    expect(dateSchema.safeParse('2024-02-29').success).toBe(true);
  });

  it('should reject invalid date value (Feb 30)', () => {
    expect(dateSchema.safeParse('2025-02-30').success).toBe(false);
  });

  it('should reject non-leap year Feb 29', () => {
    expect(dateSchema.safeParse('2025-02-29').success).toBe(false);
  });

  it('should reject wrong format (slash)', () => {
    expect(dateSchema.safeParse('2025/01/15').success).toBe(false);
  });

  it('should reject wrong format (no dash)', () => {
    expect(dateSchema.safeParse('20250115').success).toBe(false);
  });

  it('should reject empty string', () => {
    expect(dateSchema.safeParse('').success).toBe(false);
  });

  it('should reject month 13', () => {
    expect(dateSchema.safeParse('2025-13-01').success).toBe(false);
  });

  it('should reject month 00', () => {
    expect(dateSchema.safeParse('2025-00-15').success).toBe(false);
  });
});

describe('amountSchema', () => {
  it('should accept positive integer', () => {
    expect(amountSchema.safeParse('1000').success).toBe(true);
  });

  it('should accept positive decimal', () => {
    expect(amountSchema.safeParse('1000.50').success).toBe(true);
  });

  it('should accept negative amount', () => {
    expect(amountSchema.safeParse('-500.00').success).toBe(true);
  });

  it('should accept zero', () => {
    expect(amountSchema.safeParse('0').success).toBe(true);
  });

  it('should reject more than 2 decimals', () => {
    expect(amountSchema.safeParse('100.123').success).toBe(false);
  });

  it('should reject letters', () => {
    expect(amountSchema.safeParse('abc').success).toBe(false);
  });

  it('should reject empty string', () => {
    expect(amountSchema.safeParse('').success).toBe(false);
  });

  it('should accept max 16-digit integer part', () => {
    expect(amountSchema.safeParse('1234567890123456.99').success).toBe(true);
  });

  it('should reject integer part exceeding 16 digits', () => {
    expect(amountSchema.safeParse('12345678901234567.00').success).toBe(false);
  });
});

describe('fiscalPeriodSchema', () => {
  it('should accept valid fiscal period', () => {
    expect(fiscalPeriodSchema.safeParse('2025-01').success).toBe(true);
  });

  it('should accept December', () => {
    expect(fiscalPeriodSchema.safeParse('2025-12').success).toBe(true);
  });

  it('should reject month 00', () => {
    expect(fiscalPeriodSchema.safeParse('2025-00').success).toBe(false);
  });

  it('should reject month 13', () => {
    expect(fiscalPeriodSchema.safeParse('2025-13').success).toBe(false);
  });

  it('should reject full date format', () => {
    expect(fiscalPeriodSchema.safeParse('2025-01-15').success).toBe(false);
  });

  it('should reject empty string', () => {
    expect(fiscalPeriodSchema.safeParse('').success).toBe(false);
  });
});

describe('paginationSchema', () => {
  it('should use defaults when empty', () => {
    const result = paginationSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.per_page).toBe(50);
      expect(result.data.sort).toBe('created_at');
      expect(result.data.order).toBe('desc');
    }
  });

  it('should accept valid custom values', () => {
    const result = paginationSchema.safeParse({
      page: 2,
      per_page: 100,
      sort: 'journal_date',
      order: 'asc',
    });
    expect(result.success).toBe(true);
  });

  it('should coerce string numbers', () => {
    const result = paginationSchema.safeParse({ page: '3', per_page: '25' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(3);
      expect(result.data.per_page).toBe(25);
    }
  });

  it('should reject page < 1', () => {
    expect(paginationSchema.safeParse({ page: 0 }).success).toBe(false);
  });

  it('should reject per_page > 200', () => {
    expect(paginationSchema.safeParse({ per_page: 201 }).success).toBe(false);
  });

  it('should reject invalid order', () => {
    expect(paginationSchema.safeParse({ order: 'random' }).success).toBe(false);
  });
});

describe('uuidSchema', () => {
  it('should accept valid UUID', () => {
    expect(uuidSchema.safeParse('550e8400-e29b-41d4-a716-446655440000').success).toBe(true);
  });

  it('should reject invalid UUID', () => {
    expect(uuidSchema.safeParse('not-a-uuid').success).toBe(false);
  });

  it('should reject empty string', () => {
    expect(uuidSchema.safeParse('').success).toBe(false);
  });
});
