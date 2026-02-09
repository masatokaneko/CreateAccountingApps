import { describe, it, expect } from 'vitest';
import { importOptionsSchema, exportOptionsSchema } from '../journal-import.schema.js';

describe('importOptionsSchema', () => {
  it('should accept empty object with defaults', () => {
    const result = importOptionsSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.skip_header).toBe(true);
      expect(result.data.date_format).toBe('YYYY-MM-DD');
    }
  });

  it('should accept skip_header as boolean false', () => {
    const result = importOptionsSchema.safeParse({ skip_header: false });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.skip_header).toBe(false);
    }
  });

  it('should accept YYYY/MM/DD date format', () => {
    const result = importOptionsSchema.safeParse({ date_format: 'YYYY/MM/DD' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.date_format).toBe('YYYY/MM/DD');
    }
  });

  it('should accept YYYY-MM-DD date format', () => {
    const result = importOptionsSchema.safeParse({ date_format: 'YYYY-MM-DD' });
    expect(result.success).toBe(true);
  });

  it('should reject invalid date format', () => {
    const result = importOptionsSchema.safeParse({ date_format: 'DD/MM/YYYY' });
    expect(result.success).toBe(false);
  });
});

describe('exportOptionsSchema', () => {
  it('should accept empty object', () => {
    const result = exportOptionsSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('should accept fiscal_period filter', () => {
    const result = exportOptionsSchema.safeParse({ fiscal_period: '2025-03' });
    expect(result.success).toBe(true);
  });

  it('should accept date range filters', () => {
    const result = exportOptionsSchema.safeParse({
      date_from: '2025-01-01',
      date_to: '2025-03-31',
    });
    expect(result.success).toBe(true);
  });

  it('should accept status filter', () => {
    const result = exportOptionsSchema.safeParse({ status: 'confirmed' });
    expect(result.success).toBe(true);
  });

  it('should accept all filters combined', () => {
    const result = exportOptionsSchema.safeParse({
      fiscal_period: '2025-03',
      date_from: '2025-03-01',
      date_to: '2025-03-31',
      status: 'confirmed',
    });
    expect(result.success).toBe(true);
  });
});
