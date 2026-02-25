import { journalService } from './journal.service.js';
import type { ImportOptions } from '../validators/journal-import.schema.js';

export const journalImportService = {
  async importJournals(
    csvContent: string,
    options: ImportOptions,
    createdBy?: string,
  ): Promise<{ imported: number; failed: Array<{ row: number; error: string }> }> {
    const rows = parseCsvRows(csvContent);
    const startIndex = options.skip_header ? 1 : 0;
    const dataRows = rows.slice(startIndex);

    const groups = groupByJournal(dataRows, startIndex, options.date_format);

    let imported = 0;
    const failed: Array<{ row: number; error: string }> = [];

    for (const group of groups) {
      try {
        await journalService.createJournal(
          {
            journal_date: group.journalDate,
            description: group.description || undefined,
            lines: group.lines,
          },
          createdBy,
        );
        imported++;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        failed.push({ row: group.firstRow, error: message });
      }
    }

    return { imported, failed };
  },
};

type CsvGroup = {
  journalDate: string;
  description: string;
  firstRow: number;
  lines: Array<{
    account_code: string;
    amount: string;
    tax_code?: string | null;
    description?: string;
  }>;
};

function parseCsvRows(content: string): string[][] {
  const lines = content.split('\n');
  return lines
    .map((line) => parseCsvLine(line))
    .filter((fields) => fields.length > 0 && fields.some((f) => f.trim() !== ''));
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        fields.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  fields.push(current);
  return fields;
}

function normalizeDate(dateStr: string, format: string): string {
  if (format === 'YYYY/MM/DD') {
    return dateStr.replace(/\//g, '-');
  }
  return dateStr;
}

function groupByJournal(rows: string[][], startIndex: number, dateFormat: string): CsvGroup[] {
  const groups: CsvGroup[] = [];
  const groupMap = new Map<string, CsvGroup>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const rowNum = startIndex + i + 1; // 1-based row number

    if (row.length < 5) continue;

    const journalDate = normalizeDate(row[0]!.trim(), dateFormat);
    const description = row[1]!.trim();
    const accountCode = row[2]!.trim();
    const amount = row[4]!.trim();
    const taxCode = row.length > 5 ? row[5]!.trim() || null : null;
    const lineDescription = row.length > 6 ? row[6]!.trim() || undefined : undefined;

    const groupKey = `${journalDate}|${description}`;
    let group = groupMap.get(groupKey);
    if (!group) {
      group = {
        journalDate,
        description,
        firstRow: rowNum,
        lines: [],
      };
      groupMap.set(groupKey, group);
      groups.push(group);
    }

    group.lines.push({
      account_code: accountCode,
      amount,
      tax_code: taxCode,
      description: lineDescription,
    });
  }

  return groups;
}
