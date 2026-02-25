import { ApiError } from '../api/errors.js';
import { fiscalPeriodRepo } from '../repositories/fiscal-period.repo.js';

export const fiscalPeriodService = {
  async listPeriods() {
    return fiscalPeriodRepo.findAll();
  },

  async getPeriod(period: string) {
    const fp = await fiscalPeriodRepo.findByPeriod(period);
    if (!fp) throw new ApiError('NOT_FOUND', `Fiscal period not found: ${period}`);
    return fp;
  },

  async closePeriod(period: string, closedBy?: string) {
    // Ensure the period exists
    await fiscalPeriodRepo.ensureExists(period);

    // Check if already closed
    const fp = await fiscalPeriodRepo.findByPeriod(period);
    if (fp && fp.isClosed) {
      throw new ApiError('CONFLICT', `Period ${period} is already closed`);
    }

    // Check for draft journals
    const draftCount = await fiscalPeriodRepo.countDraftJournals(period);
    if (draftCount > 0) {
      throw new ApiError(
        'PERIOD_HAS_DRAFTS',
        `Cannot close period ${period}: ${draftCount} draft journal(s) remain`,
        { draft_count: draftCount },
      );
    }

    const closed = await fiscalPeriodRepo.closePeriod(period, closedBy);
    if (!closed) throw new ApiError('INTERNAL_ERROR', 'Failed to close period');
    return closed;
  },

  async reopenPeriod(period: string) {
    const fp = await fiscalPeriodRepo.findByPeriod(period);
    if (!fp) throw new ApiError('NOT_FOUND', `Fiscal period not found: ${period}`);
    if (!fp.isClosed) {
      throw new ApiError('CONFLICT', `Period ${period} is not closed`);
    }

    const reopened = await fiscalPeriodRepo.reopenPeriod(period);
    if (!reopened) throw new ApiError('INTERNAL_ERROR', 'Failed to reopen period');
    return reopened;
  },
};
