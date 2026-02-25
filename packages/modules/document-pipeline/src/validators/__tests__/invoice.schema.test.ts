import { describe, it, expect } from 'vitest';
import { createInvoiceSchema, updateInvoiceSchema } from '../invoice.schema.js';

const validInvoice = {
  order_id: '550e8400-e29b-41d4-a716-446655440000',
  title: '2026年3月分請求書',
  freee_url: 'https://www.freee.co.jp/invoices/67890',
};

describe('createInvoiceSchema', () => {
  it('accepts a valid invoice with required fields only', () => {
    const result = createInvoiceSchema.safeParse(validInvoice);
    expect(result.success).toBe(true);
  });

  it('accepts with all optional fields', () => {
    const result = createInvoiceSchema.safeParse({
      ...validInvoice,
      freee_invoice_id: 'FI-67890',
      amount: '1080000.00',
      invoice_date: '2026-03-31',
      due_date: '2026-04-30',
      notes: '消費税込み',
      metadata: { currency: 'JPY' },
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid UUID for order_id', () => {
    const result = createInvoiceSchema.safeParse({ ...validInvoice, order_id: 'bad' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid URL for freee_url', () => {
    const result = createInvoiceSchema.safeParse({ ...validInvoice, freee_url: 'not-url' });
    expect(result.success).toBe(false);
  });

  it('rejects empty title', () => {
    const result = createInvoiceSchema.safeParse({ ...validInvoice, title: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid date format', () => {
    const result = createInvoiceSchema.safeParse({ ...validInvoice, invoice_date: '2026/03/31' });
    expect(result.success).toBe(false);
  });

  it('rejects missing order_id', () => {
    const { order_id: _, ...withoutOrderId } = validInvoice;
    const result = createInvoiceSchema.safeParse(withoutOrderId);
    expect(result.success).toBe(false);
  });
});

describe('updateInvoiceSchema', () => {
  it('accepts partial update without order_id', () => {
    const result = updateInvoiceSchema.safeParse({ title: 'Updated Title' });
    expect(result.success).toBe(true);
  });

  it('accepts empty object', () => {
    const result = updateInvoiceSchema.safeParse({});
    expect(result.success).toBe(true);
  });
});
