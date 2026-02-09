import { dashboardRepo } from '../repositories/dashboard.repo.js';

export const dashboardService = {
  async getSummary(date: string) {
    return dashboardRepo.getSummary(date);
  },

  async getMonthlyTrend(months: number) {
    return dashboardRepo.getMonthlyTrend(months);
  },
};
