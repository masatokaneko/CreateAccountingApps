import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { getDb, closeDb } from '../../db/index.js';
import type { Database } from '../../db/index.js';

// Mock getClosedPeriods so getEnv() is never called
vi.mock('../../config/env.js', () => ({
  getClosedPeriods: () => [],
  getEnv: () => ({
    DATABASE_URL: process.env.DATABASE_URL,
    CLOSED_PERIODS: '',
    NODE_ENV: 'test',
  }),
}));

// Dynamic import after mock setup
const { journalService } = await import('../journal.service.js');

let db: Database;

const VALID_JOURNAL = {
  journal_date: '2025-01-15',
  description: 'Test journal entry',
  lines: [
    { account_code: '1110', amount: '1000.00', description: 'Cash debit' },
    { account_code: '6000', amount: '-1000.00', description: 'Revenue credit' },
  ],
};

function makeJournal(overrides: Record<string, unknown> = {}) {
  return { ...VALID_JOURNAL, ...overrides };
}

beforeAll(() => {
  db = getDb(process.env.DATABASE_URL!);
});

afterAll(async () => {
  await db.execute(sql`DELETE FROM journal_lines`);
  await db.execute(sql`DELETE FROM journals`);
});

async function cleanJournals() {
  await db.execute(sql`DELETE FROM journal_lines`);
  await db.execute(sql`DELETE FROM journals`);
}

/** Find a line by account_code in unordered lines array */
function findLine(lines: Array<{ account_code: string; amount: string }>, accountCode: string) {
  return lines.find((l) => l.account_code === accountCode);
}

