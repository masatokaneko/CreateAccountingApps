import { ApiError, parseAmountToCents, centsToString, negateAmount } from '@accounting/sdk';
import { purchaseOrderRepo } from '../repositories/purchase-order.repo.js';
import { getClient } from '../db/connection.js';
import type { CreatePurchaseOrderInput, UpdatePurchaseOrderInput } from '../validators/purchase-order.schema.js';

function computeTotals(lines: CreatePurchaseOrderInput['lines']) {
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

const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ['ordered', 'deleted'],
  ordered: ['received', 'cancelled'],
  received: ['completed'],
};

export const purchaseOrderService = {
  async createPurchaseOrder(input: CreatePurchaseOrderInput, createdBy?: string) {
    const existing = await purchaseOrderRepo.findByNumber(input.po_number);
    if (existing) {
      throw new ApiError('CONFLICT', `PO number already exists: ${input.po_number}`);
    }

    const totals = computeTotals(input.lines);

    const result = await purchaseOrderRepo.create({
      po: {
        poNumber: input.po_number,
        supplierName: input.supplier_name,
        orderDate: input.order_date,
        expectedDate: input.expected_date ?? null,
        status: 'draft',
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        total: totals.total,
        notes: input.notes ?? null,
        metadata: input.metadata ?? {},
        createdBy: createdBy ?? null,
      },
      lines: input.lines.map((line, index) => ({
        poId: '',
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

  async updatePurchaseOrder(id: string, input: UpdatePurchaseOrderInput) {
    const existing = await purchaseOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Purchase order not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft purchase orders can be updated');
    }

    if (input.po_number && input.po_number !== existing.poNumber) {
      const dup = await purchaseOrderRepo.findByNumber(input.po_number);
      if (dup) {
        throw new ApiError('CONFLICT', `PO number already exists: ${input.po_number}`);
      }
    }

    const lines = input.lines ?? undefined;
    const totals = lines ? computeTotals(lines) : undefined;

    const result = await purchaseOrderRepo.update(id, {
      po: {
        ...(input.po_number !== undefined && { poNumber: input.po_number }),
        ...(input.supplier_name !== undefined && { supplierName: input.supplier_name }),
        ...(input.order_date !== undefined && { orderDate: input.order_date }),
        ...(input.expected_date !== undefined && { expectedDate: input.expected_date ?? null }),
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
            poId: id,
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

    if (!result) throw new ApiError('NOT_FOUND', 'Purchase order not found');
    return result;
  },

  async getPurchaseOrder(id: string) {
    const po = await purchaseOrderRepo.findById(id);
    if (!po) throw new ApiError('NOT_FOUND', 'Purchase order not found');
    return po;
  },

  async listPurchaseOrders(
    filters: Parameters<typeof purchaseOrderRepo.findAll>[0],
    pagination: Parameters<typeof purchaseOrderRepo.findAll>[1],
  ) {
    return purchaseOrderRepo.findAll(filters, pagination);
  },

  async deletePurchaseOrder(id: string) {
    const existing = await purchaseOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Purchase order not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft purchase orders can be deleted');
    }
    const result = await purchaseOrderRepo.delete(id);
    if (!result) throw new ApiError('NOT_FOUND', 'Purchase order not found');
    return result;
  },

  async orderPurchaseOrder(id: string) {
    const existing = await purchaseOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Purchase order not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft purchase orders can be ordered');
    }
    const result = await purchaseOrderRepo.updateStatus(id, 'ordered');
    if (!result) throw new ApiError('NOT_FOUND', 'Purchase order not found');
    return result;
  },

  async receivePurchaseOrder(id: string, createdBy?: string) {
    const existing = await purchaseOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Purchase order not found');
    if (existing.status !== 'ordered') {
      throw new ApiError('CONFLICT', 'Only ordered purchase orders can be received');
    }

    // Build journal lines: DR expense accounts + 仮払消費税, CR 買掛金
    const journalLines: Array<{ account_code: string; amount: string; description?: string }> = [];

    // DR: each line's account_code
    for (const line of existing.lines) {
      journalLines.push({
        account_code: line.accountCode,
        amount: line.amount,
        description: line.itemDescription,
      });
    }

    // DR: 仮払消費税(1510) — only if tax amount > 0
    const taxCents = parseAmountToCents(existing.taxAmount);
    if (taxCents > 0n) {
      journalLines.push({
        account_code: '1510',
        amount: existing.taxAmount,
        description: `仮払消費税 ${existing.poNumber}`,
      });
    }

    // CR: 買掛金(3110) — total as credit (negative)
    const creditAmount = taxCents > 0n
      ? centsToString(parseAmountToCents(existing.subtotal) + taxCents)
      : existing.subtotal;
    journalLines.push({
      account_code: '3110',
      amount: negateAmount(creditAmount),
      description: `買掛金 ${existing.poNumber}`,
    });

    const client = getClient();
    const journal = await client.createJournal({
      journal_date: existing.orderDate,
      description: `発注 ${existing.poNumber} 検収`,
      source_type: 'module:purchasing',
      lines: journalLines,
    }, createdBy);

    // Confirm the journal immediately
    await client.confirmJournal(journal.journalId);

    const result = await purchaseOrderRepo.updateStatus(id, 'received', journal.journalId);
    if (!result) throw new ApiError('NOT_FOUND', 'Purchase order not found');

    return { ...result, journal };
  },

  async payPurchaseOrder(id: string, createdBy?: string) {
    const existing = await purchaseOrderRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Purchase order not found');
    if (existing.status !== 'received') {
      throw new ApiError('CONFLICT', 'Only received purchase orders can be paid');
    }

    // Payment journal: DR 買掛金(3110) / CR 普通預金(1120)
    const client = getClient();
    const journal = await client.createJournal({
      journal_date: new Date().toISOString().slice(0, 10),
      description: `発注 ${existing.poNumber} 支払`,
      source_type: 'module:purchasing',
      lines: [
        {
          account_code: '3110',
          amount: existing.total,
          description: `買掛金消込 ${existing.poNumber}`,
        },
        {
          account_code: '1120',
          amount: negateAmount(existing.total),
          description: `普通預金支払 ${existing.poNumber}`,
        },
      ],
    }, createdBy);

    await client.confirmJournal(journal.journalId);

    const result = await purchaseOrderRepo.updateStatus(id, 'completed');
    if (!result) throw new ApiError('NOT_FOUND', 'Purchase order not found');

    return { ...result, journal };
  },

  async getPayables(
    pagination: Parameters<typeof purchaseOrderRepo.findPayables>[0],
  ) {
    return purchaseOrderRepo.findPayables(pagination);
  },
};
