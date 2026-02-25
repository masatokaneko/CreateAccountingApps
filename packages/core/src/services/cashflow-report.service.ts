import { cashflowReportRepo } from '../repositories/cashflow-report.repo.js';
import type { CashFlowParams } from '../repositories/cashflow-report.repo.js';

export const cashflowReportService = {
  async getCashFlow(params: CashFlowParams) {
    return cashflowReportRepo.getCashFlow(params);
  },
};
