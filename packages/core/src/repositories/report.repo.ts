import { sql } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { accounts, journalLines, journals } from '../db/schema/index.js';
import { parseAmountToCents, centsToString } from '../validators/common.schema.js';

export type TrialBalanceParams = {
  date_to?: string;
  fiscal_period?: string;
  account_type?: string;
  include_zero?: boolean;
};

export type ProfitLossParams = {
  fiscal_period?: string;
  date_from?: string;
  date_to?: string;
};

export type BalanceSheetParams = {
  date: string;
};

export type GeneralLedgerParams = {
  account_code: string;
  date_from: string;
  date_to: string;
};

export type BalancesParams = {
  date?: string;
  fiscal_period?: string;
  account_type?: string;
  account_code?: string;
};

function fiscalPeriodToRange(period: string): { from: string; to: string } {
  const parts = period.split('-');
  const yearStr = parts[0]!;
  const monthStr = parts[1]!;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const from = `${yearStr}-${monthStr.padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0));
  const to = `${lastDay.getUTCFullYear()}-${String(lastDay.getUTCMonth() + 1).padStart(2, '0')}-${String(
    lastDay.getUTCDate(),
  ).padStart(2, '0')}`;
  return { from, to };
}

export const reportRepo = {
  async getTrialBalance(params: TrialBalanceParams) {
    const db = getDb();
    const accountTypeFilter = params.account_type ? sql`and ${accounts.accountType} = ${params.account_type}` : sql``;

    if (params.fiscal_period) {
      const range = fiscalPeriodToRange(params.fiscal_period);

      const openingRows = await db.execute(sql`
        select
          ${accounts.accountId} as account_id,
          coalesce(sum(${journalLines.amount}), 0) as opening_balance
        from ${accounts}
        left join ${journalLines} on ${journalLines.accountId} = ${accounts.accountId}
          and ${journalLines.journalId} in (
            select ${journals.journalId} from ${journals}
            where ${journals.status} = 'confirmed'
              and ${journals.journalDate} < ${range.from}
          )
        where 1=1 ${accountTypeFilter}
        group by ${accounts.accountId}
      `);

      const periodRows = await db.execute(sql`
        select
          ${accounts.accountId} as account_id,
          ${accounts.accountCode} as account_code,
          ${accounts.accountName} as account_name,
          ${accounts.accountType} as account_type,
          coalesce(sum(case when ${journalLines.amount} > 0 then ${journalLines.amount} else 0 end), 0) as debit_total,
          coalesce(sum(case when ${journalLines.amount} < 0 then abs(${journalLines.amount}) else 0 end), 0) as credit_total
        from ${accounts}
        left join ${journalLines} on ${journalLines.accountId} = ${accounts.accountId}
          and ${journalLines.journalId} in (
            select ${journals.journalId} from ${journals}
            where ${journals.status} = 'confirmed'
              and ${journals.journalDate} >= ${range.from}
              and ${journals.journalDate} <= ${range.to}
          )
        where 1=1 ${accountTypeFilter}
        group by ${accounts.accountId}, ${accounts.accountCode}, ${accounts.accountName}, ${accounts.accountType}
        order by ${accounts.accountCode}
      `);

      const openingMap = new Map<string, bigint>();
      for (const row of openingRows) {
        const value = parseAmountToCents(String((row as any).opening_balance ?? '0'));
        openingMap.set(String((row as any).account_id), value);
      }

      const accountsResult = periodRows.map((row: any) => {
        const accountId = String(row.account_id);
        const opening = openingMap.get(accountId) ?? 0n;
        const debit = parseAmountToCents(String(row.debit_total ?? '0'));
        const credit = parseAmountToCents(String(row.credit_total ?? '0'));
        const closing = opening + debit - credit;
        return {
          account_code: row.account_code,
          account_name: row.account_name,
          account_type: row.account_type,
          opening_balance: centsToString(opening),
          debit_total: centsToString(debit),
          credit_total: centsToString(credit),
          closing_balance: centsToString(closing),
        };
      });

      const totals = accountsResult.reduce(
        (acc, row) => {
          acc.debit += parseAmountToCents(row.debit_total);
          acc.credit += parseAmountToCents(row.credit_total);
          return acc;
        },
        { debit: 0n, credit: 0n },
      );

      const filtered = params.include_zero
        ? accountsResult
        : accountsResult.filter((row) => row.closing_balance !== '0.00');

      return {
        report_type: 'trial_balance',
        date_to: range.to,
        generated_at: new Date().toISOString(),
        accounts: filtered,
        totals: {
          debit_total: centsToString(totals.debit),
          credit_total: centsToString(totals.credit),
          is_balanced: totals.debit === totals.credit,
        },
      };
    }

    const dateTo = params.date_to ?? new Date().toISOString().slice(0, 10);
    const rows = await db.execute(sql`
      select
        ${accounts.accountCode} as account_code,
        ${accounts.accountName} as account_name,
        ${accounts.accountType} as account_type,
        coalesce(sum(case when ${journalLines.amount} > 0 then ${journalLines.amount} else 0 end), 0) as debit_total,
        coalesce(sum(case when ${journalLines.amount} < 0 then abs(${journalLines.amount}) else 0 end), 0) as credit_total
      from ${accounts}
      left join ${journalLines} on ${journalLines.accountId} = ${accounts.accountId}
        and ${journalLines.journalId} in (
          select ${journals.journalId} from ${journals}
          where ${journals.status} = 'confirmed'
            and ${journals.journalDate} <= ${dateTo}
        )
      where 1=1 ${accountTypeFilter}
      group by ${accounts.accountId}, ${accounts.accountCode}, ${accounts.accountName}, ${accounts.accountType}
      order by ${accounts.accountCode}
    `);

    const accountsResult = rows.map((row: any) => {
      const debit = parseAmountToCents(String(row.debit_total ?? '0'));
      const credit = parseAmountToCents(String(row.credit_total ?? '0'));
      const closing = debit - credit;
      return {
        account_code: row.account_code,
        account_name: row.account_name,
        account_type: row.account_type,
        opening_balance: '0.00',
        debit_total: centsToString(debit),
        credit_total: centsToString(credit),
        closing_balance: centsToString(closing),
      };
    });

    const totals = accountsResult.reduce(
      (acc, row) => {
        acc.debit += parseAmountToCents(row.debit_total);
        acc.credit += parseAmountToCents(row.credit_total);
        return acc;
      },
      { debit: 0n, credit: 0n },
    );

    const filtered = params.include_zero
      ? accountsResult
      : accountsResult.filter((row) => row.closing_balance !== '0.00');

    return {
      report_type: 'trial_balance',
      date_to: dateTo,
      generated_at: new Date().toISOString(),
      accounts: filtered,
      totals: {
        debit_total: centsToString(totals.debit),
        credit_total: centsToString(totals.credit),
        is_balanced: totals.debit === totals.credit,
      },
    };
  },

  async getProfitLoss(params: ProfitLossParams) {
    const db = getDb();
    const range = params.fiscal_period
      ? fiscalPeriodToRange(params.fiscal_period)
      : {
          from: params.date_from ?? params.date_to ?? new Date().toISOString().slice(0, 10),
          to: params.date_to ?? params.date_from ?? new Date().toISOString().slice(0, 10),
        };

    const rows = await db.execute(sql`
      select
        ${accounts.accountCode} as account_code,
        ${accounts.accountName} as account_name,
        ${accounts.accountType} as account_type,
        coalesce(sum(${journalLines.amount}), 0) as net_amount
      from ${accounts}
      left join ${journalLines} on ${journalLines.accountId} = ${accounts.accountId}
        and ${journalLines.journalId} in (
          select ${journals.journalId} from ${journals}
          where ${journals.status} = 'confirmed'
            and ${journals.journalDate} >= ${range.from}
            and ${journals.journalDate} <= ${range.to}
        )
      where ${accounts.accountType} in ('revenue', 'expense')
      group by ${accounts.accountId}, ${accounts.accountCode}, ${accounts.accountName}, ${accounts.accountType}
      order by ${accounts.accountCode}
    `);

    const revenue: any[] = [];
    const expense: any[] = [];
    let revenueTotal = 0n;
    let expenseTotal = 0n;

    for (const row of rows as any[]) {
      const netAmount = parseAmountToCents(String(row.net_amount ?? '0'));
      if (row.account_type === 'revenue') {
        // Revenue: normal balance is credit (negative), so negate to show positive
        const amount = -netAmount;
        revenueTotal += amount;
        revenue.push({
          account_code: row.account_code,
          account_name: row.account_name,
          amount: centsToString(amount),
        });
      } else {
        // Expense: normal balance is debit (positive), use as-is
        const amount = netAmount;
        expenseTotal += amount;
        expense.push({
          account_code: row.account_code,
          account_name: row.account_name,
          amount: centsToString(amount),
        });
      }
    }

    return {
      period: { from: range.from, to: range.to },
      revenue,
      expense,
      totals: {
        revenue: centsToString(revenueTotal),
        expense: centsToString(expenseTotal),
        net_income: centsToString(revenueTotal - expenseTotal),
      },
    };
  },

  async getBalanceSheet(params: BalanceSheetParams) {
    const db = getDb();
    const rows = await db.execute(sql`
      select
        ${accounts.accountCode} as account_code,
        ${accounts.accountName} as account_name,
        ${accounts.accountType} as account_type,
        coalesce(sum(${journalLines.amount}), 0) as balance
      from ${accounts}
      left join ${journalLines} on ${journalLines.accountId} = ${accounts.accountId}
        and ${journalLines.journalId} in (
          select ${journals.journalId} from ${journals}
          where ${journals.status} = 'confirmed'
            and ${journals.journalDate} <= ${params.date}
        )
      where ${accounts.accountType} in ('asset', 'liability', 'equity')
      group by ${accounts.accountId}, ${accounts.accountCode}, ${accounts.accountName}, ${accounts.accountType}
      order by ${accounts.accountCode}
    `);

    const assets: any[] = [];
    const liabilities: any[] = [];
    const equity: any[] = [];

    let assetTotal = 0n;
    let liabilityTotal = 0n;
    let equityTotal = 0n;

    for (const row of rows as any[]) {
      const rawBalance = parseAmountToCents(String(row.balance ?? '0'));
      // 負債・純資産: normal balance が credit（負）→ 表示用に符号反転して正の値にする
      const displayBalance = row.account_type === 'asset' ? rawBalance : -rawBalance;
      const entry = {
        account_code: row.account_code,
        account_name: row.account_name,
        amount: centsToString(displayBalance),
      };
      if (row.account_type === 'asset') {
        assetTotal += displayBalance;
        assets.push(entry);
      } else if (row.account_type === 'liability') {
        liabilityTotal += displayBalance;
        liabilities.push(entry);
      } else {
        equityTotal += displayBalance;
        equity.push(entry);
      }
    }

    return {
      date: params.date,
      assets,
      liabilities,
      equity,
      totals: {
        assets: centsToString(assetTotal),
        liabilities: centsToString(liabilityTotal),
        equity: centsToString(equityTotal),
      },
    };
  },

  async getGeneralLedger(params: GeneralLedgerParams) {
    const db = getDb();

    const accountRows = await db.execute(sql`
      select ${accounts.accountId} as account_id, ${accounts.accountName} as account_name
      from ${accounts}
      where ${accounts.accountCode} = ${params.account_code}
      limit 1
    `);
    const accountRow = (accountRows as any[])[0];
    if (!accountRow) {
      return null;
    }

    const openingRows = await db.execute(sql`
      select coalesce(sum(${journalLines.amount}), 0) as opening_balance
      from ${journalLines}
      inner join ${journals} on ${journals.journalId} = ${journalLines.journalId}
      where ${journalLines.accountId} = ${accountRow.account_id}
        and ${journals.status} = 'confirmed'
        and ${journals.journalDate} < ${params.date_from}
    `);
    const openingBalance = parseAmountToCents(String((openingRows as any[])[0]?.opening_balance ?? '0'));

    const lines = await db.execute(sql`
      select
        ${journals.journalId} as journal_id,
        ${journals.journalDate} as journal_date,
        ${journals.description} as description,
        ${journalLines.amount} as amount
      from ${journalLines}
      inner join ${journals} on ${journals.journalId} = ${journalLines.journalId}
      where ${journalLines.accountId} = ${accountRow.account_id}
        and ${journals.status} = 'confirmed'
        and ${journals.journalDate} >= ${params.date_from}
        and ${journals.journalDate} <= ${params.date_to}
      order by ${journals.journalDate}, ${journalLines.lineNo}
    `);

    let running = openingBalance;
    const entries = (lines as any[]).map((row) => {
      const amount = parseAmountToCents(String(row.amount ?? '0'));
      running += amount;
      return {
        journal_id: row.journal_id,
        journal_date: row.journal_date,
        description: row.description,
        amount: centsToString(amount),
        balance: centsToString(running),
      };
    });

    return {
      account_code: params.account_code,
      account_name: accountRow.account_name,
      period: { from: params.date_from, to: params.date_to },
      opening_balance: centsToString(openingBalance),
      lines: entries,
      closing_balance: centsToString(running),
    };
  },

  async getBalances(params: BalancesParams) {
    const db = getDb();
    const range = params.fiscal_period ? fiscalPeriodToRange(params.fiscal_period) : null;

    const accountTypeFilter = params.account_type ? sql`and ${accounts.accountType} = ${params.account_type}` : sql``;
    const accountCodeFilter = params.account_code ? sql`and ${accounts.accountCode} = ${params.account_code}` : sql``;

    const dateConditions = range
      ? sql`
          and ${journals.journalDate} >= ${range.from}
          and ${journals.journalDate} <= ${range.to}
        `
      : sql`and ${journals.journalDate} <= ${params.date ?? new Date().toISOString().slice(0, 10)}`;

    const rows = await db.execute(sql`
      select
        ${accounts.accountCode} as account_code,
        ${accounts.accountName} as account_name,
        ${accounts.accountType} as account_type,
        coalesce(sum(${journalLines.amount}), 0) as balance
      from ${accounts}
      left join ${journalLines} on ${journalLines.accountId} = ${accounts.accountId}
        and ${journalLines.journalId} in (
          select ${journals.journalId} from ${journals}
          where ${journals.status} = 'confirmed'
            ${dateConditions}
        )
      where 1=1 ${accountTypeFilter} ${accountCodeFilter}
      group by ${accounts.accountId}, ${accounts.accountCode}, ${accounts.accountName}, ${accounts.accountType}
      order by ${accounts.accountCode}
    `);

    return (rows as any[]).map((row) => {
      const rawBalance = parseAmountToCents(String(row.balance ?? '0'));
      // 負債・純資産・収益: normal balance が credit → 表示用に符号反転
      const displayBalance = ['liability', 'equity', 'revenue'].includes(row.account_type)
        ? -rawBalance
        : rawBalance;
      return {
        account_code: row.account_code,
        account_name: row.account_name,
        account_type: row.account_type,
        balance: centsToString(displayBalance),
      };
    });
  },
};
