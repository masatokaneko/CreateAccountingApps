import { sql } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { journalLines, journals, accounts } from '../db/schema/index.js';
import { parseAmountToCents, centsToString } from '../validators/common.schema.js';

export type CashFlowParams = {
  date_from: string;
  date_to: string;
  granularity?: 'daily' | 'monthly';
};

export const cashflowReportRepo = {
  async getCashFlow(params: CashFlowParams) {
    const db = getDb();
    const granularity = params.granularity ?? 'monthly';

    // Opening balance: sum of all cash/bank account lines (account_code LIKE '11%') before date_from
    const openingRows = await db.execute(sql`
      select coalesce(sum(${journalLines.amount}), 0) as opening_balance
      from ${journalLines}
      inner join ${journals} on ${journals.journalId} = ${journalLines.journalId}
      inner join ${accounts} on ${accounts.accountId} = ${journalLines.accountId}
      where ${journals.status} = 'confirmed'
        and ${journals.journalDate} < ${params.date_from}
        and ${accounts.accountCode} like '11%'
    `);
    const openingBalance = parseAmountToCents(String((openingRows as any[])[0]?.opening_balance ?? '0'));

    // Period movements grouped by granularity
    const groupExpr =
      granularity === 'daily'
        ? sql`${journals.journalDate}`
        : sql`to_char(${journals.journalDate}::date, 'YYYY-MM')`;

    const periodRows = await db.execute(sql`
      select
        ${groupExpr} as period_key,
        coalesce(sum(case when ${journalLines.amount} > 0 then ${journalLines.amount} else 0 end), 0) as inflow,
        coalesce(sum(case when ${journalLines.amount} < 0 then abs(${journalLines.amount}) else 0 end), 0) as outflow,
        coalesce(sum(${journalLines.amount}), 0) as net
      from ${journalLines}
      inner join ${journals} on ${journals.journalId} = ${journalLines.journalId}
      inner join ${accounts} on ${accounts.accountId} = ${journalLines.accountId}
      where ${journals.status} = 'confirmed'
        and ${journals.journalDate} >= ${params.date_from}
        and ${journals.journalDate} <= ${params.date_to}
        and ${accounts.accountCode} like '11%'
      group by ${groupExpr}
      order by ${groupExpr}
    `);

    let runningBalance = openingBalance;
    const periods = (periodRows as any[]).map((row) => {
      const inflow = parseAmountToCents(String(row.inflow ?? '0'));
      const outflow = parseAmountToCents(String(row.outflow ?? '0'));
      const net = parseAmountToCents(String(row.net ?? '0'));
      const periodOpening = runningBalance;
      runningBalance += net;

      return {
        period: row.period_key,
        opening_balance: centsToString(periodOpening),
        inflow: centsToString(inflow),
        outflow: centsToString(outflow),
        net: centsToString(net),
        closing_balance: centsToString(runningBalance),
      };
    });

    return {
      report_type: 'cash_flow',
      period: { from: params.date_from, to: params.date_to },
      granularity,
      generated_at: new Date().toISOString(),
      opening_balance: centsToString(openingBalance),
      periods,
      closing_balance: centsToString(runningBalance),
    };
  },
};
