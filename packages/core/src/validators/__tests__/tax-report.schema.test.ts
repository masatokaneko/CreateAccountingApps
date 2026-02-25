import { describe, it, expect } from 'vitest';
import { taxSummaryQuerySchema } from '../tax-report.schema.js';

describe('taxSummaryQuerySchema', () => {
  it('should accept fiscal_period', () => {
    const result = taxSummaryQuerySchema.safeParse({ fiscal_period: '2025-03' });
    expect(result.success).toBe(true);
  });

  it('should accept date_from and date_to', () => {
    const result = taxSummaryQuerySchema.safeParse({
      date_from: '2025-01-01',
      date_to: '2025-03-31',
    });
    expect(result.success).toBe(true);
  });

  it('should accept date_from only', () => {
    const result = taxSummaryQuerySchema.safeParse({
      date_from: '2025-01-01',
    });
    expect(result.success).toBe(true);
  });

  it('should accept date_to only', () => {
    const result = taxSummaryQuerySchema.safeParse({
      date_to: '2025-03-31',
    });
    expect(result.success).toBe(true);
  });

  it('should reject empty query', () => {
    const result = taxSummaryQuerySchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('should reject fiscal_period with date range', () => {
    const result = taxSummaryQuerySchema.safeParse({
      fiscal_period: '2025-03',
      date_from: '2025-01-01',
    });
    expect(result.success).toBe(false);
  });

  it('should reject when date_from > date_to', () => {
    const result = taxSummaryQuerySchema.safeParse({
      date_from: '2025-12-31',
      date_to: '2025-01-01',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message);
      expect(messages).toContain('date_from must be before or equal to date_to');
    }
  });

  it('should reject invalid fiscal_period', () => {
    const result = taxSummaryQuerySchema.safeParse({ fiscal_period: '2025-13' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid date format', () => {
    const result = taxSummaryQuerySchema.safeParse({ date_from: '20250101' });
    expect(result.success).toBe(false);
  });
});
