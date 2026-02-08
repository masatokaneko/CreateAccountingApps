import { sql } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { reportRepo } from '../repositories/report.repo.js';
import { ApiError } from '../api/errors.js';

export const reportService = {
  async getTrialBalance(params: Parameters<typeof reportRepo.getTrialBalance>[0]) {
    return reportRepo.getTrialBalance(params);
  },

  async getProfitLoss(params: Parameters<typeof reportRepo.getProfitLoss>[0]) {
    return reportRepo.getProfitLoss(params);
  },

  async getBalanceSheet(params: Parameters<typeof reportRepo.getBalanceSheet>[0]) {
    return reportRepo.getBalanceSheet(params);
  },

  async getGeneralLedger(params: Parameters<typeof reportRepo.getGeneralLedger>[0]) {
    const result = await reportRepo.getGeneralLedger(params);
    if (!result) throw new ApiError('NOT_FOUND', 'Account not found');
    return result;
  },

  async getBalances(params: Parameters<typeof reportRepo.getBalances>[0]) {
    return reportRepo.getBalances(params);
  },

  async getFiscalPeriods() {
    const db = getDb();
    const rows = await db.execute(sql`\n      select distinct fiscal_period from journals\n      where fiscal_period is not null\n      order by fiscal_period\n    `);
    return (rows as any[]).map((row) => row.fiscal_period).filter(Boolean);
  },
};
