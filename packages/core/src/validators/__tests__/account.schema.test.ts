import { describe, it, expect } from 'vitest';
import { createAccountSchema, updateAccountSchema } from '../account.schema.js';

describe('createAccountSchema', () => {
  const validInput = {
    account_code: 'A1100',
    account_name: '現金',
    account_type: 'asset' as const,
  };

  it('should accept valid input', () => {
    const result = createAccountSchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it('should accept input with optional fields', () => {
    const result = createAccountSchema.safeParse({
      ...validInput,
      parent_account_id: '550e8400-e29b-41d4-a716-446655440000',
      metadata: { note: 'test' },
    });
    expect(result.success).toBe(true);
  });

  it('should accept null parent_account_id', () => {
    const result = createAccountSchema.safeParse({
      ...validInput,
      parent_account_id: null,
    });
    expect(result.success).toBe(true);
  });

  it('should reject empty account_code', () => {
    const result = createAccountSchema.safeParse({ ...validInput, account_code: '' });
    expect(result.success).toBe(false);
  });

  it('should reject account_code exceeding 20 chars', () => {
    const result = createAccountSchema.safeParse({ ...validInput, account_code: 'A'.repeat(21) });
    expect(result.success).toBe(false);
  });

  it('should reject non-alphanumeric account_code', () => {
    const result = createAccountSchema.safeParse({ ...validInput, account_code: 'A-100' });
    expect(result.success).toBe(false);
  });

  it('should reject empty account_name', () => {
    const result = createAccountSchema.safeParse({ ...validInput, account_name: '' });
    expect(result.success).toBe(false);
  });

  it('should reject account_name exceeding 200 chars', () => {
    const result = createAccountSchema.safeParse({ ...validInput, account_name: 'x'.repeat(201) });
    expect(result.success).toBe(false);
  });

  it('should reject invalid account_type', () => {
    const result = createAccountSchema.safeParse({ ...validInput, account_type: 'unknown' });
    expect(result.success).toBe(false);
  });

  it('should accept all valid account_types', () => {
    for (const type of ['asset', 'liability', 'equity', 'revenue', 'expense']) {
      const result = createAccountSchema.safeParse({ ...validInput, account_type: type });
      expect(result.success).toBe(true);
    }
  });

  it('should reject invalid parent_account_id (not UUID)', () => {
    const result = createAccountSchema.safeParse({ ...validInput, parent_account_id: 'not-a-uuid' });
    expect(result.success).toBe(false);
  });

  it('should reject empty string parent_account_id', () => {
    const result = createAccountSchema.safeParse({ ...validInput, parent_account_id: '' });
    expect(result.success).toBe(false);
  });

  it('should reject missing required fields', () => {
    const result = createAccountSchema.safeParse({ account_code: 'A1100' });
    expect(result.success).toBe(false);
  });
});

describe('updateAccountSchema', () => {
  it('should accept partial update with account_name', () => {
    const result = updateAccountSchema.safeParse({ account_name: '普通預金' });
    expect(result.success).toBe(true);
  });

  it('should accept partial update with account_code', () => {
    const result = updateAccountSchema.safeParse({ account_code: 'B2000' });
    expect(result.success).toBe(true);
  });

  it('should reject empty object', () => {
    const result = updateAccountSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message);
      expect(messages).toContain('At least one field must be provided');
    }
  });

  it('should reject invalid account_type in update', () => {
    const result = updateAccountSchema.safeParse({ account_type: 'invalid' });
    expect(result.success).toBe(false);
  });

  it('should accept nullable parent_account_id in update', () => {
    const result = updateAccountSchema.safeParse({ parent_account_id: null });
    expect(result.success).toBe(true);
  });
});
