import { ApiError } from '@accounting/sdk';
import { invoiceRepo } from '../repositories/invoice.repo.js';
import { orderRepo } from '../repositories/order.repo.js';
import type { CreateInvoiceInput, UpdateInvoiceInput } from '../validators/invoice.schema.js';

const INVOICEABLE_ORDER_STATUSES = ['confirmed', 'fulfilled', 'completed'];

export const invoiceService = {
  async list(
    filters: Parameters<typeof invoiceRepo.findAll>[0],
    pagination: Parameters<typeof invoiceRepo.findAll>[1],
  ) {
    return invoiceRepo.findAll(filters, pagination);
  },

  async get(id: string) {
    const invoice = await invoiceRepo.findById(id);
    if (!invoice) throw new ApiError('NOT_FOUND', 'Invoice not found');
    return invoice;
  },

  async receivables(pagination: Parameters<typeof invoiceRepo.findReceivables>[0]) {
    return invoiceRepo.findReceivables(pagination);
  },

  /**
   * BRI-01: create only when order is confirmed or later
   * BRI-02: one non-voided invoice per order (DB enforces, but check here too)
   */
  async create(input: CreateInvoiceInput, createdBy?: string) {
    const order = await orderRepo.findById(input.order_id);
    if (!order) throw new ApiError('NOT_FOUND', 'Order not found');
    if (!INVOICEABLE_ORDER_STATUSES.includes(order.status)) {
      throw new ApiError('CONFLICT', `Cannot create invoice: order is in '${order.status}' status`);
    }

    // BRI-02: check for existing non-voided invoice
    const existingInvoice = await invoiceRepo.findByOrderId(input.order_id);
    if (existingInvoice) {
      throw new ApiError('CONFLICT', 'A non-voided invoice already exists for this order');
    }

    return invoiceRepo.create({
      orderId: input.order_id,
      status: 'draft',
      title: input.title,
      freeeUrl: input.freee_url,
      freeeInvoiceId: input.freee_invoice_id ?? null,
      amount: input.amount ?? null,
      invoiceDate: input.invoice_date ?? null,
      dueDate: input.due_date ?? null,
      notes: input.notes ?? null,
      metadata: input.metadata ?? {},
      createdBy: createdBy ?? null,
    });
  },

  async update(id: string, input: UpdateInvoiceInput) {
    const existing = await invoiceRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Invoice not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft invoices can be updated');
    }

    const updated = await invoiceRepo.update(id, {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.freee_url !== undefined && { freeeUrl: input.freee_url }),
      ...(input.freee_invoice_id !== undefined && { freeeInvoiceId: input.freee_invoice_id ?? null }),
      ...(input.amount !== undefined && { amount: input.amount ?? null }),
      ...(input.invoice_date !== undefined && { invoiceDate: input.invoice_date ?? null }),
      ...(input.due_date !== undefined && { dueDate: input.due_date ?? null }),
      ...(input.notes !== undefined && { notes: input.notes ?? null }),
      ...(input.metadata !== undefined && { metadata: input.metadata }),
    });
    if (!updated) throw new ApiError('NOT_FOUND', 'Invoice not found');
    return updated;
  },

  async send(id: string) {
    const existing = await invoiceRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Invoice not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft invoices can be sent');
    }

    const updated = await invoiceRepo.updateStatus(id, 'sent');
    if (!updated) throw new ApiError('NOT_FOUND', 'Invoice not found');
    return updated;
  },

  /**
   * BRI-04: paying an invoice triggers order completion check
   * If order is fulfilled, automatically transition to completed
   */
  async pay(id: string) {
    const existing = await invoiceRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Invoice not found');
    if (existing.status !== 'sent') {
      throw new ApiError('CONFLICT', 'Only sent invoices can be marked as paid');
    }

    const updated = await invoiceRepo.updateStatus(id, 'paid');
    if (!updated) throw new ApiError('NOT_FOUND', 'Invoice not found');

    // Cascade: if order is fulfilled, mark as completed
    const order = await orderRepo.findById(existing.orderId);
    if (order && order.status === 'fulfilled') {
      await orderRepo.updateStatus(order.orderId, 'completed');
    }

    return updated;
  },

  async void(id: string) {
    const existing = await invoiceRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Invoice not found');
    if (existing.status !== 'sent') {
      throw new ApiError('CONFLICT', 'Only sent invoices can be voided');
    }

    const updated = await invoiceRepo.updateStatus(id, 'voided');
    if (!updated) throw new ApiError('NOT_FOUND', 'Invoice not found');
    return updated;
  },

  async delete(id: string) {
    const existing = await invoiceRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Invoice not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft invoices can be deleted');
    }

    const deleted = await invoiceRepo.softDelete(id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'Invoice not found');
    return deleted;
  },
};
