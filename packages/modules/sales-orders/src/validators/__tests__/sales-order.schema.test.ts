import { describe, it, expect } from 'vitest';
import { createSalesOrderSchema } from '../sales-order.schema.js';

const validLine = {
  item_description: 'Consulting service',
  quantity: '1.00',
  unit_price: '100000.00',
  amount: '100000.00',
};

const validOrder = {
  order_number: 'SO-2025-001',
  customer_name: 'Acme Corp',
  order_date: '2025-06-15',
  lines: [validLine],
};

describe('createSalesOrderSchema', () => {
  it('accepts a valid sales order', () => {
    const result = createSalesOrderSchema.safeParse(validOrder);
    expect(result.success).toBe(true);
  });

  it('accepts with optional fields', () => {
    const result = createSalesOrderSchema.safeParse({
      ...validOrder,
      quote_id: '550e8400-e29b-41d4-a716-446655440000',
      delivery_date: '2025-07-01',
      notes: 'Rush order',
      metadata: { priority: 'high' },
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty order_number', () => {
    const result = createSalesOrderSchema.safeParse({ ...validOrder, order_number: '' });
    expect(result.success).toBe(false);
  });

  it('rejects empty customer_name', () => {
    const result = createSalesOrderSchema.safeParse({ ...validOrder, customer_name: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid order_date', () => {
    const result = createSalesOrderSchema.safeParse({ ...validOrder, order_date: 'bad' });
    expect(result.success).toBe(false);
  });

  it('rejects empty lines array', () => {
    const result = createSalesOrderSchema.safeParse({ ...validOrder, lines: [] });
    expect(result.success).toBe(false);
  });

  it('rejects invalid quote_id', () => {
    const result = createSalesOrderSchema.safeParse({ ...validOrder, quote_id: 'not-uuid' });
    expect(result.success).toBe(false);
  });
});
