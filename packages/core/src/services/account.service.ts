import { ApiError } from '../api/errors.js';
import { accountRepo } from '../repositories/account.repo.js';
import type { CreateAccountInput, UpdateAccountInput } from '../validators/account.schema.js';

const NORMAL_BALANCE: Record<string, string> = {
  asset: 'debit',
  expense: 'debit',
  liability: 'credit',
  revenue: 'credit',
  equity: 'credit',
};

export const accountService = {
  async createAccount(input: CreateAccountInput) {
    const existing = await accountRepo.findByCode(input.account_code);
    if (existing) {
      throw new ApiError('CONFLICT', 'Account code already exists');
    }

    return accountRepo.create({
      accountCode: input.account_code,
      accountName: input.account_name,
      accountType: input.account_type,
      normalBalance: NORMAL_BALANCE[input.account_type] ?? 'debit',
      parentAccountId: input.parent_account_id ?? null,
      metadata: input.metadata ?? {},
      isActive: true,
    });
  },

  async updateAccount(id: string, input: UpdateAccountInput) {
    const current = await accountRepo.findById(id);
    if (!current) throw new ApiError('NOT_FOUND', 'Account not found');

    if (input.account_code && input.account_code !== current.accountCode) {
      const existing = await accountRepo.findByCode(input.account_code);
      if (existing) throw new ApiError('CONFLICT', 'Account code already exists');
    }

    if (input.account_type && input.account_type !== current.accountType) {
      const hasLines = await accountRepo.hasJournalLines(id);
      if (hasLines) {
        throw new ApiError('CONFLICT', 'Account type cannot be changed when used in journals');
      }
    }

    const accountType = input.account_type ?? current.accountType;
    const updated = await accountRepo.update(id, {
      accountCode: input.account_code ?? current.accountCode,
      accountName: input.account_name ?? current.accountName,
      accountType,
      normalBalance: NORMAL_BALANCE[accountType] ?? current.normalBalance,
      parentAccountId: input.parent_account_id ?? current.parentAccountId,
      metadata: input.metadata ?? current.metadata,
    });

    if (!updated) throw new ApiError('NOT_FOUND', 'Account not found');
    return updated;
  },

  async deactivateAccount(id: string) {
    const updated = await accountRepo.deactivate(id);
    if (!updated) throw new ApiError('NOT_FOUND', 'Account not found');
    return updated;
  },

  async activateAccount(id: string) {
    const updated = await accountRepo.activate(id);
    if (!updated) throw new ApiError('NOT_FOUND', 'Account not found');
    return updated;
  },

  async listAccounts(filters: Parameters<typeof accountRepo.findAll>[0]) {
    return accountRepo.findAll(filters);
  },

  async getAccount(id: string) {
    const account = await accountRepo.findById(id);
    if (!account) throw new ApiError('NOT_FOUND', 'Account not found');
    return account;
  },
};
