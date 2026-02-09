import { ApiError, parseAmountToCents, centsToString } from '@accounting/sdk';
import { quoteRepo } from '../repositories/quote.repo.js';
import type { CreateQuoteInput, UpdateQuoteInput } from '../validators/quote.schema.js';

function calculateTotals(lines: CreateQuoteInput['lines']) {
  let subtotal = 0n;
  for (const line of lines) {
    subtotal += parseAmountToCents(line.amount);
  }
  // Tax amount is 0 by default — tax calculation can be enhanced later
  const taxAmount = 0n;
  const total = subtotal + taxAmount;
  return {
    subtotal: centsToString(subtotal),
    taxAmount: centsToString(taxAmount),
    total: centsToString(total),
  };
}

export const quoteService = {
  async createQuote(input: CreateQuoteInput, createdBy?: string) {
    const existing = await quoteRepo.findByNumber(input.quote_number);
    if (existing) {
      throw new ApiError('CONFLICT', `Quote number already exists: ${input.quote_number}`);
    }

    const totals = calculateTotals(input.lines);

    return quoteRepo.create({
      quote: {
        quoteNumber: input.quote_number,
        customerName: input.customer_name,
        quoteDate: input.quote_date,
        validUntil: input.valid_until ?? null,
        status: 'draft',
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        total: totals.total,
        notes: input.notes ?? null,
        metadata: input.metadata ?? {},
        createdBy: createdBy ?? null,
      },
      lines: input.lines.map((line, index) => ({
        quoteId: '',
        itemDescription: line.item_description,
        quantity: line.quantity,
        unitPrice: line.unit_price,
        amount: line.amount,
        taxClassId: line.tax_class_id ?? null,
        sortOrder: index,
      })),
    });
  },

  async updateQuote(id: string, input: UpdateQuoteInput) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft quotes can be updated');
    }

    // Check for duplicate quote_number if changed
    if (input.quote_number !== existing.quoteNumber) {
      const dup = await quoteRepo.findByNumber(input.quote_number);
      if (dup) {
        throw new ApiError('CONFLICT', `Quote number already exists: ${input.quote_number}`);
      }
    }

    const totals = calculateTotals(input.lines);

    return quoteRepo.update(id, {
      quote: {
        quoteNumber: input.quote_number,
        customerName: input.customer_name,
        quoteDate: input.quote_date,
        validUntil: input.valid_until ?? null,
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        total: totals.total,
        notes: input.notes ?? null,
        metadata: input.metadata ?? {},
      },
      lines: input.lines.map((line, index) => ({
        quoteId: id,
        itemDescription: line.item_description,
        quantity: line.quantity,
        unitPrice: line.unit_price,
        amount: line.amount,
        taxClassId: line.tax_class_id ?? null,
        sortOrder: index,
      })),
    });
  },

  async getQuote(id: string) {
    const quote = await quoteRepo.findById(id);
    if (!quote) throw new ApiError('NOT_FOUND', 'Quote not found');
    return quote;
  },

  async listQuotes(
    filters: Parameters<typeof quoteRepo.findAll>[0],
    pagination: Parameters<typeof quoteRepo.findAll>[1],
  ) {
    return quoteRepo.findAll(filters, pagination);
  },

  async sendQuote(id: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft quotes can be sent');
    }
    const updated = await quoteRepo.updateStatus(id, 'sent');
    if (!updated) throw new ApiError('NOT_FOUND', 'Quote not found');
    return updated;
  },

  async acceptQuote(id: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (existing.status !== 'sent') {
      throw new ApiError('CONFLICT', 'Only sent quotes can be accepted');
    }
    const updated = await quoteRepo.updateStatus(id, 'accepted');
    if (!updated) throw new ApiError('NOT_FOUND', 'Quote not found');
    return updated;
  },

  async rejectQuote(id: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (existing.status !== 'sent') {
      throw new ApiError('CONFLICT', 'Only sent quotes can be rejected');
    }
    const updated = await quoteRepo.updateStatus(id, 'rejected');
    if (!updated) throw new ApiError('NOT_FOUND', 'Quote not found');
    return updated;
  },

  async copyQuote(id: string, newQuoteNumber: string, createdBy?: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');

    const dup = await quoteRepo.findByNumber(newQuoteNumber);
    if (dup) {
      throw new ApiError('CONFLICT', `Quote number already exists: ${newQuoteNumber}`);
    }

    return quoteRepo.create({
      quote: {
        quoteNumber: newQuoteNumber,
        customerName: existing.customerName,
        quoteDate: existing.quoteDate,
        validUntil: existing.validUntil,
        status: 'draft',
        subtotal: existing.subtotal,
        taxAmount: existing.taxAmount,
        total: existing.total,
        notes: existing.notes,
        metadata: { ...(existing.metadata as Record<string, unknown>), copied_from: existing.quoteId },
        createdBy: createdBy ?? null,
      },
      lines: existing.lines.map((line, index) => ({
        quoteId: '',
        itemDescription: line.itemDescription,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        amount: line.amount,
        taxClassId: line.taxClassId,
        sortOrder: index,
      })),
    });
  },

  async deleteQuote(id: string) {
    const existing = await quoteRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft quotes can be deleted');
    }
    const deleted = await quoteRepo.delete(id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'Quote not found');
    return deleted;
  },
};
