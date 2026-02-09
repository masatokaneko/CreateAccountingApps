import { ApiError, parseAmountToCents, centsToString, negateAmount } from '@accounting/sdk';
import { invoiceRepo } from '../repositories/invoice.repo.js';
import { getClient } from '../db/connection.js';
import type { CreateInvoiceInput, UpdateInvoiceInput } from '../validators/invoice.schema.js';

function computeTotals(lines: CreateInvoiceInput['lines']) {
  let subtotal = 0n;
  for (const line of lines) {
    subtotal += parseAmountToCents(line.amount);
  }
  return {
    subtotal: centsToString(subtotal),
    taxAmount: '0.00',
    total: centsToString(subtotal),
  };
}

export const invoiceService = {
  async createInvoice(input: CreateInvoiceInput, createdBy?: string) {
    const existing = await invoiceRepo.findByNumber(input.invoice_number);
    if (existing) {
      throw new ApiError('CONFLICT', `Invoice number already exists: ${input.invoice_number}`);
    }

    const totals = computeTotals(input.lines);

    const result = await invoiceRepo.create({
      invoice: {
        invoiceNumber: input.invoice_number,
        salesOrderId: input.sales_order_id ?? null,
        customerName: input.customer_name,
        invoiceDate: input.invoice_date,
        dueDate: input.due_date ?? null,
        status: 'draft',
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        total: totals.total,
        journalId: null,
        notes: input.notes ?? null,
        metadata: input.metadata ?? {},
        createdBy: createdBy ?? null,
      },
      lines: input.lines.map((line, index) => ({
        invoiceId: '',
        itemDescription: line.item_description,
        quantity: line.quantity,
        unitPrice: line.unit_price,
        amount: line.amount,
        taxClassId: line.tax_class_id ?? null,
        accountCode: line.account_code,
        sortOrder: line.sort_order ?? index,
      })),
    });

    return result;
  },

  async updateInvoice(id: string, input: UpdateInvoiceInput) {
    const existing = await invoiceRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Invoice not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft invoices can be updated');
    }

    if (input.invoice_number && input.invoice_number !== existing.invoiceNumber) {
      const dup = await invoiceRepo.findByNumber(input.invoice_number);
      if (dup) {
        throw new ApiError('CONFLICT', `Invoice number already exists: ${input.invoice_number}`);
      }
    }

    const lines = input.lines ?? undefined;
    const totals = lines ? computeTotals(lines) : undefined;

    const result = await invoiceRepo.update(id, {
      invoice: {
        ...(input.invoice_number !== undefined && { invoiceNumber: input.invoice_number }),
        ...(input.sales_order_id !== undefined && { salesOrderId: input.sales_order_id ?? null }),
        ...(input.customer_name !== undefined && { customerName: input.customer_name }),
        ...(input.invoice_date !== undefined && { invoiceDate: input.invoice_date }),
        ...(input.due_date !== undefined && { dueDate: input.due_date ?? null }),
        ...(input.notes !== undefined && { notes: input.notes ?? null }),
        ...(input.metadata !== undefined && { metadata: input.metadata }),
        ...(totals && {
          subtotal: totals.subtotal,
          taxAmount: totals.taxAmount,
          total: totals.total,
        }),
      },
      lines: lines
        ? lines.map((line, index) => ({
            invoiceId: id,
            itemDescription: line.item_description,
            quantity: line.quantity,
            unitPrice: line.unit_price,
            amount: line.amount,
            taxClassId: line.tax_class_id ?? null,
            accountCode: line.account_code,
            sortOrder: line.sort_order ?? index,
          }))
        : undefined,
    });

    if (!result) throw new ApiError('NOT_FOUND', 'Invoice not found');
    return result;
  },

  async getInvoice(id: string) {
    const invoice = await invoiceRepo.findById(id);
    if (!invoice) throw new ApiError('NOT_FOUND', 'Invoice not found');
    return invoice;
  },

  async listInvoices(
    filters: Parameters<typeof invoiceRepo.findAll>[0],
    pagination: Parameters<typeof invoiceRepo.findAll>[1],
  ) {
    return invoiceRepo.findAll(filters, pagination);
  },

  async deleteInvoice(id: string) {
    const existing = await invoiceRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Invoice not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft invoices can be deleted');
    }
    const result = await invoiceRepo.delete(id);
    if (!result) throw new ApiError('NOT_FOUND', 'Invoice not found');
    return result;
  },

  async sendInvoice(id: string, createdBy?: string) {
    const existing = await invoiceRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Invoice not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft invoices can be sent');
    }

    // Build journal lines: DR 売掛金(1130) / CR revenue accounts + 仮受消費税
    const journalLines: Array<{ account_code: string; amount: string; description?: string }> = [];

    // DR: 売掛金(1130) = total amount
    journalLines.push({
      account_code: '1130',
      amount: existing.total,
      description: `売掛金 ${existing.invoiceNumber}`,
    });

    // CR: each line's account_code (revenue accounts, default 4100)
    for (const line of existing.lines) {
      journalLines.push({
        account_code: line.accountCode,
        amount: negateAmount(line.amount),
        description: line.itemDescription,
      });
    }

    // CR: 仮受消費税(3510) — only if tax amount > 0
    const taxCents = parseAmountToCents(existing.taxAmount);
    if (taxCents > 0n) {
      journalLines.push({
        account_code: '3510',
        amount: negateAmount(existing.taxAmount),
        description: `仮受消費税 ${existing.invoiceNumber}`,
      });
    }

    const client = getClient();
    const journal = await client.createJournal({
      journal_date: existing.invoiceDate,
      description: `請求書 ${existing.invoiceNumber} 発行`,
      source_type: 'module:invoicing',
      lines: journalLines,
    }, createdBy);

    // Confirm the journal immediately
    await client.confirmJournal(journal.journalId);

    const result = await invoiceRepo.updateStatus(id, 'sent', journal.journalId);
    if (!result) throw new ApiError('NOT_FOUND', 'Invoice not found');

    return { ...result, journal };
  },

  async payInvoice(id: string, createdBy?: string) {
    const existing = await invoiceRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Invoice not found');
    if (existing.status !== 'sent') {
      throw new ApiError('CONFLICT', 'Only sent invoices can be marked as paid');
    }

    // Payment journal: DR 普通預金(1120) / CR 売掛金(1130)
    const client = getClient();
    const journal = await client.createJournal({
      journal_date: new Date().toISOString().slice(0, 10),
      description: `請求書 ${existing.invoiceNumber} 入金`,
      source_type: 'module:invoicing',
      lines: [
        {
          account_code: '1120',
          amount: existing.total,
          description: `普通預金入金 ${existing.invoiceNumber}`,
        },
        {
          account_code: '1130',
          amount: negateAmount(existing.total),
          description: `売掛金消込 ${existing.invoiceNumber}`,
        },
      ],
    }, createdBy);

    await client.confirmJournal(journal.journalId);

    const result = await invoiceRepo.updateStatus(id, 'paid');
    if (!result) throw new ApiError('NOT_FOUND', 'Invoice not found');

    return { ...result, journal };
  },

  async createFromSalesOrder(salesOrderId: string, invoiceNumber: string, createdBy?: string) {
    const client = getClient();
    const soResponse = await client.callModule('sales-orders', 'GET', `/sales-orders/${salesOrderId}`);
    const so = soResponse as any;

    if (!so) {
      throw new ApiError('NOT_FOUND', `Sales order not found: ${salesOrderId}`);
    }

    const input: CreateInvoiceInput = {
      invoice_number: invoiceNumber,
      sales_order_id: salesOrderId,
      customer_name: so.customerName ?? so.customer_name,
      invoice_date: new Date().toISOString().slice(0, 10),
      due_date: null,
      notes: `受注 ${so.soNumber ?? so.so_number} より作成`,
      lines: (so.lines ?? []).map((line: any, index: number) => ({
        item_description: line.itemDescription ?? line.item_description,
        quantity: line.quantity,
        unit_price: line.unitPrice ?? line.unit_price,
        amount: line.amount,
        tax_class_id: line.taxClassId ?? line.tax_class_id ?? null,
        account_code: line.accountCode ?? line.account_code ?? '4100',
        sort_order: line.sortOrder ?? line.sort_order ?? index,
      })),
    };

    return this.createInvoice(input, createdBy);
  },

  async getReceivables(
    pagination: Parameters<typeof invoiceRepo.findReceivables>[0],
  ) {
    return invoiceRepo.findReceivables(pagination);
  },
};
