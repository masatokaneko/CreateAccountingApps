import { describe, it, expect } from 'vitest';
import { createDealSchema, updateDealSchema } from '../deal.schema.js';

const validDeal = {
  title: 'Acme Corp ライセンス導入',
  customer_name: 'Acme Corp',
};

describe('createDealSchema', () => {
  it('accepts a valid deal with required fields only', () => {
    const result = createDealSchema.safeParse(validDeal);
    expect(result.success).toBe(true);
  });

  it('accepts a deal with all optional fields', () => {
    const result = createDealSchema.safeParse({
      ...validDeal,
      customer_contact: '山田太郎',
      customer_email: 'yamada@acme.co.jp',
      expected_amount: '1500000.00',
      expected_close_date: '2026-03-31',
      assigned_to: '佐藤花子',
      notes: 'Phase 1 導入',
      metadata: { source: 'referral' },
    });
    expect(result.success).toBe(true);
  });

  it('accepts nullable optional fields as null', () => {
    const result = createDealSchema.safeParse({
      ...validDeal,
      customer_contact: null,
      expected_amount: null,
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty title', () => {
    const result = createDealSchema.safeParse({ ...validDeal, title: '' });
    expect(result.success).toBe(false);
  });

  it('rejects empty customer_name', () => {
    const result = createDealSchema.safeParse({ ...validDeal, customer_name: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid email', () => {
    const result = createDealSchema.safeParse({ ...validDeal, customer_email: 'not-email' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid date format', () => {
    const result = createDealSchema.safeParse({ ...validDeal, expected_close_date: '2026/03/31' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid amount format', () => {
    const result = createDealSchema.safeParse({ ...validDeal, expected_amount: 'abc' });
    expect(result.success).toBe(false);
  });

  it('rejects title exceeding max length', () => {
    const result = createDealSchema.safeParse({ ...validDeal, title: 'x'.repeat(201) });
    expect(result.success).toBe(false);
  });
});

describe('updateDealSchema', () => {
  it('accepts partial update', () => {
    const result = updateDealSchema.safeParse({ title: 'Updated Title' });
    expect(result.success).toBe(true);
  });

  it('accepts empty object (all fields optional)', () => {
    const result = updateDealSchema.safeParse({});
    expect(result.success).toBe(true);
  });
});
