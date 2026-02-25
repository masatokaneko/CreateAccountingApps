import { describe, it, expect } from 'vitest';
import { createOrderFromQuoteSchema, updateOrderSchema, confirmOrderSchema } from '../order.schema.js';

const validOrder = {
  quote_id: '550e8400-e29b-41d4-a716-446655440000',
  document_url: 'https://drive.google.com/file/d/abc123/view',
  document_source: 'google_drive' as const,
  order_date: '2026-03-01',
};

describe('createOrderFromQuoteSchema', () => {
  it('accepts a valid order', () => {
    const result = createOrderFromQuoteSchema.safeParse(validOrder);
    expect(result.success).toBe(true);
  });

  it('accepts with box document source', () => {
    const result = createOrderFromQuoteSchema.safeParse({
      ...validOrder,
      document_source: 'box',
      document_url: 'https://app.box.com/s/xyz789',
    });
    expect(result.success).toBe(true);
  });

  it('accepts with all optional fields', () => {
    const result = createOrderFromQuoteSchema.safeParse({
      ...validOrder,
      amount: '1000000.00',
      payment_terms: '月末締め翌月末払い',
      notes: '発注確認済み',
      metadata: { po_ref: 'PO-2026-001' },
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid document_source', () => {
    const result = createOrderFromQuoteSchema.safeParse({ ...validOrder, document_source: 'dropbox' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid UUID for quote_id', () => {
    const result = createOrderFromQuoteSchema.safeParse({ ...validOrder, quote_id: 'bad' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid URL for document_url', () => {
    const result = createOrderFromQuoteSchema.safeParse({ ...validOrder, document_url: 'not-url' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid date format', () => {
    const result = createOrderFromQuoteSchema.safeParse({ ...validOrder, order_date: '2026/03/01' });
    expect(result.success).toBe(false);
  });
});

describe('updateOrderSchema', () => {
  it('accepts partial update', () => {
    const result = updateOrderSchema.safeParse({ payment_terms: '前払い' });
    expect(result.success).toBe(true);
  });
});

describe('confirmOrderSchema', () => {
  it('accepts valid agreement_id', () => {
    const result = confirmOrderSchema.safeParse({ agreement_id: '550e8400-e29b-41d4-a716-446655440000' });
    expect(result.success).toBe(true);
  });

  it('rejects invalid UUID', () => {
    const result = confirmOrderSchema.safeParse({ agreement_id: 'bad' });
    expect(result.success).toBe(false);
  });
});
