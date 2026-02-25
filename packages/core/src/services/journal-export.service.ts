import { and, eq, gte, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { journals, journalLines, accounts, taxClasses } from '../db/schema/index.js';
import type { ExportOptions } from '../validators/journal-import.schema.js';

export const journalExportService = {
  async exportJournals(filters: ExportOptions): Promise<string> {
    const db = getDb();
    const where = [] as Array<ReturnType<typeof and>>;

    if (filters.status) where.push(eq(journals.status, filters.status));
    if (filters.fiscal_period) where.push(eq(journals.fiscalPeriod, filters.fiscal_period));
    if (filters.date_from) where.push(gte(journals.journalDate, filters.date_from));
    if (filters.date_to) where.push(lte(journals.journalDate, filters.date_to));

    const rows = await db
      .select({
        journalDate: journals.journalDate,
        journalDescription: journals.description,
        accountCode: accounts.accountCode,
        accountName: accounts.accountName,
        amount: journalLines.amount,
        taxCode: taxClasses.taxCode,
        lineDescription: journalLines.description,
      })
      .from(journalLines)
      .innerJoin(journals, eq(journals.journalId, journalLines.journalId))
      .innerJoin(accounts, eq(accounts.accountId, journalLines.accountId))
      .leftJoin(taxClasses, eq(taxClasses.taxClassId, journalLines.taxClassId))
      .where(where.length ? and(...where) : undefined)
      .orderBy(journals.journalDate, journals.journalId, journalLines.lineNo);

    const header = 'journal_date,description,account_code,account_name,amount,tax_code,line_description';
    const lines = rows.map((row) => {
      return [
        row.journalDate,
        escapeCsvField(row.journalDescription ?? ''),
        row.accountCode,
        escapeCsvField(row.accountName),
        row.amount,
        row.taxCode ?? '',
        escapeCsvField(row.lineDescription ?? ''),
      ].join(',');
    });

    return [header, ...lines].join('\n');
  },
};

function escapeCsvField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
