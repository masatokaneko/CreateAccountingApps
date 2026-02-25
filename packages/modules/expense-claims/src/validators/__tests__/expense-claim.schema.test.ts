import { describe, it, expect } from 'vitest';
import { createExpenseClaimSchema, updateExpenseClaimSchema } from '../expense-claim.schema.js';

const validLine = {
  expense_date: '2025-06-01',
  description: 'Taxi to client',
  amount: '3500.00',
  account_code: '7310',
};

describe('createExpenseClaimSchema', () => {
  it('should accept valid expense claim', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [validLine],
    });
    expect(result.success).toBe(true);
  });

  it('should accept claim with all optional fields', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-002',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      notes: 'Business trip expenses',
      metadata: { department: 'sales' },
      lines: [
        validLine,
        {
          expense_date: '2025-06-02',
          description: 'Office supplies',
          amount: '1200.00',
          account_code: '7200',
          document_id: '550e8400-e29b-41d4-a716-446655440000',
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('should reject missing claim_number', () => {
    const result = createExpenseClaimSchema.safeParse({
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject empty claim_number', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: '',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject missing claimant_name', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claim_date: '2025-06-15',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject empty claimant_name', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: '',
      claim_date: '2025-06-15',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject missing claim_date', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject empty lines', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [],
    });
    expect(result.success).toBe(false);
  });

  it('should reject invalid claim_date format', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025/06/15',
      lines: [validLine],
    });
    expect(result.success).toBe(false);
  });

  it('should reject line with missing description', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [{ expense_date: '2025-06-01', amount: '3500.00', account_code: '7310' }],
    });
    expect(result.success).toBe(false);
  });

  it('should reject line with missing account_code', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [{ expense_date: '2025-06-01', description: 'Taxi', amount: '3500.00' }],
    });
    expect(result.success).toBe(false);
  });

  it('should reject line with empty account_code', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [{ ...validLine, account_code: '' }],
    });
    expect(result.success).toBe(false);
  });

  it('should accept null notes', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      notes: null,
      lines: [validLine],
    });
    expect(result.success).toBe(true);
  });

  it('should accept line with tax_class_id', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [{ ...validLine, tax_class_id: '550e8400-e29b-41d4-a716-446655440000' }],
    });
    expect(result.success).toBe(true);
  });

  it('should reject invalid document_id format', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [{ ...validLine, document_id: 'not-a-uuid' }],
    });
    expect(result.success).toBe(false);
  });

  it('should reject invalid expense_date in line', () => {
    const result = createExpenseClaimSchema.safeParse({
      claim_number: 'EC-001',
      claimant_name: 'Taro Yamada',
      claim_date: '2025-06-15',
      lines: [{ ...validLine, expense_date: 'invalid' }],
    });
    expect(result.success).toBe(false);
  });
});

describe('updateExpenseClaimSchema', () => {
  it('should accept partial update', () => {
    const result = updateExpenseClaimSchema.safeParse({
      claimant_name: 'Updated Name',
    });
    expect(result.success).toBe(true);
  });

  it('should accept empty object', () => {
    const result = updateExpenseClaimSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('should accept update with lines', () => {
    const result = updateExpenseClaimSchema.safeParse({
      lines: [validLine],
    });
    expect(result.success).toBe(true);
  });

  it('should reject empty lines array', () => {
    const result = updateExpenseClaimSchema.safeParse({
      lines: [],
    });
    expect(result.success).toBe(false);
  });

  it('should reject invalid claim_date', () => {
    const result = updateExpenseClaimSchema.safeParse({
      claim_date: 'invalid',
    });
    expect(result.success).toBe(false);
  });
});