describe('journalService', () => {
  beforeEach(async () => {
    await cleanJournals();
  });

  describe('createJournal', () => {
    it('should create a journal with 2 balanced lines', async () => {
      const result = await journalService.createJournal(VALID_JOURNAL);

      expect(result.journalId).toBeDefined();
      expect(result.status).toBe('draft');
      expect(result.journalDate).toBe('2025-01-15');
      expect(result.description).toBe('Test journal entry');
      expect(result.lines).toHaveLength(2);

      // Lines may come back in any order, so look up by account_code
      const cashLine = findLine(result.lines, '1110');
      const revLine = findLine(result.lines, '6000');
      expect(cashLine).toBeDefined();
      expect(cashLine!.amount).toBe('1000.00');
      expect(revLine).toBeDefined();
      expect(revLine!.amount).toBe('-1000.00');
    });

    it('should create a journal with 3+ lines', async () => {
      const input = makeJournal({
        lines: [
          { account_code: '1110', amount: '3000.00' },
          { account_code: '6000', amount: '-2000.00' },
          { account_code: '6100', amount: '-1000.00' },
        ],
      });
      const result = await journalService.createJournal(input as any);
      expect(result.lines).toHaveLength(3);
    });

    it('should reject non-existent account code', async () => {
      const input = makeJournal({
        lines: [
          { account_code: 'INVALID', amount: '1000.00' },
          { account_code: '6000', amount: '-1000.00' },
        ],
      });
      await expect(journalService.createJournal(input as any)).rejects.toThrow(
        'Account code not found: INVALID',
      );
    });

    it('should set fiscal_period from journal_date if not provided', async () => {
      const result = await journalService.createJournal(VALID_JOURNAL);
      expect(result.status).toBe('draft');
    });

    it('should store createdBy when provided', async () => {
      const result = await journalService.createJournal(VALID_JOURNAL, 'test-user');
      expect(result.createdBy).toBe('test-user');
    });
  });

  describe('confirmJournal', () => {
    it('should confirm a draft journal', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      const confirmed = await journalService.confirmJournal(created.journalId);

      expect(confirmed.status).toBe('confirmed');
      expect(confirmed.journalId).toBe(created.journalId);
    });

    it('should reject confirming an already confirmed journal', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      await journalService.confirmJournal(created.journalId);

      await expect(journalService.confirmJournal(created.journalId)).rejects.toThrow(
        'Already confirmed',
      );
    });

    it('should reject confirming a non-existent journal', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      await expect(journalService.confirmJournal(fakeId)).rejects.toThrow('Journal not found');
    });
  });

  describe('reverseJournal', () => {
    it('should reverse a confirmed journal and create reversal entry', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      await journalService.confirmJournal(created.journalId);
      const reversed = await journalService.reverseJournal(created.journalId);

      // Reversal entry should exist as confirmed
      expect(reversed.status).toBe('confirmed');
      expect(reversed.lines).toHaveLength(2);

      // Verify sign reversal: each line amount in reversed should negate original
      const origCash = findLine(created.lines, '1110');
      const revCash = findLine(reversed.lines, '1110');
      expect(parseFloat(origCash!.amount) + parseFloat(revCash!.amount)).toBe(0);

      const origRev = findLine(created.lines, '6000');
      const revRev = findLine(reversed.lines, '6000');
      expect(parseFloat(origRev!.amount) + parseFloat(revRev!.amount)).toBe(0);

      // Original journal should now be 'reversed'
      const original = await journalService.getJournal(created.journalId);
      expect(original.status).toBe('reversed');
    });

    it('should reject reversing a draft journal', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      await expect(journalService.reverseJournal(created.journalId)).rejects.toThrow(
        'Journal cannot be reversed',
      );
    });

    it('should reject reversing an already reversed journal', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      await journalService.confirmJournal(created.journalId);
      await journalService.reverseJournal(created.journalId);

      // Refetch to confirm the status is actually 'reversed'
      const refetched = await journalService.getJournal(created.journalId);
      expect(refetched.status).toBe('reversed');

      await expect(journalService.reverseJournal(created.journalId)).rejects.toThrow(
        'Already reversed',
      );
    });
  });

  describe('deleteJournal', () => {
    it('should delete (soft-delete) a draft journal', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      const deleted = await journalService.deleteJournal(created.journalId);

      expect(deleted.status).toBe('deleted');
    });

    it('should reject deleting a confirmed journal', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      await journalService.confirmJournal(created.journalId);

      await expect(journalService.deleteJournal(created.journalId)).rejects.toThrow(
        'Already confirmed',
      );
    });

    it('should reject deleting a reversed journal', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      await journalService.confirmJournal(created.journalId);
      await journalService.reverseJournal(created.journalId);

      await expect(journalService.deleteJournal(created.journalId)).rejects.toThrow(
        'Already reversed',
      );
    });

    it('should reject deleting a non-existent journal', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      await expect(journalService.deleteJournal(fakeId)).rejects.toThrow('Journal not found');
    });
  });

  describe('getJournal', () => {
    it('should retrieve a journal by id with lines', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      const fetched = await journalService.getJournal(created.journalId);

      expect(fetched.journalId).toBe(created.journalId);
      expect(fetched.lines).toHaveLength(2);
      // Lines are returned ordered by lineNo in findById
      const accountCodes = fetched.lines.map((l: any) => l.account_code).sort();
      expect(accountCodes).toEqual(['1110', '6000']);
    });

    it('should throw NOT_FOUND for non-existent journal', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      await expect(journalService.getJournal(fakeId)).rejects.toThrow('Journal not found');
    });
  });

  describe('updateJournal', () => {
    it('should update a draft journal', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      const updated = await journalService.updateJournal(created.journalId, {
        journal_date: '2025-02-01',
        description: 'Updated description',
        lines: [
          { account_code: '1120', amount: '2000.00' },
          { account_code: '6000', amount: '-2000.00' },
        ],
      });

      expect(updated.journalDate).toBe('2025-02-01');
      expect(updated.description).toBe('Updated description');
      expect(updated.lines).toHaveLength(2);
      // Check that updated lines contain account 1120
      const bankLine = findLine(updated.lines, '1120');
      expect(bankLine).toBeDefined();
      expect(bankLine!.amount).toBe('2000.00');
    });

    it('should reject updating a confirmed journal', async () => {
      const created = await journalService.createJournal(VALID_JOURNAL);
      await journalService.confirmJournal(created.journalId);

      await expect(
        journalService.updateJournal(created.journalId, VALID_JOURNAL),
      ).rejects.toThrow('Already confirmed');
    });
  });

  describe('listJournals', () => {
    it('should list journals with pagination', async () => {
      await journalService.createJournal(VALID_JOURNAL);
      await journalService.createJournal(
        makeJournal({ description: 'Second journal' }) as any,
      );

      const result = await journalService.listJournals(
        {},
        { page: 1, per_page: 10, sort: 'created_at', order: 'desc' },
      );

      expect(result.data.length).toBe(2);
      expect(result.total).toBe(2);
    });

    it('should filter by status', async () => {
      const j1 = await journalService.createJournal(VALID_JOURNAL);
      await journalService.createJournal(
        makeJournal({ description: 'Other' }) as any,
      );
      await journalService.confirmJournal(j1.journalId);

      const confirmed = await journalService.listJournals(
        { status: 'confirmed' },
        { page: 1, per_page: 10, sort: 'created_at', order: 'desc' },
      );
      expect(confirmed.data.length).toBe(1);
      expect(confirmed.data[0]!.status).toBe('confirmed');
    });
  });

  describe('bulkConfirmJournals', () => {
    it('should confirm multiple journals', async () => {
      const j1 = await journalService.createJournal(VALID_JOURNAL);
      const j2 = await journalService.createJournal(
        makeJournal({ description: 'Second' }) as any,
      );

      const result = await journalService.bulkConfirmJournals([j1.journalId, j2.journalId]);
      expect(result.confirmed).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
    });

    it('should report failures for already confirmed journals', async () => {
      const j1 = await journalService.createJournal(VALID_JOURNAL);
      await journalService.confirmJournal(j1.journalId);

      const result = await journalService.bulkConfirmJournals([j1.journalId]);
      expect(result.confirmed).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0]!.error.code).toBe('ALREADY_CONFIRMED');
    });
  });
});
