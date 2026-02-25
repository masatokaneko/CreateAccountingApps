import { describe, it, expect } from 'vitest';
import { createAgreementSchema, updateAgreementSchema, signAgreementSchema } from '../agreement.schema.js';

const validAgreement = {
  title: 'SaaS利用規約 v2.0',
  customer_name: 'Acme Corp',
  version: 'v2.0',
  effective_date: '2026-04-01',
  document_url: 'https://drive.google.com/file/d/abc123/view',
  document_source: 'google_drive' as const,
};

describe('createAgreementSchema', () => {
  it('accepts a valid agreement', () => {
    const result = createAgreementSchema.safeParse(validAgreement);
    expect(result.success).toBe(true);
  });

  it('accepts with all optional fields', () => {
    const result = createAgreementSchema.safeParse({
      ...validAgreement,
      expiry_date: '2027-03-31',
      auto_renew: true,
      notes: '初年度契約',
      metadata: { template_id: 'tmpl_001' },
    });
    expect(result.success).toBe(true);
  });

  it('accepts box as document_source', () => {
    const result = createAgreementSchema.safeParse({
      ...validAgreement,
      document_source: 'box',
      document_url: 'https://app.box.com/s/xyz789',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid document_source', () => {
    const result = createAgreementSchema.safeParse({ ...validAgreement, document_source: 'minio' });
    expect(result.success).toBe(false);
  });

  it('rejects empty title', () => {
    const result = createAgreementSchema.safeParse({ ...validAgreement, title: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid URL', () => {
    const result = createAgreementSchema.safeParse({ ...validAgreement, document_url: 'not-url' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid date', () => {
    const result = createAgreementSchema.safeParse({ ...validAgreement, effective_date: 'bad' });
    expect(result.success).toBe(false);
  });

  it('defaults auto_renew to false', () => {
    const result = createAgreementSchema.safeParse(validAgreement);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.auto_renew).toBe(false);
    }
  });
});

describe('updateAgreementSchema', () => {
  it('accepts partial update', () => {
    const result = updateAgreementSchema.safeParse({ title: 'Updated v3.0' });
    expect(result.success).toBe(true);
  });
});

describe('signAgreementSchema', () => {
  it('accepts valid signed_by', () => {
    const result = signAgreementSchema.safeParse({ signed_by: '山田太郎' });
    expect(result.success).toBe(true);
  });

  it('rejects empty signed_by', () => {
    const result = signAgreementSchema.safeParse({ signed_by: '' });
    expect(result.success).toBe(false);
  });
});
