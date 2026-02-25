import { describe, it, expect } from 'vitest';
import { periodParamSchema } from '../fiscal-period.schema.js';

describe('periodParamSchema', () => {
  it('should accept valid fiscal period', () => {
    const result = periodParamSchema.safeParse({ period: '2025-03' });
    expect(result.success).toBe(true);
  });

  it('should accept January period', () => {
    const result = periodParamSchema.safeParse({ period: '2025-01' });
    expect(result.success).toBe(true);
  });

  it('should accept December period', () => {
    const result = periodParamSchema.safeParse({ period: '2025-12' });
    expect(result.success).toBe(true);
  });

  it('should reject invalid month 13', () => {
    const result = periodParamSchema.safeParse({ period: '2025-13' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid month 00', () => {
    const result = periodParamSchema.safeParse({ period: '2025-00' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid format (full date)', () => {
    const result = periodParamSchema.safeParse({ period: '2025-03-15' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid format (no dash)', () => {
    const result = periodParamSchema.safeParse({ period: '202503' });
    expect(result.success).toBe(false);
  });

  it('should reject empty string', () => {
    const result = periodParamSchema.safeParse({ period: '' });
    expect(result.success).toBe(false);
  });

  it('should reject missing period field', () => {
    const result = periodParamSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});
