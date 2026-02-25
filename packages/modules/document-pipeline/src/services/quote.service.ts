import { ApiError } from '@accounting/sdk';
import { quoteRepo } from '../repositories/quote.repo.js';
import { dealRepo } from '../repositories/deal.repo.js';
import { orderRepo } from '../repositories/order.repo.js';
import type { CreateQuoteInput, UpdateQuoteInput } from '../validators/quote.schema.js';

export const quoteService = {
  async list(
    filters: Parameters<typeof quoteRepo.findAll>[0],
    pagination: Parameters<typeof quoteRepo.findAll>[1],
  ) {
    return quoteRepo.findAll(filters, pagination);
  },

  async get(id: string) {
    const quote = await quoteRepo.findById(id);
    if (!quote) throw new ApiError('NOT_FOUND', 'Quote not found');
    return quote;
  },

  async listByDeal(dealId: string) {
    const deal = await dealRepo.findById(dealId);
    if (!deal) throw new ApiError('NOT_FOUND', 'Deal not found');
    return quoteRepo.findByDealId(dealId);
  },

  async create(input: CreateQuoteInput, createdBy?: string) {
    // Verify deal exists
    const deal = await dealRepo.findById(input.deal_id);
    if (!deal) throw new ApiError('NOT_FOUND', 'Deal not found');

    // BRQ-03: auto-increment revision within deal
    const nextRevision = (await quoteRepo.getMaxRevision(input.deal_id)) + 1;

    return quoteRepo.create({
      dealId: input.deal_id,
      revision: nextRevision,
      status: 'draft',
      title: input.title,
      freeeUrl: input.freee_url,
      freeeDealId: input.freee_deal_id ?? null,
      amount: input.amount ?? null,
      validUntil: input.valid_until ?? null,
      notes: input.notes ?? null,
      metadata: input.metadata ?? {},
      createdBy: createdBy ?? null,
    });
  },

  async update(id: string, input: UpdateQuoteInput) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');

    // BRQ-01: only draft quotes are editable
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft quotes can be updated');
    }

    const updated = await quoteRepo.update(id, {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.freee_url !== undefined && { freeeUrl: input.freee_url }),
      ...(input.freee_deal_id !== undefined && { freeeDealId: input.freee_deal_id ?? null }),
      ...(input.amount !== undefined && { amount: input.amount ?? null }),
      ...(input.valid_until !== undefined && { validUntil: input.valid_until ?? null }),
      ...(input.notes !== undefined && { notes: input.notes ?? null }),
      ...(input.metadata !== undefined && { metadata: input.metadata }),
    });
    if (!updated) throw new ApiError('NOT_FOUND', 'Quote not found');
    return updated;
  },

  async send(id: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft quotes can be sent');
    }

    const updated = await quoteRepo.updateStatus(id, 'sent');
    if (!updated) throw new ApiError('NOT_FOUND', 'Quote not found');
    return updated;
  },

  async accept(id: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (existing.status !== 'sent') {
      throw new ApiError('CONFLICT', 'Only sent quotes can be accepted');
    }

    // BRQ-05: reject if past valid_until
    if (existing.validUntil) {
      const expiry = new Date(existing.validUntil);
      if (expiry < new Date()) {
        throw new ApiError('CONFLICT', 'Cannot accept an expired quote');
      }
    }

    // BRQ-02: only one accepted quote per deal (enforced by partial unique constraint,
    // but we check here for a better error message)
    const alreadyAccepted = await quoteRepo.findAcceptedByDealId(existing.dealId);
    if (alreadyAccepted) {
      throw new ApiError('CONFLICT', 'Deal already has an accepted quote');
    }

    const updated = await quoteRepo.updateStatus(id, 'accepted');
    if (!updated) throw new ApiError('NOT_FOUND', 'Quote not found');
    return updated;
  },

  async reject(id: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (existing.status !== 'sent') {
      throw new ApiError('CONFLICT', 'Only sent quotes can be rejected');
    }

    const updated = await quoteRepo.updateStatus(id, 'rejected');
    if (!updated) throw new ApiError('NOT_FOUND', 'Quote not found');
    return updated;
  },

  async revise(id: string, createdBy?: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');

    return this.create({
      deal_id: existing.dealId,
      title: existing.title,
      freee_url: existing.freeeUrl,
      freee_deal_id: existing.freeeDealId ?? undefined,
      amount: existing.amount ?? undefined,
      valid_until: existing.validUntil ?? undefined,
      notes: existing.notes ?? undefined,
    }, createdBy);
  },

  async delete(id: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft quotes can be deleted');
    }

    const deleted = await quoteRepo.softDelete(id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'Quote not found');
    return deleted;
  },
};
