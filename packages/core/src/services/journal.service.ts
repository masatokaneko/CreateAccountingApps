import { ApiError } from '../api/errors.js';
import { getClosedPeriods } from '../config/env.js';
import { journalRepo } from '../repositories/journal.repo.js';
import { accountRepo } from '../repositories/account.repo.js';
import { masterRepo } from '../repositories/master.repo.js';
import { fiscalPeriodRepo } from '../repositories/fiscal-period.repo.js';
import { parseAmountToCents, negateAmount } from '../validators/common.schema.js';
import type { CreateJournalInput, UpdateJournalInput } from '../validators/journal.schema.js';

const MAX_AMOUNT_CENTS = 999999999999999999n;

function deriveFiscalPeriod(journalDate?: string | null): string | null {
  if (!journalDate) return null;
  return journalDate.slice(0, 7);
}

async function ensurePeriodOpen(fiscalPeriod?: string | null, journalDate?: string | null) {
  const period = fiscalPeriod ?? deriveFiscalPeriod(journalDate);
  if (!period) return;
  // Check env var for backward compatibility
  const closed = getClosedPeriods();
  if (closed.includes(period)) {
    throw new ApiError('PERIOD_CLOSED', 'Fiscal period is closed');
  }
  // Also check DB
  const fp = await fiscalPeriodRepo.findByPeriod(period);
  if (fp && fp.isClosed) {
    throw new ApiError('PERIOD_CLOSED', 'Fiscal period is closed');
  }
}

async function resolveAccounts(accountCodes: string[]) {
  const accounts = await accountRepo.findByCodes(accountCodes);
  const map = new Map(accounts.map((a) => [a.accountCode, a]));
  for (const code of accountCodes) {
    const account = map.get(code);
    if (!account) {
      throw new ApiError('VALIDATION_ERROR', `Account code not found: ${code}`);
    }
    if (!account.isActive) {
      throw new ApiError('INACTIVE_ACCOUNT', `Account inactive: ${code}`);
    }
  }
  return map;
}

async function resolveTaxClasses(taxCodes: Array<string | null | undefined>) {
  const unique = Array.from(new Set(taxCodes.filter((code): code is string => Boolean(code))));
  const map = new Map<string, string>();
  for (const code of unique) {
    const taxClass = await masterRepo.findTaxClassByCode(code);
    if (!taxClass) throw new ApiError('VALIDATION_ERROR', `Tax code not found: ${code}`);
    map.set(code, taxClass.taxClassId);
  }
  return map;
}

async function validateCurrencies(currencies: Array<string | null | undefined>) {
  const unique = Array.from(new Set(currencies.filter((code): code is string => Boolean(code))));
  for (const code of unique) {
    const currency = await masterRepo.findCurrencyByCode(code);
    if (!currency) throw new ApiError('VALIDATION_ERROR', `Invalid currency: ${code}`);
  }
}

function validateAmounts(lines: CreateJournalInput['lines']) {
  for (const line of lines) {
    const amount = parseAmountToCents(line.amount);
    if (amount < -MAX_AMOUNT_CENTS || amount > MAX_AMOUNT_CENTS) {
      throw new ApiError('VALIDATION_ERROR', 'Amount out of range');
    }
  }
}

