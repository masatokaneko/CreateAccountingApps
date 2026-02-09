import { describe, it, expect } from 'vitest';
import { loginSchema, changePasswordSchema, createUserSchema, createApiKeySchema } from '../auth.schema.js';

describe('loginSchema', () => {
  it('should accept valid credentials', () => {
    const result = loginSchema.safeParse({ email: 'user@example.com', password: 'password123' });
    expect(result.success).toBe(true);
  });

  it('should reject invalid email', () => {
    const result = loginSchema.safeParse({ email: 'not-an-email', password: 'password123' });
    expect(result.success).toBe(false);
  });

  it('should reject empty email', () => {
    const result = loginSchema.safeParse({ email: '', password: 'password123' });
    expect(result.success).toBe(false);
  });

  it('should reject password shorter than 8 chars', () => {
    const result = loginSchema.safeParse({ email: 'user@example.com', password: 'short' });
    expect(result.success).toBe(false);
  });

  it('should accept password of exactly 8 chars', () => {
    const result = loginSchema.safeParse({ email: 'user@example.com', password: '12345678' });
    expect(result.success).toBe(true);
  });

  it('should reject missing fields', () => {
    expect(loginSchema.safeParse({}).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'user@example.com' }).success).toBe(false);
    expect(loginSchema.safeParse({ password: 'password123' }).success).toBe(false);
  });
});

describe('changePasswordSchema', () => {
  it('should accept valid password change', () => {
    const result = changePasswordSchema.safeParse({
      current_password: 'oldpass12',
      new_password: 'newpass12',
    });
    expect(result.success).toBe(true);
  });

  it('should reject short current_password', () => {
    const result = changePasswordSchema.safeParse({
      current_password: 'short',
      new_password: 'newpass12',
    });
    expect(result.success).toBe(false);
  });

  it('should reject short new_password', () => {
    const result = changePasswordSchema.safeParse({
      current_password: 'oldpass12',
      new_password: 'short',
    });
    expect(result.success).toBe(false);
  });
});

describe('createUserSchema', () => {
  const validInput = {
    username: 'testuser',
    password: 'password123',
  };

  it('should accept valid input with required fields only', () => {
    const result = createUserSchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it('should accept input with all optional fields', () => {
    const result = createUserSchema.safeParse({
      ...validInput,
      email: 'test@example.com',
      role: 'editor',
      must_change_password: true,
      is_active: false,
      metadata: { department: 'finance' },
    });
    expect(result.success).toBe(true);
  });

  it('should accept all valid roles', () => {
    for (const role of ['admin', 'editor', 'viewer', 'ai_agent']) {
      const result = createUserSchema.safeParse({ ...validInput, role });
      expect(result.success).toBe(true);
    }
  });

  it('should reject invalid role', () => {
    const result = createUserSchema.safeParse({ ...validInput, role: 'superadmin' });
    expect(result.success).toBe(false);
  });

  it('should reject empty username', () => {
    const result = createUserSchema.safeParse({ ...validInput, username: '' });
    expect(result.success).toBe(false);
  });

  it('should reject username exceeding 100 chars', () => {
    const result = createUserSchema.safeParse({ ...validInput, username: 'x'.repeat(101) });
    expect(result.success).toBe(false);
  });

  it('should reject short password', () => {
    const result = createUserSchema.safeParse({ username: 'testuser', password: 'short' });
    expect(result.success).toBe(false);
  });

  it('should reject invalid email format', () => {
    const result = createUserSchema.safeParse({ ...validInput, email: 'not-email' });
    expect(result.success).toBe(false);
  });
});

describe('createApiKeySchema', () => {
  it('should accept valid name', () => {
    const result = createApiKeySchema.safeParse({ name: 'my-api-key' });
    expect(result.success).toBe(true);
  });

  it('should accept empty object (name is optional)', () => {
    const result = createApiKeySchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('should reject empty name string', () => {
    const result = createApiKeySchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });

  it('should reject name exceeding 100 chars', () => {
    const result = createApiKeySchema.safeParse({ name: 'k'.repeat(101) });
    expect(result.success).toBe(false);
  });
});
