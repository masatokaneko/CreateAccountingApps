import { ApiError } from '@accounting/sdk';
import { orderRepo } from '../repositories/order.repo.js';
import { quoteRepo } from '../repositories/quote.repo.js';
import { dealRepo } from '../repositories/deal.repo.js';
import { agreementRepo } from '../repositories/agreement.repo.js';
import { licenseKeyRepo } from '../repositories/license-key.repo.js';
import { invoiceRepo } from '../repositories/invoice.repo.js';
import type { CreateOrderFromQuoteInput, UpdateOrderInput, ConfirmOrderInput } from '../validators/order.schema.js';

export const orderService = {
  async list(
    filters: Parameters<typeof orderRepo.findAll>[0],
    pagination: Parameters<typeof orderRepo.findAll>[1],
  ) {
    return orderRepo.findAll(filters, pagination);
  },

  async get(id: string) {
    const order = await orderRepo.findById(id);
    if (!order) throw new ApiError('NOT_FOUND', 'Order not found');
    return order;
  },

  /**
   * BRO-01: Create order from an accepted quote only
   */
  async createFromQuote(input: CreateOrderFromQuoteInput, createdBy?: string) {
    const quote = await quoteRepo.findById(input.quote_id);
    if (!quote) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (quote.status !== 'accepted') {
      throw new ApiError('CONFLICT', 'Order can only be created from an accepted quote');
    }

    // BRO-02: check quote_id uniqueness (DB enforces, but give better error)
    const existingOrder = await orderRepo.findByQuoteId(input.quote_id);
    if (existingOrder) {
      throw new ApiError('CONFLICT', 'An order already exists for this quote');
    }

    // Get deal for customer_name
    const deal = await dealRepo.findById(quote.dealId);
    if (!deal) throw new ApiError('NOT_FOUND', 'Deal not found');

    const orderNumber = await orderRepo.generateOrderNumber();

    return orderRepo.create({
      orderNumber,
      dealId: quote.dealId,
      quoteId: input.quote_id,
      status: 'draft',
      customerName: deal.customerName,
      orderDate: input.order_date,
      amount: input.amount ?? null,
      documentUrl: input.document_url,
      documentSource: input.document_source,
      paymentTerms: input.payment_terms ?? null,
      notes: input.notes ?? null,
      metadata: input.metadata ?? {},
      createdBy: createdBy ?? null,
    });
  },

  async update(id: string, input: UpdateOrderInput) {
    const existing = await orderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Order not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft orders can be updated');
    }

    const updated = await orderRepo.update(id, {
      ...(input.document_url !== undefined && { documentUrl: input.document_url }),
      ...(input.document_source !== undefined && { documentSource: input.document_source }),
      ...(input.order_date !== undefined && { orderDate: input.order_date }),
      ...(input.amount !== undefined && { amount: input.amount ?? null }),
      ...(input.payment_terms !== undefined && { paymentTerms: input.payment_terms ?? null }),
      ...(input.notes !== undefined && { notes: input.notes ?? null }),
      ...(input.metadata !== undefined && { metadata: input.metadata }),
    });
    if (!updated) throw new ApiError('NOT_FOUND', 'Order not found');
    return updated;
  },

  /**
   * BRO-03: confirm requires agreement_id, agreement must be active
   */
  async confirm(id: string, input: ConfirmOrderInput) {
    const existing = await orderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Order not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft orders can be confirmed');
    }

    // BRA-01: only active agreements can be linked
    const agreement = await agreementRepo.findById(input.agreement_id);
    if (!agreement) throw new ApiError('NOT_FOUND', 'Agreement not found');
    if (agreement.status !== 'active') {
      throw new ApiError('CONFLICT', 'Only active agreements can be linked to orders');
    }

    const updated = await orderRepo.updateStatus(id, 'confirmed', {
      agreementId: input.agreement_id,
    });
    if (!updated) throw new ApiError('NOT_FOUND', 'Order not found');
    return updated;
  },

  /**
   * BRO-04: fulfill requires all license keys to be active
   */
  async fulfill(id: string) {
    const existing = await orderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Order not found');
    if (existing.status !== 'confirmed') {
      throw new ApiError('CONFLICT', 'Only confirmed orders can be fulfilled');
    }

    // Check all license keys are active
    const keys = await licenseKeyRepo.findByOrderId(id);
    if (keys.length === 0) {
      throw new ApiError('CONFLICT', 'Cannot fulfill order: no license keys issued');
    }
    const allActive = keys.every((k) => k.status === 'active');
    if (!allActive) {
      throw new ApiError('CONFLICT', 'Cannot fulfill order: not all license keys are active');
    }

    const updated = await orderRepo.updateStatus(id, 'fulfilled');
    if (!updated) throw new ApiError('NOT_FOUND', 'Order not found');
    return updated;
  },

  /**
   * BRO-05: complete requires fulfilled + invoice paid
   */
  async complete(id: string) {
    const existing = await orderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Order not found');
    if (existing.status !== 'fulfilled') {
      throw new ApiError('CONFLICT', 'Only fulfilled orders can be completed');
    }

    // Check invoice is paid
    const invoice = await invoiceRepo.findByOrderId(id);
    if (!invoice || invoice.status !== 'paid') {
      throw new ApiError('CONFLICT', 'Cannot complete order: invoice is not paid');
    }

    const updated = await orderRepo.updateStatus(id, 'completed');
    if (!updated) throw new ApiError('NOT_FOUND', 'Order not found');
    return updated;
  },

  /**
   * Cancel order and cascade-revoke all license keys
   */
  async cancel(id: string, reason: string) {
    const existing = await orderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Order not found');
    if (existing.status !== 'confirmed') {
      throw new ApiError('CONFLICT', 'Only confirmed orders can be cancelled');
    }

    // Cascade: revoke all issued/active license keys
    await licenseKeyRepo.revokeByOrderId(id, reason || 'Order cancelled');

    const updated = await orderRepo.updateStatus(id, 'cancelled');
    if (!updated) throw new ApiError('NOT_FOUND', 'Order not found');
    return updated;
  },

  async delete(id: string) {
    const existing = await orderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Order not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft orders can be deleted');
    }

    const deleted = await orderRepo.softDelete(id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'Order not found');
    return deleted;
  },
};
