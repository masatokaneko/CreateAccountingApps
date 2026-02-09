import { describe, it, expect } from 'vitest';
import { createPurchaseOrderSchema, updatePurchaseOrderSchema } from '../purchase-order.schema.js';

const validLine = {
  item_description: 'Office supplies',
  quantity: '10',
  unit_price: '100.00',
  amount: '1000.00',
  account_code: '7100',
};

describe('createPurchaseOrderSchema', () => {
  it('should accept valid PO', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      supplier_name: 'Test Supplier',
      order_date: '2025-06-01',
      lines: [validLine],
    });
    expect(result.success).toBe(true);
  });

  it('should accept PO with all optional fields', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-002',
      supplier_name: 'Test Supplier',
      order_date: '2025-06-01',
      expected_date: '2025-06-15',
      notes: 'Rush order',
      metadata: { priority: 'high' },
      lines: [validLine, { ...validLine, item_description: 'Paper', amount: '500.00' }],
    });
    expect(result.success).toBe(true);
  });

  it('should reject missing po_number', () => {
    const result = createPurchaseOrderSchema.safeParse({
      supplier_name: 'Test Supplier',
      order_date: '2025-06-01',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject missing supplier_name', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      order_date: '2025-06-01',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject missing order_date', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      supplier_name: 'Test Supplier',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject empty lines', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      supplier_name: 'Test Supplier',
      order_date: '2025-06-01',
      lines: [],
    });
    expect(result.success).toBe(false);
  });

  it('should reject invalid order_date format', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      supplier_name: 'Test Supplier',
      order_date: '2025/06/01',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject line with missing item_description', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      supplier_name: 'Test Supplier',
      order_date: '2025-06-01',
      lines: [{ quantity: '10', unit_price: '100.00', amount: '1000.00' }],
    });
    expect(result.success).toBe(false);
  });

  it('should default account_code to 7100', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      supplier_name: 'Test Supplier',
      order_date: '2025-06-01',
      lines: [{ item_description: 'Test', quantity: '1', unit_price: '100.00', amount: '100.00' }],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.lines[0]!.account_code).toBe('7100');
    }
  });

  it('should accept null expected_date', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      supplier_name: 'Test Supplier',
      order_date: '2025-06-01',
      expected_date: null,
      lines: [validLine],
    });
    expect(result.success).toBe(true);
  });

  it('should accept line with tax_class_id', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      supplier_name: 'Test Supplier',
      order_date: '2025-06-01',
      lines: [{ ...validLine, tax_class_id: '550e8400-e29b-41d4-a716-446655440000' }],
    });
    expect(result.success).toBe(true);
  });

  it('should reject invalid tax_class_id format', () => {
    const result = createPurchaseOrderSchema.safeParse({
      po_number: 'PO-001',
      supplier_name: 'Test Supplier',
      order_date: '2025-06-01',
      lines: [{ ...validLine, tax_class_id: 'not-a-uuid' }],
    });
    expect(result.success).toBe(false);
  });
});

describe('updatePurchaseOrderSchema', () => {
  it('should accept partial update', () => {
    const result = updatePurchaseOrderSchema.safeParse({
      supplier_name: 'Updated Supplier',
    });
    expect(result.success).toBe(true);
  });

  it('should accept empty object', () => {
    const result = updatePurchaseOrderSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('should accept update with lines', () => {
    const result = updatePurchaseOrderSchema.safeParse({
      lines: [validLine],
    });
    expect(result.success).toBe(true);
  });

  it('should reject empty lines array', () => {
    const result = updatePurchaseOrderSchema.safeParse({
      lines: [],
    });
    expect(result.success).toBe(false);
  });

  it('should reject invalid order_date', () => {
    const result = updatePurchaseOrderSchema.safeParse({
      order_date: 'invalid',
    });
    expect(result.success).toBe(false);
  });
});
