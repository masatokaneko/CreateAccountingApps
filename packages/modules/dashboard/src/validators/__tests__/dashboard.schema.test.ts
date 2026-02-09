import { describe, it, expect } from 'vitest';
import { dashboardSummarySchema, monthlyTrendSchema } from '../dashboard.schema.js';

describe('dashboardSummarySchema', () => {
  it('should accept empty object with today as default', () => {
    const result = dashboardSummarySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('should accept a valid date', () => {
    const result = dashboardSummarySchema.safeParse({ date: '2025-06-15' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.date).toBe('2025-06-15');
    }
  });

  it('should reject invalid date format', () => {
    const result = dashboardSummarySchema.safeParse({ date: '2025/06/15' });
    expect(result.success).toBe(false);
  });

  it('should reject non-date string', () => {
    const result = dashboardSummarySchema.safeParse({ date: 'not-a-date' });
    expect(result.success).toBe(false);
  });
});

describe('monthlyTrendSchema', () => {
  it('should accept empty object with default 6 months', () => {
    const result = monthlyTrendSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.months).toBe(6);
    }
  });

  it('should accept valid months value', () => {
    const result = monthlyTrendSchema.safeParse({ months: '12' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.months).toBe(12);
    }
  });

  it('should accept months as number', () => {
    const result = monthlyTrendSchema.safeParse({ months: 3 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.months).toBe(3);
    }
  });

  it('should reject months = 0', () => {
    const result = monthlyTrendSchema.safeParse({ months: 0 });
    expect(result.success).toBe(false);
  });

  it('should reject months > 24', () => {
    const result = monthlyTrendSchema.safeParse({ months: 25 });
    expect(result.success).toBe(false);
  });

  it('should accept max months = 24', () => {
    const result = monthlyTrendSchema.safeParse({ months: 24 });
    expect(result.success).toBe(true);
  });

  it('should reject negative months', () => {
    const result = monthlyTrendSchema.safeParse({ months: -1 });
    expect(result.success).toBe(false);
  });

  it('should reject non-integer months', () => {
    const result = monthlyTrendSchema.safeParse({ months: 3.5 });
    expect(result.success).toBe(false);
  });
});
