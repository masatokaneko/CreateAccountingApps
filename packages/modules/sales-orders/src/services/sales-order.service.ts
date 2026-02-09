import { ApiError, parseAmountToCents, centsToString } from '@accounting/sdk';
import { salesOrderRepo } from '../repositories/sales-order.repo.js';
import { getClient } from '../db/connection.js';
import type { CreateSalesOrderInput, UpdateSalesOrderInput } from '../validators/sales-order.schema.js';

type QuoteData = {
  quoteId: string;
  quoteNumber: string;
  customerName: string;
  quoteDate: string;
  validUntil: string | null;
  status: string;
  subtotal: string;
  taxAmount: string;
  total: string;
  notes: string | null;
  metadata: Record<string, unknown>;
  lines: Array<{
    itemDescription: string;
    quantity: string;
    unitPrice: string;
    amount: string;
    taxClassId: string | null;
  }>;
};

function calculateTotals(lines: CreateSalesOrderInput['lines']) {
  let subtotal = 0n;
  for (const line of lines) {
    subtotal += parseAmountToCents(line.amount);
  }
  const taxAmount = 0n;
  const total = subtotal + taxAmount;
  return {
    subtotal: centsToString(subtotal),
    taxAmount: centsToString(taxAmount),
    total: centsToString(total),
  };
}

export const salesOrderService = {
  async createSalesOrder(input: CreateSalesOrderInput, createdBy?: string) {
    const existing = await salesOrderRepo.findByNumber(input.order_number);
    if (existing) {
      throw new ApiError('CONFLICT', `Order number already exists: ${input.order_number}`);
    }

    if (input.quote_id) {
      const quote = await getClient().callModule<QuoteData>('quotes', 'GET', `/quotes/${input.quote_id}`);
      if (!quote) throw new ApiError('NOT_FOUND', 'Referenced quote not found');
    }

    const totals = calculateTotals(input.lines);

    return salesOrderRepo.create({
      order: {
        orderNumber: input.order_number,
        quoteId: input.quote_id ?? null,
        customerName: input.customer_name,
        orderDate: input.order_date,
        deliveryDate: input.delivery_date ?? null,
        status: 'draft',
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        total: totals.total,
        notes: input.notes ?? null,
        metadata: input.metadata ?? {},
        createdBy: createdBy ?? null,
      },
      lines: input.lines.map((line, index) => ({
        salesOrderId: '',
        itemDescription: line.item_description,
        quantity: line.quantity,
        unitPrice: line.unit_price,
        amount: line.amount,
        taxClassId: line.tax_class_id ?? null,
        sortOrder: index,
      })),
    });
  },

  async createFromQuote(quoteId: string, orderNumber: string, createdBy?: string) {
    const quote = await getClient().callModule<QuoteData>('quotes', 'GET', `/quotes/${quoteId}`);
    if (!quote) throw new ApiError('NOT_FOUND', 'Quote not found');
    if (quote.status !== 'accepted') {
      throw new ApiError('CONFLICT', 'Only accepted quotes can be converted to sales orders');
    }

    const existing = await salesOrderRepo.findByNumber(orderNumber);
    if (existing) {
      throw new ApiError('CONFLICT', `Order number already exists: ${orderNumber}`);
    }

    return salesOrderRepo.create({
      order: {
        orderNumber,
        quoteId: quote.quoteId,
        customerName: quote.customerName,
        orderDate: quote.quoteDate,
        deliveryDate: null,
        status: 'draft',
        subtotal: quote.subtotal,
        taxAmount: quote.taxAmount,
        total: quote.total,
        notes: quote.notes,
        metadata: { ...(quote.metadata as Record<string, unknown>), source_quote_id: quote.quoteId },
        createdBy: createdBy ?? null,
      },
      lines: quote.lines.map((line, index) => ({
        salesOrderId: '',
        itemDescription: line.itemDescription,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        amount: line.amount,
        taxClassId: line.taxClassId,
        sortOrder: index,
      })),
    });
  },

  async updateSalesOrder(id: string, input: UpdateSalesOrderInput) {
    const existing = await salesOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Sales order not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft sales orders can be updated');
    }

    if (input.order_number !== existing.orderNumber) {
      const dup = await salesOrderRepo.findByNumber(input.order_number);
      if (dup) {
        throw new ApiError('CONFLICT', `Order number already exists: ${input.order_number}`);
      }
    }

    if (input.quote_id) {
      const quote = await getClient().callModule<QuoteData>('quotes', 'GET', `/quotes/${input.quote_id}`);
      if (!quote) throw new ApiError('NOT_FOUND', 'Referenced quote not found');
    }

    const totals = calculateTotals(input.lines);

    return salesOrderRepo.update(id, {
      order: {
        orderNumber: input.order_number,
        quoteId: input.quote_id ?? null,
        customerName: input.customer_name,
        orderDate: input.order_date,
        deliveryDate: input.delivery_date ?? null,
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        total: totals.total,
        notes: input.notes ?? null,
        metadata: input.metadata ?? {},
      },
      lines: input.lines.map((line, index) => ({
        salesOrderId: id,
        itemDescription: line.item_description,
        quantity: line.quantity,
        unitPrice: line.unit_price,
        amount: line.amount,
        taxClassId: line.tax_class_id ?? null,
        sortOrder: index,
      })),
    });
  },

  async getSalesOrder(id: string) {
    const order = await salesOrderRepo.findById(id);
    if (!order) throw new ApiError('NOT_FOUND', 'Sales order not found');
    return order;
  },

  async listSalesOrders(
    filters: Parameters<typeof salesOrderRepo.findAll>[0],
    pagination: Parameters<typeof salesOrderRepo.findAll>[1],
  ) {
    return salesOrderRepo.findAll(filters, pagination);
  },

  async confirmSalesOrder(id: string) {
    const existing = await salesOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Sales order not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft sales orders can be confirmed');
    }
    const updated = await salesOrderRepo.updateStatus(id, 'confirmed');
    if (!updated) throw new ApiError('NOT_FOUND', 'Sales order not found');
    return updated;
  },

  async shipSalesOrder(id: string) {
    const existing = await salesOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Sales order not found');
    if (existing.status !== 'confirmed') {
      throw new ApiError('CONFLICT', 'Only confirmed sales orders can be shipped');
    }
    const updated = await salesOrderRepo.updateStatus(id, 'shipped');
    if (!updated) throw new ApiError('NOT_FOUND', 'Sales order not found');
    return updated;
  },

  async completeSalesOrder(id: string) {
    const existing = await salesOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Sales order not found');
    if (existing.status !== 'shipped') {
      throw new ApiError('CONFLICT', 'Only shipped sales orders can be completed');
    }
    const updated = await salesOrderRepo.updateStatus(id, 'completed');
    if (!updated) throw new ApiError('NOT_FOUND', 'Sales order not found');
    return updated;
  },

  async cancelSalesOrder(id: string) {
    const existing = await salesOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Sales order not found');
    if (existing.status === 'completed' || existing.status === 'cancelled') {
      throw new ApiError('CONFLICT', 'Sales order cannot be cancelled');
    }
    const updated = await salesOrderRepo.updateStatus(id, 'cancelled');
    if (!updated) throw new ApiError('NOT_FOUND', 'Sales order not found');
    return updated;
  },

  async deleteSalesOrder(id: string) {
    const existing = await salesOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Sales order not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft sales orders can be deleted');
    }
    const deleted = await salesOrderRepo.delete(id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'Sales order not found');
    return deleted;
  },
};
