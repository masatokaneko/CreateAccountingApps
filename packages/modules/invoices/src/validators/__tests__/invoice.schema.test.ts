import { describe, it, expect } from 'vitest';
import { createInvoiceSchema } from '../invoice.schema.js';

const validLine = {
  item_description: 'Consulting service',
  quantity: '1.00',
  unit_price: '100000.00',
  amount: '100000.00',
};

const validInvoice = {
  invoice_number: 'INV-2025-001',
  customer_name: 'Acme Corp',
  invoice_date: '2025-06-15',
  due_date: '2025-07-15',
  lines: [validLine],
};

describe('createInvoiceSchema', () => {
  it('accepts a valid invoice', () => {
    const result = createInvoiceSchema.safeParse(validInvoice);
    expect(result.success).toBe(true);
  });

  it('accepts with optional fields', () => {
    const result = createInvoiceSchema.safeParse({
      ...validInvoice,
      sales_order_id: '550e8400-e29b-41d4-a716-446655440000',
      notes: 'Net 30',
      metadata: { terms: 'net30' },
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty invoice_number', () => {
    const result = createInvoiceSchema.safeParse({ ...validInvoice, invoice_number: '' });
    expect(result.success).toBe(false);
  });

  it('rejects empty customer_name', () => {
    const result = createInvoiceSchema.safeParse({ ...validInvoice, customer_name: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid dates', () => {
    expect(createInvoiceSchema.safeParse({ ...validInvoice, invoice_date: 'bad' }).success).toBe(false);
    expect(createInvoiceSchema.safeParse({ ...validInvoice, due_date: 'bad' }).success).toBe(false);
  });

  it('rejects empty lines', () => {
    const result = createInvoiceSchema.safeParse({ ...validInvoice, lines: [] });
    expect(result.success).toBe(false);
  });

  it('rejects invalid sales_order_id', () => {
    const result = createInvoiceSchema.safeParse({ ...validInvoice, sales_order_id: 'not-uuid' });
    expect(result.success).toBe(false);
  });
});

