import { describe, it, expect } from 'vitest';
import {
  trialBalanceQuerySchema,
  profitLossQuerySchema,
  balanceSheetQuerySchema,
  generalLedgerQuerySchema,
} from '../report.schema.js';

describe('trialBalanceQuerySchema', () => {
  it('should accept query with date_to only', () => {
    const result = trialBalanceQuerySchema.safeParse({ date_to: '2025-03-31' });
    expect(result.success).toBe(true);
  });

  it('should accept query with fiscal_period only', () => {
    const result = trialBalanceQuerySchema.safeParse({ fiscal_period: '2025-03' });
    expect(result.success).toBe(true);
  });

  it('should reject when both date_to and fiscal_period are provided', () => {
    const result = trialBalanceQuerySchema.safeParse({
      date_to: '2025-03-31',
      fiscal_period: '2025-03',
    });
    expect(result.success).toBe(false);
  });

  it('should reject when neither date_to nor fiscal_period is provided', () => {
    const result = trialBalanceQuerySchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('should accept optional account_type filter', () => {
    const result = trialBalanceQuerySchema.safeParse({
      date_to: '2025-03-31',
      account_type: 'asset',
    });
    expect(result.success).toBe(true);
  });

  it('should accept include_zero as boolean coerce', () => {
    const result = trialBalanceQuerySchema.safeParse({
      fiscal_period: '2025-03',
      include_zero: 'true',
    });
    expect(result.success).toBe(true);
  });

  it('should reject future date_to', () => {
    const result = trialBalanceQuerySchema.safeParse({ date_to: '2099-12-31' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid date format', () => {
    const result = trialBalanceQuerySchema.safeParse({ date_to: '2025/03/31' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid fiscal_period format', () => {
    const result = trialBalanceQuerySchema.safeParse({ fiscal_period: '2025-13' });
    expect(result.success).toBe(false);
  });
});

describe('profitLossQuerySchema', () => {
  it('should accept query with fiscal_period', () => {
    const result = profitLossQuerySchema.safeParse({ fiscal_period: '2025-06' });
    expect(result.success).toBe(true);
  });

  it('should accept query with date range', () => {
    const result = profitLossQuerySchema.safeParse({
      date_from: '2025-01-01',
      date_to: '2025-03-31',
    });
    expect(result.success).toBe(true);
  });

  it('should accept empty query', () => {
    const result = profitLossQuerySchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('should reject when date_from > date_to', () => {
    const result = profitLossQuerySchema.safeParse({
      date_from: '2025-12-31',
      date_to: '2025-01-01',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message);
      expect(messages).toContain('date_from must be before or equal to date_to');
    }
  });

  it('should accept when date_from == date_to', () => {
    const result = profitLossQuerySchema.safeParse({
      date_from: '2025-06-01',
      date_to: '2025-06-01',
    });
    expect(result.success).toBe(true);
  });
});

describe('balanceSheetQuerySchema', () => {
  it('should accept valid date', () => {
    const result = balanceSheetQuerySchema.safeParse({ date: '2025-03-31' });
    expect(result.success).toBe(true);
  });

  it('should reject missing date', () => {
    const result = balanceSheetQuerySchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('should reject invalid date format', () => {
    const result = balanceSheetQuerySchema.safeParse({ date: '20250331' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid date value', () => {
    const result = balanceSheetQuerySchema.safeParse({ date: '2025-02-30' });
    expect(result.success).toBe(false);
  });
});

describe('generalLedgerQuerySchema', () => {
  const validInput = {
    account_code: '1110',
    date_from: '2025-01-01',
    date_to: '2025-03-31',
  };

  it('should accept valid input', () => {
    const result = generalLedgerQuerySchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it('should reject when date_from > date_to', () => {
    const result = generalLedgerQuerySchema.safeParse({
      ...validInput,
      date_from: '2025-12-31',
      date_to: '2025-01-01',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message);
      expect(messages).toContain('date_from must be before or equal to date_to');
    }
  });

  it('should reject empty account_code', () => {
    const result = generalLedgerQuerySchema.safeParse({ ...validInput, account_code: '' });
    expect(result.success).toBe(false);
  });

  it('should reject account_code exceeding 20 chars', () => {
    const result = generalLedgerQuerySchema.safeParse({ ...validInput, account_code: 'A'.repeat(21) });
    expect(result.success).toBe(false);
  });

  it('should reject missing required fields', () => {
    expect(generalLedgerQuerySchema.safeParse({}).success).toBe(false);
    expect(generalLedgerQuerySchema.safeParse({ account_code: '1110' }).success).toBe(false);
  });
});
