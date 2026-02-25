import { taxReportRepo } from '../repositories/tax-report.repo.js';
import type { TaxSummaryParams } from '../repositories/tax-report.repo.js';

export const taxReportService = {
  async getTaxSummary(params: TaxSummaryParams) {
    return taxReportRepo.getTaxSummary(params);
  },
};
