import { ApiError, parseAmountToCents, centsToString, negateAmount } from '@accounting/sdk';
import { expenseClaimRepo } from '../repositories/expense-claim.repo.js';
import { getClient } from '../db/connection.js';
import type { CreateExpenseClaimInput, UpdateExpenseClaimInput } from '../validators/expense-claim.schema.js';

function computeTotal(lines: CreateExpenseClaimInput['lines']) {
  let total = 0n;
  for (const line of lines) {
    total += parseAmountToCents(line.amount);
  }
  return centsToString(total);
}

export const expenseClaimService = {
  async createExpenseClaim(input: CreateExpenseClaimInput, createdBy?: string) {
    const existing = await expenseClaimRepo.findByNumber(input.claim_number);
    if (existing) {
      throw new ApiError('CONFLICT', `Claim number already exists: ${input.claim_number}`);
    }

    const totalAmount = computeTotal(input.lines);

    const result = await expenseClaimRepo.create({
      claim: {
        claimNumber: input.claim_number,
        claimantName: input.claimant_name,
        claimDate: input.claim_date,
        status: 'draft',
        totalAmount,
        notes: input.notes ?? null,
        metadata: input.metadata ?? {},
        createdBy: createdBy ?? null,
      },
      lines: input.lines.map((line, index) => ({
        claimId: '',
        expenseDate: line.expense_date,
        description: line.description,
        amount: line.amount,
        taxClassId: line.tax_class_id ?? null,
        accountCode: line.account_code,
        documentId: line.document_id ?? null,
        sortOrder: line.sort_order ?? index,
      })),
    });

    return result;
  },

  async updateExpenseClaim(id: string, input: UpdateExpenseClaimInput) {
    const existing = await expenseClaimRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Expense claim not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft expense claims can be updated');
    }

    if (input.claim_number && input.claim_number !== existing.claimNumber) {
      const dup = await expenseClaimRepo.findByNumber(input.claim_number);
      if (dup) {
        throw new ApiError('CONFLICT', `Claim number already exists: ${input.claim_number}`);
      }
    }

    const lines = input.lines ?? undefined;
    const totalAmount = lines ? computeTotal(lines) : undefined;

    const result = await expenseClaimRepo.update(id, {
      claim: {
        ...(input.claim_number !== undefined && { claimNumber: input.claim_number }),
        ...(input.claimant_name !== undefined && { claimantName: input.claimant_name }),
        ...(input.claim_date !== undefined && { claimDate: input.claim_date }),
        ...(input.notes !== undefined && { notes: input.notes ?? null }),
        ...(input.metadata !== undefined && { metadata: input.metadata }),
        ...(totalAmount !== undefined && { totalAmount }),
      },
      lines: lines
        ? lines.map((line, index) => ({
            claimId: id,
            expenseDate: line.expense_date,
            description: line.description,
            amount: line.amount,
            taxClassId: line.tax_class_id ?? null,
            accountCode: line.account_code,
            documentId: line.document_id ?? null,
            sortOrder: line.sort_order ?? index,
          }))
        : undefined,
    });

    if (!result) throw new ApiError('NOT_FOUND', 'Expense claim not found');
    return result;
  },

  async getExpenseClaim(id: string) {
    const claim = await expenseClaimRepo.findById(id);
    if (!claim) throw new ApiError('NOT_FOUND', 'Expense claim not found');
    return claim;
  },

  async listExpenseClaims(
    filters: Parameters<typeof expenseClaimRepo.findAll>[0],
    pagination: Parameters<typeof expenseClaimRepo.findAll>[1],
  ) {
    return expenseClaimRepo.findAll(filters, pagination);
  },

  async deleteExpenseClaim(id: string) {
    const existing = await expenseClaimRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Expense claim not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft expense claims can be deleted');
    }
    const result = await expenseClaimRepo.delete(id);
    if (!result) throw new ApiError('NOT_FOUND', 'Expense claim not found');
    return result;
  },

  async submitExpenseClaim(id: string) {
    const existing = await expenseClaimRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Expense claim not found');
    if (existing.status !== 'draft') {
      throw new ApiError('CONFLICT', 'Only draft expense claims can be submitted');
    }
    const result = await expenseClaimRepo.updateStatus(id, 'submitted');
    if (!result) throw new ApiError('NOT_FOUND', 'Expense claim not found');
    return result;
  },

  async approveExpenseClaim(id: string, createdBy?: string) {
    const existing = await expenseClaimRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Expense claim not found');
    if (existing.status !== 'submitted') {
      throw new ApiError('CONFLICT', 'Only submitted expense claims can be approved');
    }

    // Build journal lines: DR expense accounts + 仮払消費税, CR 未払金
    const journalLines: Array<{ account_code: string; amount: string; description?: string }> = [];

    // DR: each line's account_code
    for (const line of existing.lines) {
      journalLines.push({
        account_code: line.accountCode,
        amount: line.amount,
        description: line.description,
      });
    }

    // CR: 未払金(3120) — total as credit (negative)
    journalLines.push({
      account_code: '3120',
      amount: negateAmount(existing.totalAmount),
      description: `未払金 ${existing.claimNumber}`,
    });

    const client = getClient();
    const journal = await client.createJournal({
      journal_date: existing.claimDate,
      description: `経費精算 ${existing.claimNumber} 承認`,
      source_type: 'module:expense',
      lines: journalLines,
    }, createdBy);

    await client.confirmJournal(journal.journalId);

    const result = await expenseClaimRepo.updateStatus(id, 'approved', journal.journalId);
    if (!result) throw new ApiError('NOT_FOUND', 'Expense claim not found');

    return { ...result, journal };
  },

  async reimburseExpenseClaim(id: string, createdBy?: string) {
    const existing = await expenseClaimRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Expense claim not found');
    if (existing.status !== 'approved') {
      throw new ApiError('CONFLICT', 'Only approved expense claims can be reimbursed');
    }

    // Payment journal: DR 未払金(3120) / CR 普通預金(1120)
    const client = getClient();
    const journal = await client.createJournal({
      journal_date: new Date().toISOString().slice(0, 10),
      description: `経費精算 ${existing.claimNumber} 精算`,
      source_type: 'module:expense',
      lines: [
        {
          account_code: '3120',
          amount: existing.totalAmount,
          description: `未払金消込 ${existing.claimNumber}`,
        },
        {
          account_code: '1120',
          amount: negateAmount(existing.totalAmount),
          description: `普通預金支払 ${existing.claimNumber}`,
        },
      ],
    }, createdBy);

    await client.confirmJournal(journal.journalId);

    const result = await expenseClaimRepo.updateStatus(id, 'reimbursed');
    if (!result) throw new ApiError('NOT_FOUND', 'Expense claim not found');

    return { ...result, journal };
  },
};
