import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { getDb } from '../../db/index.js';
import type { Database } from '../../db/index.js';

vi.mock('../../config/env.js', () => ({
  getClosedPeriods: () => [],
  getEnv: () => ({
    DATABASE_URL: process.env.DATABASE_URL,
    CLOSED_PERIODS: '',
    NODE_ENV: 'test',
  }),
}));

const { reportRepo } = await import('../report.repo.js');
const { journalService } = await import('../../services/journal.service.js');

let db: Database;

beforeAll(() => {
  db = getDb();
});

afterAll(async () => {
  await db.execute(sql`DELETE FROM journal_lines`);
  await db.execute(sql`DELETE FROM journals`);
});

async function cleanJournals() {
  await db.execute(sql`DELETE FROM journal_lines`);
  await db.execute(sql`DELETE FROM journals`);
}

async function createConfirmedJournal(
  date: string,
  lines: Array<{ account_code: string; amount: string }>,
  description?: string,
) {
  const created = await journalService.createJournal({
    journal_date: date,
    description: description ?? 'test',
    lines: lines.map((l) => ({ ...l })),
  });
  await journalService.confirmJournal(created.journalId);
  return created;
}

describe('reportRepo', () => {
  beforeEach(async () => {
    await cleanJournals();
  });

  describe('getTrialBalance', () => {
    it('should compute debit_total and credit_total for confirmed journals', async () => {
      await createConfirmedJournal('2025-01-10', [
        { account_code: '1110', amount: '5000.00' },
        { account_code: '6000', amount: '-5000.00' },
      ]);

      const tb = await reportRepo.getTrialBalance({ date_to: '2025-12-31' });

      expect(tb.report_type).toBe('trial_balance');
      expect(tb.totals.is_balanced).toBe(true);

      const cash = tb.accounts.find((a: any) => a.account_code === '1110');
      expect(cash).toBeDefined();
      expect(cash!.debit_total).toBe('5000.00');
      expect(cash!.credit_total).toBe('0.00');
      expect(cash!.closing_balance).toBe('5000.00');

      const revenue = tb.accounts.find((a: any) => a.account_code === '6000');
      expect(revenue).toBeDefined();
      expect(revenue!.debit_total).toBe('0.00');
      expect(revenue!.credit_total).toBe('5000.00');
      expect(revenue!.closing_balance).toBe('-5000.00');
    });

    it('should report is_balanced when debits equal credits', async () => {
      await createConfirmedJournal('2025-01-10', [
        { account_code: '1110', amount: '5000.00' },
        { account_code: '6000', amount: '-5000.00' },
      ]);

      const tb = await reportRepo.getTrialBalance({ date_to: '2025-12-31' });
      expect(tb.totals.is_balanced).toBe(true);
      // debit_total and credit_total in totals should be equal
      expect(tb.totals.debit_total).toBe(tb.totals.credit_total);
    });

    it('should exclude zero-balance accounts by default', async () => {
      await createConfirmedJournal('2025-01-10', [
        { account_code: '1110', amount: '1000.00' },
        { account_code: '6000', amount: '-1000.00' },
      ]);

      const tb = await reportRepo.getTrialBalance({ date_to: '2025-12-31' });
      const zeroAccounts = tb.accounts.filter((a: any) => a.closing_balance === '0.00');
      expect(zeroAccounts).toHaveLength(0);
    });

    it('should include zero-balance accounts when include_zero is true', async () => {
      await createConfirmedJournal('2025-01-10', [
        { account_code: '1110', amount: '1000.00' },
        { account_code: '6000', amount: '-1000.00' },
      ]);

      const tb = await reportRepo.getTrialBalance({ date_to: '2025-12-31', include_zero: true });
      // Should include all seeded accounts, even those with zero balance
      expect(tb.accounts.length).toBeGreaterThan(2);
    });

    it('should compute fiscal_period trial balance with period activity', async () => {
      // Create only February transactions (no prior period data)
      await createConfirmedJournal('2025-02-15', [
        { account_code: '1110', amount: '2000.00' },
        { account_code: '6000', amount: '-2000.00' },
      ]);

      const tb = await reportRepo.getTrialBalance({ fiscal_period: '2025-02' });

      const cash = tb.accounts.find((a: any) => a.account_code === '1110');
      expect(cash).toBeDefined();
      expect(cash!.debit_total).toBe('2000.00');
      expect(cash!.credit_total).toBe('0.00');
    });
  });

  describe('getProfitLoss', () => {
    it('should show revenue as positive and expense as positive', async () => {
      await createConfirmedJournal('2025-03-01', [
        { account_code: '1110', amount: '10000.00' },
        { account_code: '6000', amount: '-10000.00' },
      ]);
      await createConfirmedJournal('2025-03-05', [
        { account_code: '7600', amount: '3000.00' },
        { account_code: '1110', amount: '-3000.00' },
      ]);

      const pl = await reportRepo.getProfitLoss({ fiscal_period: '2025-03' });

      // PL query returns all revenue/expense accounts via LEFT JOIN,
      // so filter to accounts with actual activity
      const activeRevenue = pl.revenue.filter((r: any) => r.amount !== '0.00');
      const activeExpense = pl.expense.filter((e: any) => e.amount !== '0.00');

      expect(activeRevenue).toHaveLength(1);
      expect(activeRevenue[0].account_code).toBe('6000');
      // Revenue: stored as -10000 in DB (credit), negated for display -> 10000
      expect(activeRevenue[0].amount).toBe('10000.00');

      expect(activeExpense).toHaveLength(1);
      expect(activeExpense[0].account_code).toBe('7600');
      // Expense: stored as +3000 in DB (debit), shown as-is
      expect(activeExpense[0].amount).toBe('3000.00');

      expect(pl.totals.revenue).toBe('10000.00');
      expect(pl.totals.expense).toBe('3000.00');
      expect(pl.totals.net_income).toBe('7000.00');
    });

    it('should return zero for periods with no activity', async () => {
      const pl = await reportRepo.getProfitLoss({ fiscal_period: '2025-06' });
      expect(pl.totals.revenue).toBe('0.00');
      expect(pl.totals.expense).toBe('0.00');
      expect(pl.totals.net_income).toBe('0.00');
    });

    it('should compute net_income as revenue minus expense', async () => {
      await createConfirmedJournal('2025-04-01', [
        { account_code: '1110', amount: '8000.00' },
        { account_code: '6000', amount: '-8000.00' },
      ]);
      await createConfirmedJournal('2025-04-10', [
        { account_code: '7600', amount: '5000.00' },
        { account_code: '1110', amount: '-5000.00' },
      ]);

      const pl = await reportRepo.getProfitLoss({ fiscal_period: '2025-04' });
      // net_income = 8000 - 5000 = 3000
      expect(pl.totals.net_income).toBe('3000.00');
    });
  });

  describe('getBalanceSheet', () => {
    it('should show asset as positive and liability/equity negated for display', async () => {
      await createConfirmedJournal('2025-01-01', [
        { account_code: '1110', amount: '50000.00' },
        { account_code: '5000', amount: '-50000.00' },
      ]);
      await createConfirmedJournal('2025-01-05', [
        { account_code: '1110', amount: '20000.00' },
        { account_code: '3600', amount: '-20000.00' },
      ]);

      const bs = await reportRepo.getBalanceSheet({ date: '2025-01-31' });

      const cash = bs.assets.find((a: any) => a.account_code === '1110');
      expect(cash).toBeDefined();
      expect(cash!.amount).toBe('70000.00');

      const capital = bs.equity.find((a: any) => a.account_code === '5000');
      expect(capital).toBeDefined();
      // Equity: stored as -50000 (credit), negated for display -> 50000
      expect(capital!.amount).toBe('50000.00');

      const loan = bs.liabilities.find((a: any) => a.account_code === '3600');
      expect(loan).toBeDefined();
      // Liability: stored as -20000 (credit), negated for display -> 20000
      expect(loan!.amount).toBe('20000.00');

      // Totals should reflect display values
      expect(bs.totals.assets).toBe('70000.00');
      expect(bs.totals.liabilities).toBe('20000.00');
      expect(bs.totals.equity).toBe('50000.00');
    });

    it('should only include BS accounts (asset, liability, equity)', async () => {
      // Revenue account should not appear in BS
      await createConfirmedJournal('2025-01-01', [
        { account_code: '1110', amount: '1000.00' },
        { account_code: '6000', amount: '-1000.00' },
      ]);

      const bs = await reportRepo.getBalanceSheet({ date: '2025-01-31' });
      const allCodes = [
        ...bs.assets.map((a: any) => a.account_code),
        ...bs.liabilities.map((a: any) => a.account_code),
        ...bs.equity.map((a: any) => a.account_code),
      ];
      expect(allCodes).not.toContain('6000');
    });
  });

  describe('getGeneralLedger', () => {
    it('should compute opening_balance + period transactions = closing_balance', async () => {
      // Before period: January transaction
      await createConfirmedJournal('2025-01-10', [
        { account_code: '1110', amount: '10000.00' },
        { account_code: '5000', amount: '-10000.00' },
      ]);
      // In period: February transactions
      await createConfirmedJournal('2025-02-05', [
        { account_code: '1110', amount: '3000.00' },
        { account_code: '6000', amount: '-3000.00' },
      ], 'Feb revenue');
      await createConfirmedJournal('2025-02-15', [
        { account_code: '7600', amount: '1000.00' },
        { account_code: '1110', amount: '-1000.00' },
      ], 'Feb rent');

      const gl = await reportRepo.getGeneralLedger({
        account_code: '1110',
        date_from: '2025-02-01',
        date_to: '2025-02-28',
      });

      expect(gl).not.toBeNull();
      expect(gl!.account_code).toBe('1110');
      // Opening = sum of confirmed entries before Feb 1 = 10000
      expect(gl!.opening_balance).toBe('10000.00');
      // 2 lines in Feb (one +3000, one -1000)
      expect(gl!.lines).toHaveLength(2);

      expect(gl!.lines[0]!.amount).toBe('3000.00');
      expect(gl!.lines[0]!.balance).toBe('13000.00');

      expect(gl!.lines[1]!.amount).toBe('-1000.00');
      expect(gl!.lines[1]!.balance).toBe('12000.00');

      // Closing = opening(10000) + 3000 - 1000 = 12000
      expect(gl!.closing_balance).toBe('12000.00');
    });

    it('should return null for non-existent account', async () => {
      const gl = await reportRepo.getGeneralLedger({
        account_code: 'XXXXX',
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      });
      expect(gl).toBeNull();
    });

    it('should show zero opening balance when no prior transactions', async () => {
      await createConfirmedJournal('2025-03-10', [
        { account_code: '1110', amount: '5000.00' },
        { account_code: '6000', amount: '-5000.00' },
      ]);

      const gl = await reportRepo.getGeneralLedger({
        account_code: '1110',
        date_from: '2025-03-01',
        date_to: '2025-03-31',
      });

      expect(gl!.opening_balance).toBe('0.00');
      expect(gl!.closing_balance).toBe('5000.00');
    });

    it('should return empty lines for periods with no activity', async () => {
      const gl = await reportRepo.getGeneralLedger({
        account_code: '1110',
        date_from: '2025-06-01',
        date_to: '2025-06-30',
      });

      expect(gl).not.toBeNull();
      expect(gl!.lines).toHaveLength(0);
      expect(gl!.opening_balance).toBe('0.00');
      expect(gl!.closing_balance).toBe('0.00');
    });
  });
});