export const journalService = {
  async createJournal(input: CreateJournalInput, createdBy?: string) {
    await ensurePeriodOpen(input.fiscal_period ?? null, input.journal_date);
    validateAmounts(input.lines);

    const accountMap = await resolveAccounts(input.lines.map((line) => line.account_code));
    const taxMap = await resolveTaxClasses(input.lines.map((line) => line.tax_code));
    await validateCurrencies(input.lines.map((line) => line.currency ?? 'JPY'));

    const result = await journalRepo.create({
      journal: {
        journalDate: input.journal_date,
        description: input.description ?? null,
        sourceType: input.source_type ?? null,
        sourceId: input.source_id ?? null,
        status: 'draft',
        fiscalPeriod: input.fiscal_period ?? null,
        createdBy: createdBy ?? null,
        metadata: input.metadata ?? {},
      },
      lines: input.lines.map((line, index) => ({
        journalId: '',
        accountId: accountMap.get(line.account_code)!.accountId,
        lineNo: index + 1,
        amount: line.amount,
        currency: line.currency ?? 'JPY',
        amountInCurrency: null,
        taxClassId: line.tax_code ? taxMap.get(line.tax_code) ?? null : null,
        description: line.description ?? null,
        tags: (line.tags ?? []) as unknown,
        aiSuggested: line.ai_suggested ?? false,
        aiConfidence: line.ai_confidence != null ? String(line.ai_confidence) : null,
        metadata: {},
      })),
    });

    return result;
  },

  async updateJournal(id: string, input: UpdateJournalInput) {
    const existing = await journalRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Journal not found');
    if (existing.status !== 'draft') {
      if (existing.status === 'confirmed') throw new ApiError('ALREADY_CONFIRMED', 'Already confirmed');
      if (existing.status === 'reversed') throw new ApiError('ALREADY_REVERSED', 'Already reversed');
      throw new ApiError('CONFLICT', 'Journal not editable');
    }

    const fiscalPeriod = input.fiscal_period ?? existing.fiscalPeriod ?? deriveFiscalPeriod(input.journal_date) ?? null;
    await ensurePeriodOpen(fiscalPeriod, input.journal_date);
    validateAmounts(input.lines);

    const accountMap = await resolveAccounts(input.lines.map((line) => line.account_code));
    const taxMap = await resolveTaxClasses(input.lines.map((line) => line.tax_code));
    await validateCurrencies(input.lines.map((line) => line.currency ?? 'JPY'));

    const updated = await journalRepo.update(id, {
      journal: {
        journalDate: input.journal_date,
        description: input.description ?? null,
        sourceType: input.source_type ?? null,
        sourceId: input.source_id ?? null,
        fiscalPeriod,
        metadata: input.metadata ?? {},
      },
      lines: input.lines.map((line, index) => ({
        journalId: id,
        accountId: accountMap.get(line.account_code)!.accountId,
        lineNo: index + 1,
        amount: line.amount,
        currency: line.currency ?? 'JPY',
        amountInCurrency: null,
        taxClassId: line.tax_code ? taxMap.get(line.tax_code) ?? null : null,
        description: line.description ?? null,
        tags: (line.tags ?? []) as unknown,
        aiSuggested: line.ai_suggested ?? false,
        aiConfidence: line.ai_confidence != null ? String(line.ai_confidence) : null,
        metadata: {},
      })),
    });

    if (!updated) throw new ApiError('NOT_FOUND', 'Journal not found');
    return updated;
  },

  async confirmJournal(id: string) {
    const existing = await journalRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Journal not found');
    if (existing.status !== 'draft') {
      if (existing.status === 'confirmed') throw new ApiError('ALREADY_CONFIRMED', 'Already confirmed');
      if (existing.status === 'reversed') throw new ApiError('ALREADY_REVERSED', 'Already reversed');
      throw new ApiError('CONFLICT', 'Journal cannot be confirmed');
    }
    await ensurePeriodOpen(existing.fiscalPeriod ?? null, existing.journalDate);
    const updated = await journalRepo.updateStatus(id, 'confirmed');
    if (!updated) throw new ApiError('NOT_FOUND', 'Journal not found');
    return updated;
  },

  async bulkConfirmJournals(ids: string[]) {
    const confirmed: string[] = [];
    const failed: Array<{ journal_id: string; error: { code: string; message?: string } }> = [];

    for (const id of ids) {
      try {
        await this.confirmJournal(id);
        confirmed.push(id);
      } catch (err) {
        if (err instanceof ApiError) {
          failed.push({ journal_id: id, error: { code: err.code, message: err.message } });
        } else {
          failed.push({ journal_id: id, error: { code: 'INTERNAL_ERROR' } });
        }
      }
    }

    return { confirmed, failed };
  },

  async reverseJournal(id: string) {
    const existing = await journalRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Journal not found');
    if (existing.status !== 'confirmed') {
      if (existing.status === 'reversed') throw new ApiError('ALREADY_REVERSED', 'Already reversed');
      throw new ApiError('CONFLICT', 'Journal cannot be reversed');
    }
    await ensurePeriodOpen(existing.fiscalPeriod ?? null, existing.journalDate);

    const reversedLines = existing.lines.map((line, index) => ({
      journalId: '',
      accountId: line.accountId,
      lineNo: index + 1,
      amount: negateAmount(line.amount),
      currency: line.currency,
      amountInCurrency: line.amountInCurrency ? negateAmount(line.amountInCurrency) : null,
      taxClassId: line.taxClassId,
      description: line.description,
      tags: line.tags,
      aiSuggested: false,
      aiConfidence: null,
      metadata: { reversed_from: line.lineId },
    }));

    const reversed = await journalRepo.create({
      journal: {
        journalDate: existing.journalDate,
        description: `取消: ${existing.journalId}`,
        sourceType: existing.sourceType,
        sourceId: existing.sourceId,
        status: 'confirmed',
        fiscalPeriod: existing.fiscalPeriod,
        createdBy: existing.createdBy,
        metadata: { ...(existing.metadata as Record<string, unknown>), reversed_journal_id: existing.journalId },
      },
      lines: reversedLines,
    });

    await journalRepo.updateStatus(existing.journalId, 'reversed');

    return reversed;
  },

  async deleteJournal(id: string) {
    const existing = await journalRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Journal not found');
    if (existing.status !== 'draft') {
      if (existing.status === 'confirmed') throw new ApiError('ALREADY_CONFIRMED', 'Already confirmed');
      if (existing.status === 'reversed') throw new ApiError('ALREADY_REVERSED', 'Already reversed');
      throw new ApiError('CONFLICT', 'Journal cannot be deleted');
    }
    await ensurePeriodOpen(existing.fiscalPeriod ?? null, existing.journalDate);
    const updated = await journalRepo.delete(id);
    if (!updated) throw new ApiError('NOT_FOUND', 'Journal not found');
    return updated;
  },

  async listJournals(filters: Parameters<typeof journalRepo.findAll>[0], pagination: Parameters<typeof journalRepo.findAll>[1]) {
    return journalRepo.findAll(filters, pagination);
  },

  async getJournal(id: string) {
    const journal = await journalRepo.findById(id);
    if (!journal) throw new ApiError('NOT_FOUND', 'Journal not found');
    return journal;
  },
};
