import { describe, it, expect } from 'vitest';
import { createLicenseKeyBodySchema, revokeKeySchema } from '../license-key.schema.js';

const validKey = {
  product_name: 'Enterprise Edition',
  license_type: 'perpetual' as const,
};

describe('createLicenseKeyBodySchema', () => {
  it('accepts a valid perpetual license key', () => {
    const result = createLicenseKeyBodySchema.safeParse(validKey);
    expect(result.success).toBe(true);
  });

  it('accepts a subscription key with expires_at', () => {
    const result = createLicenseKeyBodySchema.safeParse({
      ...validKey,
      license_type: 'subscription',
      expires_at: '2027-03-01T00:00:00Z',
    });
    expect(result.success).toBe(true);
  });

  it('accepts a trial key with optional fields', () => {
    const result = createLicenseKeyBodySchema.safeParse({
      ...validKey,
      license_type: 'trial',
      product_code: 'ENT-001',
      expires_at: '2026-04-01T00:00:00Z',
      metadata: { seats: 10 },
    });
    expect(result.success).toBe(true);
  });

  it('accepts an oem key', () => {
    const result = createLicenseKeyBodySchema.safeParse({
      ...validKey,
      license_type: 'oem',
    });
    expect(result.success).toBe(true);
  });

  it('rejects subscription without expires_at', () => {
    const result = createLicenseKeyBodySchema.safeParse({
      ...validKey,
      license_type: 'subscription',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid license_type', () => {
    const result = createLicenseKeyBodySchema.safeParse({
      ...validKey,
      license_type: 'unknown',
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty product_name', () => {
    const result = createLicenseKeyBodySchema.safeParse({
      ...validKey,
      product_name: '',
    });
    expect(result.success).toBe(false);
  });
});

describe('revokeKeySchema', () => {
  it('accepts a valid revoke reason', () => {
    const result = revokeKeySchema.safeParse({ revoke_reason: '契約違反のため' });
    expect(result.success).toBe(true);
  });

  it('rejects empty revoke reason', () => {
    const result = revokeKeySchema.safeParse({ revoke_reason: '' });
    expect(result.success).toBe(false);
  });
});
