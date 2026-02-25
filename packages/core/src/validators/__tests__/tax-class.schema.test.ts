import { describe, it, expect } from 'vitest';
import { createTaxClassSchema, updateTaxClassSchema } from '../tax-class.schema.js';

describe('createTaxClassSchema', () => {
  const validInput = {
    tax_code: 'tax10',
    tax_name: '消費税10%',
    rate: '0.10',
  };

  it('should accept valid input', () => {
    const result = createTaxClassSchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it('should accept input with all optional fields', () => {
    const result = createTaxClassSchema.safeParse({
      ...validInput,
      tax_type: 'sales',
      calc_method: 'exclusive',
      rounding: 'round_down',
    });
    expect(result.success).toBe(true);
  });

  it('should accept rate = 0', () => {
    const result = createTaxClassSchema.safeParse({ ...validInput, rate: '0' });
    expect(result.success).toBe(true);
  });

  it('should accept rate with 4 decimal places', () => {
    const result = createTaxClassSchema.safeParse({ ...validInput, rate: '0.0800' });
    expect(result.success).toBe(true);
  });

  it('should reject rate >= 1', () => {
    const result = createTaxClassSchema.safeParse({ ...validInput, rate: '1.00' });
    expect(result.success).toBe(false);
  });

  it('should reject negative rate', () => {
    const result = createTaxClassSchema.safeParse({ ...validInput, rate: '-0.10' });
    expect(result.success).toBe(false);
  });

  it('should reject rate with more than 4 decimals', () => {
    const result = createTaxClassSchema.safeParse({ ...validInput, rate: '0.12345' });
    expect(result.success).toBe(false);
  });

  it('should reject empty tax_code', () => {
    const result = createTaxClassSchema.safeParse({ ...validInput, tax_code: '' });
    expect(result.success).toBe(false);
  });

  it('should reject tax_code exceeding 20 chars', () => {
    const result = createTaxClassSchema.safeParse({ ...validInput, tax_code: 'x'.repeat(21) });
    expect(result.success).toBe(false);
  });

  it('should reject empty tax_name', () => {
    const result = createTaxClassSchema.safeParse({ ...validInput, tax_name: '' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid tax_type', () => {
    const result = createTaxClassSchema.safeParse({ ...validInput, tax_type: 'other' });
    expect(result.success).toBe(false);
  });

  it('should accept all valid tax_types', () => {
    for (const tax_type of ['sales', 'purchase', 'both']) {
      const result = createTaxClassSchema.safeParse({ ...validInput, tax_type });
      expect(result.success).toBe(true);
    }
  });

  it('should accept all valid calc_methods', () => {
    for (const calc_method of ['exclusive', 'inclusive']) {
      const result = createTaxClassSchema.safeParse({ ...validInput, calc_method });
      expect(result.success).toBe(true);
    }
  });

  it('should accept all valid rounding modes', () => {
    for (const rounding of ['round_down', 'round_up', 'round_half_up']) {
      const result = createTaxClassSchema.safeParse({ ...validInput, rounding });
      expect(result.success).toBe(true);
    }
  });
});

describe('updateTaxClassSchema', () => {
  it('should accept partial update with tax_name', () => {
    const result = updateTaxClassSchema.safeParse({ tax_name: '軽減税率8%' });
    expect(result.success).toBe(true);
  });

  it('should accept partial update with rate', () => {
    const result = updateTaxClassSchema.safeParse({ rate: '0.08' });
    expect(result.success).toBe(true);
  });

  it('should reject empty object', () => {
    const result = updateTaxClassSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message);
      expect(messages).toContain('At least one field must be provided');
    }
  });

  it('should reject invalid rate in update', () => {
    const result = updateTaxClassSchema.safeParse({ rate: '1.5' });
    expect(result.success).toBe(false);
  });
});
