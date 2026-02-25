import { describe, it, expect } from 'vitest';
import { createQuoteSchema, updateQuoteSchema } from '../quote.schema.js';

const validQuote = {
  deal_id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Enterprise ライセンス見積 v1',
  freee_url: 'https://www.freee.co.jp/deals/12345',
};

describe('createQuoteSchema', () => {
  it('accepts a valid quote with required fields only', () => {
    const result = createQuoteSchema.safeParse(validQuote);
    expect(result.success).toBe(true);
  });

  it('accepts a quote with all optional fields', () => {
    const result = createQuoteSchema.safeParse({
      ...validQuote,
      freee_deal_id: 'FD-12345',
      amount: '500000.00',
      valid_until: '2026-04-30',
      notes: '初回限定割引適用',
      metadata: { version: 1 },
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid UUID for deal_id', () => {
    const result = createQuoteSchema.safeParse({ ...validQuote, deal_id: 'not-uuid' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid URL for freee_url', () => {
    const result = createQuoteSchema.safeParse({ ...validQuote, freee_url: 'not-a-url' });
    expect(result.success).toBe(false);
  });

  it('rejects empty title', () => {
    const result = createQuoteSchema.safeParse({ ...validQuote, title: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid date format for valid_until', () => {
    const result = createQuoteSchema.safeParse({ ...validQuote, valid_until: '2026/04/30' });
    expect(result.success).toBe(false);
  });

  it('rejects missing deal_id', () => {
    const { deal_id: _, ...withoutDealId } = validQuote;
    const result = createQuoteSchema.safeParse(withoutDealId);
    expect(result.success).toBe(false);
  });
});

describe('updateQuoteSchema', () => {
  it('accepts partial update without deal_id', () => {
    const result = updateQuoteSchema.safeParse({ title: 'Updated Title' });
    expect(result.success).toBe(true);
  });

  it('accepts empty object', () => {
    const result = updateQuoteSchema.safeParse({});
    expect(result.success).toBe(true);
  });
});
