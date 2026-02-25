import { sql } from 'drizzle-orm';
import { getDb } from '../db/connection.js';

export type DashboardSummary = {
  cash_balance: string;
  accounts_receivable: string;
  accounts_payable: string;
  monthly_revenue: string;
  monthly_expense: string;
  monthly_profit: string;
};

export type MonthlyTrendItem = {
  period: string;
  revenue: string;
  expense: string;
  profit: string;
};

export const dashboardRepo = {
  async getSummary(date: string): Promise<DashboardSummary> {
    const db = getDb() as any;
    const fiscalPeriod = date.slice(0, 7);

    // Cash balance: sum of all '11%' accounts up to date
    const cashResult = await db.execute(sql`
      SELECT COALESCE(SUM(jl.amount), 0)::text AS total
      FROM journal_lines jl
      INNER JOIN journals j ON j.journal_id = jl.journal_id
        AND j.journal_date <= ${date}
        AND j.status = 'confirmed'
      INNER JOIN accounts a ON a.account_id = jl.account_id
      WHERE a.account_code LIKE '11%'
    `);
    const cashBalance = cashResult[0]?.total ?? '0';

    // Accounts receivable: account_code = '1130'
    const arResult = await db.execute(sql`
      SELECT COALESCE(SUM(jl.amount), 0)::text AS total
      FROM journal_lines jl
      INNER JOIN journals j ON j.journal_id = jl.journal_id
        AND j.journal_date <= ${date}
        AND j.status = 'confirmed'
      INNER JOIN accounts a ON a.account_id = jl.account_id
      WHERE a.account_code = '1130'
    `);
    const accountsReceivable = arResult[0]?.total ?? '0';

    // Accounts payable: account_code = '3110'
    const apResult = await db.execute(sql`
      SELECT COALESCE(SUM(jl.amount), 0)::text AS total
      FROM journal_lines jl
      INNER JOIN journals j ON j.journal_id = jl.journal_id
        AND j.journal_date <= ${date}
        AND j.status = 'confirmed'
      INNER JOIN accounts a ON a.account_id = jl.account_id
      WHERE a.account_code = '3110'
    `);
    const accountsPayable = apResult[0]?.total ?? '0';

    // Monthly revenue (account_type = 'revenue' for the fiscal period)
    const revenueResult = await db.execute(sql`
      SELECT COALESCE(SUM(jl.amount), 0)::text AS total
      FROM journal_lines jl
      INNER JOIN journals j ON j.journal_id = jl.journal_id
        AND j.fiscal_period = ${fiscalPeriod}
        AND j.status = 'confirmed'
      INNER JOIN accounts a ON a.account_id = jl.account_id
        AND a.account_type = 'revenue'
    `);
    const monthlyRevenue = revenueResult[0]?.total ?? '0';

    // Monthly expense
    const expenseResult = await db.execute(sql`
      SELECT COALESCE(SUM(jl.amount), 0)::text AS total
      FROM journal_lines jl
      INNER JOIN journals j ON j.journal_id = jl.journal_id
        AND j.fiscal_period = ${fiscalPeriod}
        AND j.status = 'confirmed'
      INNER JOIN accounts a ON a.account_id = jl.account_id
        AND a.account_type = 'expense'
    `);
    const monthlyExpense = expenseResult[0]?.total ?? '0';

    // Profit = -(revenue) - expense  (revenue is negative in signed model)
    const revenueCents = BigInt(Math.round(parseFloat(monthlyRevenue) * 100));
    const expenseCents = BigInt(Math.round(parseFloat(monthlyExpense) * 100));
    const profitCents = -revenueCents - expenseCents;

    return {
      cash_balance: cashBalance,
      accounts_receivable: accountsReceivable,
      accounts_payable: accountsPayable,
      monthly_revenue: formatCents(-revenueCents), // Show as positive
      monthly_expense: monthlyExpense,
      monthly_profit: formatCents(profitCents),
    };
  },

  async getMonthlyTrend(months: number): Promise<MonthlyTrendItem[]> {
    const db = getDb() as any;
    const periods = generatePastPeriods(months);

    const results: MonthlyTrendItem[] = [];

    for (const period of periods) {
      const revenueResult = await db.execute(sql`
        SELECT COALESCE(SUM(jl.amount), 0)::text AS total
        FROM journal_lines jl
        INNER JOIN journals j ON j.journal_id = jl.journal_id
          AND j.fiscal_period = ${period}
          AND j.status = 'confirmed'
        INNER JOIN accounts a ON a.account_id = jl.account_id
          AND a.account_type = 'revenue'
      `);

      const expenseResult = await db.execute(sql`
        SELECT COALESCE(SUM(jl.amount), 0)::text AS total
        FROM journal_lines jl
        INNER JOIN journals j ON j.journal_id = jl.journal_id
          AND j.fiscal_period = ${period}
          AND j.status = 'confirmed'
        INNER JOIN accounts a ON a.account_id = jl.account_id
          AND a.account_type = 'expense'
      `);

      const revenueCents = BigInt(Math.round(parseFloat(revenueResult[0]?.total ?? '0') * 100));
      const expenseCents = BigInt(Math.round(parseFloat(expenseResult[0]?.total ?? '0') * 100));
      const profitCents = -revenueCents - expenseCents;

      results.push({
        period,
        revenue: formatCents(-revenueCents),
        expense: formatCents(expenseCents),
        profit: formatCents(profitCents),
      });
    }

    return results;
  },
};

function formatCents(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const intPart = abs / 100n;
  const frac = abs % 100n;
  const str = `${intPart.toString()}.${frac.toString().padStart(2, '0')}`;
  return negative ? `-${str}` : str;
}

function generatePastPeriods(months: number): string[] {
  const periods: string[] = [];
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;

  for (let i = 0; i < months; i++) {
    periods.unshift(`${year}-${String(month).padStart(2, '0')}`);
    month--;
    if (month === 0) {
      month = 12;
      year--;
    }
  }

  return periods;
}
