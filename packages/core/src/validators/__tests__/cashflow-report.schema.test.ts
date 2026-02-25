import { describe, it, expect } from 'vitest';
import { cashFlowQuerySchema } from '../cashflow-report.schema.js';

describe('cashFlowQuerySchema', () => {
  const validInput = {
    date_from: '2025-01-01',
    date_to: '2025-03-31',
  };

  it('should accept valid date range', () => {
    const result = cashFlowQuerySchema.safeParse(validInput);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.granularity).toBe('monthly');
    }
  });

  it('should accept daily granularity', () => {
    const result = cashFlowQuerySchema.safeParse({ ...validInput, granularity: 'daily' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.granularity).toBe('daily');
    }
  });

  it('should accept monthly granularity', () => {
    const result = cashFlowQuerySchema.safeParse({ ...validInput, granularity: 'monthly' });
    expect(result.success).toBe(true);
  });

  it('should default granularity to monthly', () => {
    const result = cashFlowQuerySchema.safeParse(validInput);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.granularity).toBe('monthly');
    }
  });

  it('should reject when date_from > date_to', () => {
    const result = cashFlowQuerySchema.safeParse({
      date_from: '2025-12-31',
      date_to: '2025-01-01',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message);
      expect(messages).toContain('date_from must be before or equal to date_to');
    }
  });

  it('should accept when date_from equals date_to', () => {
    const result = cashFlowQuerySchema.safeParse({
      date_from: '2025-06-15',
      date_to: '2025-06-15',
    });
    expect(result.success).toBe(true);
  });

  it('should reject missing date_from', () => {
    const result = cashFlowQuerySchema.safeParse({ date_to: '2025-03-31' });
    expect(result.success).toBe(false);
  });

  it('should reject missing date_to', () => {
    const result = cashFlowQuerySchema.safeParse({ date_from: '2025-01-01' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid date format', () => {
    const result = cashFlowQuerySchema.safeParse({
      date_from: '20250101',
      date_to: '2025-03-31',
    });
    expect(result.success).toBe(false);
  });

  it('should reject invalid granularity', () => {
    const result = cashFlowQuerySchema.safeParse({
      ...validInput,
      granularity: 'weekly',
    });
    expect(result.success).toBe(false);
  });

  it('should reject invalid date value', () => {
    const result = cashFlowQuerySchema.safeParse({
      date_from: '2025-02-30',
      date_to: '2025-03-31',
    });
    expect(result.success).toBe(false);
  });
});
