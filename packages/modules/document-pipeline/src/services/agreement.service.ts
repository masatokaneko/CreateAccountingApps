import { ApiError } from '@accounting/sdk';
import { agreementRepo } from '../repositories/agreement.repo.js';
import type { CreateAgreementInput, UpdateAgreementInput, SignAgreementInput } from '../validators/agreement.schema.js';

export const agreementService = {
  async list(
    filters: Parameters<typeof agreementRepo.findAll>[0],
    pagination: Parameters<typeof agreementRepo.findAll>[1],
  ) {
    return agreementRepo.findAll(filters, pagination);
  },

  async get(id: string) {
    const agreement = await agreementRepo.findById(id);
    if (!agreement) throw new ApiError('NOT_FOUND', 'Agreement not found');
    return agreement;
  },

  async create(input: CreateAgreementInput, createdBy?: string) {
    const agreementNumber = await agreementRepo.generateAgreementNumber();

    return agreementRepo.create({
      agreementNumber,
      title: input.title,
      customerName: input.customer_name,
      version: input.version,
      status: 'draft',
      effectiveDate: input.effective_date,
      expiryDate: input.expiry_date ?? null,
      autoRenew: input.auto_renew ?? false,
      documentUrl: input.document_url,
      documentSource: input.document_source,
      notes: input.notes ?? null,
      metadata: input.metadata ?? {},
      createdBy: createdBy ?? null,
    });
  },

  async update(id: string, input: UpdateAgreementInput) {
    const existing = await agreementRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Agreement not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft agreements can be updated');
    }

    const updated = await agreementRepo.update(id, {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.customer_name !== undefined && { customerName: input.customer_name }),
      ...(input.version !== undefined && { version: input.version }),
      ...(input.effective_date !== undefined && { effectiveDate: input.effective_date }),
      ...(input.expiry_date !== undefined && { expiryDate: input.expiry_date ?? null }),
      ...(input.auto_renew !== undefined && { autoRenew: input.auto_renew }),
      ...(input.document_url !== undefined && { documentUrl: input.document_url }),
      ...(input.document_source !== undefined && { documentSource: input.document_source }),
      ...(input.notes !== undefined && { notes: input.notes ?? null }),
      ...(input.metadata !== undefined && { metadata: input.metadata }),
    });
    if (!updated) throw new ApiError('NOT_FOUND', 'Agreement not found');
    return updated;
  },

  async send(id: string) {
    const existing = await agreementRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Agreement not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft agreements can be sent');
    }

    const updated = await agreementRepo.updateStatus(id, 'sent');
    if (!updated) throw new ApiError('NOT_FOUND', 'Agreement not found');
    return updated;
  },

  /**
   * BRA-04: sign requires signed_by, sets signed_at
   */
  async sign(id: string, input: SignAgreementInput) {
    const existing = await agreementRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Agreement not found');
    if (existing.status !== 'sent') {
      throw new ApiError('CONFLICT', 'Only sent agreements can be signed');
    }

    const updated = await agreementRepo.updateStatus(id, 'active', {
      signedAt: new Date(),
      signedBy: input.signed_by,
    });
    if (!updated) throw new ApiError('NOT_FOUND', 'Agreement not found');
    return updated;
  },

  async terminate(id: string) {
    const existing = await agreementRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Agreement not found');
    if (existing.status !== 'active') {
      throw new ApiError('CONFLICT', 'Only active agreements can be terminated');
    }

    const updated = await agreementRepo.updateStatus(id, 'terminated');
    if (!updated) throw new ApiError('NOT_FOUND', 'Agreement not found');
    return updated;
  },

  async delete(id: string) {
    const existing = await agreementRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Agreement not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft agreements can be deleted');
    }

    const deleted = await agreementRepo.softDelete(id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'Agreement not found');
    return deleted;
  },
};
