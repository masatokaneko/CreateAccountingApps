import { describe, it, expect } from 'vitest';
import { createQuoteSchema } from '../quote.schema.js';

const validLine = {
  item_description: 'Consulting service',
  quantity: '1.00',
  unit_price: '100000.00',
  amount: '100000.00',
};

const validQuote = {
  quote_number: 'Q-2025-001',
  customer_name: 'Acme Corp',
  quote_date: '2025-06-15',
  lines: [validLine],
};

describe('createQuoteSchema', () => {
  it('accepts a valid quote', () => {
    const result = createQuoteSchema.safeParse(validQuote);
    expect(result.success).toBe(true);
  });

  it('accepts a quote with optional fields', () => {
    const result = createQuoteSchema.safeParse({
      ...validQuote,
      valid_until: '2025-07-15',
      notes: 'Some notes',
      metadata: { ref: 'abc' },
    });
    expect(result.success).toBe(true);
  });

  it('accepts multiple lines', () => {
    const result = createQuoteSchema.safeParse({
      ...validQuote,
      lines: [
        validLine,
        { item_description: 'Development', quantity: '10.00', unit_price: '50000.00', amount: '500000.00' },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty quote_number', () => {
    const result = createQuoteSchema.safeParse({ ...validQuote, quote_number: '' });
    expect(result.success).toBe(false);
  });

  it('rejects empty customer_name', () => {
    const result = createQuoteSchema.safeParse({ ...validQuote, customer_name: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid quote_date', () => {
    const result = createQuoteSchema.safeParse({ ...validQuote, quote_date: 'not-a-date' });
    expect(result.success).toBe(false);
  });

  it('rejects empty lines array', () => {
    const result = createQuoteSchema.safeParse({ ...validQuote, lines: [] });
    expect(result.success).toBe(false);
  });

  it('rejects line with empty item_description', () => {
    const result = createQuoteSchema.safeParse({
      ...validQuote,
      lines: [{ ...validLine, item_description: '' }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid amount format in line', () => {
    const result = createQuoteSchema.safeParse({
      ...validQuote,
      lines: [{ ...validLine, amount: 'abc' }],
    });
    expect(result.success).toBe(false);
  });

  it('accepts line with tax_class_id', () => {
    const result = createQuoteSchema.safeParse({
      ...validQuote,
      lines: [{ ...validLine, tax_class_id: '550e8400-e29b-41d4-a716-446655440000' }],
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid uuid for tax_class_id', () => {
    const result = createQuoteSchema.safeParse({
      ...validQuote,
      lines: [{ ...validLine, tax_class_id: 'not-a-uuid' }],
    });
    expect(result.success).toBe(false);
  });
});
