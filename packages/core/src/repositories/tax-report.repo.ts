import { sql } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { journalLines, journals, taxClasses, accounts } from '../db/schema/index.js';
import { parseAmountToCents, centsToString } from '../validators/common.schema.js';

export type TaxSummaryParams = {
  fiscal_period?: string;
  date_from?: string;
  date_to?: string;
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

export const taxReportRepo = {
  async getTaxSummary(params: TaxSummaryParams) {
    const db = getDb();

    const range = params.fiscal_period
      ? fiscalPeriodToRange(params.fiscal_period)
      : {
          from: params.date_from ?? new Date().toISOString().slice(0, 10),
          to: params.date_to ?? new Date().toISOString().slice(0, 10),
        };

    // Query journal lines grouped by tax_class with account type info
    const rows = await db.execute(sql`
      select
        ${taxClasses.taxCode} as tax_code,
        ${taxClasses.taxName} as tax_name,
        ${taxClasses.rate} as tax_rate,
        ${accounts.accountType} as account_type,
        coalesce(sum(${journalLines.amount}), 0) as total_amount
      from ${journalLines}
      inner join ${journals} on ${journals.journalId} = ${journalLines.journalId}
      inner join ${taxClasses} on ${taxClasses.taxClassId} = ${journalLines.taxClassId}
      inner join ${accounts} on ${accounts.accountId} = ${journalLines.accountId}
      where ${journals.status} = 'confirmed'
        and ${journals.journalDate} >= ${range.from}
        and ${journals.journalDate} <= ${range.to}
        and ${journalLines.taxClassId} is not null
      group by ${taxClasses.taxCode}, ${taxClasses.taxName}, ${taxClasses.rate}, ${accounts.accountType}
      order by ${taxClasses.taxCode}, ${accounts.accountType}
    `);

    // Classify: expense lines = input tax (仮払消費税), revenue lines = output tax (仮受消費税)
    const taxMap = new Map<
      string,
      {
        tax_code: string;
        tax_name: string;
        tax_rate: string;
        taxable_amount_output: bigint;
        tax_amount_output: bigint;
        taxable_amount_input: bigint;
        tax_amount_input: bigint;
      }
    >();

    for (const row of rows as any[]) {
      const key = row.tax_code as string;
      if (!taxMap.has(key)) {
        taxMap.set(key, {
          tax_code: row.tax_code,
          tax_name: row.tax_name,
          tax_rate: row.tax_rate,
          taxable_amount_output: 0n,
          tax_amount_output: 0n,
          taxable_amount_input: 0n,
          tax_amount_input: 0n,
        });
      }

      const entry = taxMap.get(key)!;
      const totalAmount = parseAmountToCents(String(row.total_amount ?? '0'));
      const rate = parseFloat(row.tax_rate);

      // Calculate tax amount from the total
      // total_amount is the line amount (taxable portion)
      // tax = taxable * rate
      const taxAmount = BigInt(Math.floor(Number(totalAmount) * rate));

      if (row.account_type === 'revenue') {
        // Output tax (売上側 = 仮受消費税): revenue is credit (negative amounts)
        entry.taxable_amount_output += totalAmount < 0n ? -totalAmount : totalAmount;
        entry.tax_amount_output += taxAmount < 0n ? -taxAmount : taxAmount;
      } else if (row.account_type === 'expense') {
        // Input tax (仕入側 = 仮払消費税): expense is debit (positive amounts)
        entry.taxable_amount_input += totalAmount > 0n ? totalAmount : -totalAmount;
        entry.tax_amount_input += taxAmount > 0n ? taxAmount : -taxAmount;
      }
    }

    const items = Array.from(taxMap.values()).map((entry) => ({
      tax_code: entry.tax_code,
      tax_name: entry.tax_name,
      tax_rate: entry.tax_rate,
      output_tax: {
        taxable_amount: centsToString(entry.taxable_amount_output),
        tax_amount: centsToString(entry.tax_amount_output),
      },
      input_tax: {
        taxable_amount: centsToString(entry.taxable_amount_input),
        tax_amount: centsToString(entry.tax_amount_input),
      },
    }));

    // Totals
    let totalOutputTaxable = 0n;
    let totalOutputTax = 0n;
    let totalInputTaxable = 0n;
    let totalInputTax = 0n;

    for (const entry of taxMap.values()) {
      totalOutputTaxable += entry.taxable_amount_output;
      totalOutputTax += entry.tax_amount_output;
      totalInputTaxable += entry.taxable_amount_input;
      totalInputTax += entry.tax_amount_input;
    }

    return {
      report_type: 'tax_summary',
      period: { from: range.from, to: range.to },
      generated_at: new Date().toISOString(),
      items,
      totals: {
        output_tax: {
          taxable_amount: centsToString(totalOutputTaxable),
          tax_amount: centsToString(totalOutputTax),
        },
        input_tax: {
          taxable_amount: centsToString(totalInputTaxable),
          tax_amount: centsToString(totalInputTax),
        },
        net_tax: centsToString(totalOutputTax - totalInputTax),
      },
    };
  },
};
