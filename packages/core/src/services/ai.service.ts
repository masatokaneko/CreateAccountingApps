import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { aiRepo } from '../repositories/ai.repo.js';
import { accountRepo } from '../repositories/account.repo.js';
import { documentRepo } from '../repositories/document.repo.js';
import { ApiError } from '../api/errors.js';
import { getEnv } from '../config/env.js';

export type FlatTransactionParams = {
  date_from?: string;
  date_to?: string;
  account_code?: string;
  limit?: number;
};

export type LlmViewParams = {
  date_from?: string;
  date_to?: string;
  limit?: number;
};

export type JournalSuggestionLine = {
  account_code: string;
  account_name: string;
  debit_amount: number;
  credit_amount: number;
  description: string;
};

export type JournalSuggestion = {
  lines: JournalSuggestionLine[];
  confidence: number;
  reasoning: string;
};

const journalSuggestionSchema = z.object({
  lines: z.array(
    z.object({
      account_code: z.string().describe('The account code from the provided dictionary'),
      account_name: z.string().describe('The account name from the provided dictionary'),
      debit_amount: z.number().describe('Debit amount (0 if credit side)'),
      credit_amount: z.number().describe('Credit amount (0 if debit side)'),
      description: z.string().describe('Line description'),
    }),
  ),
  confidence: z.number().min(0).max(1).describe('Confidence score between 0 and 1'),
  reasoning: z.string().describe('Brief explanation of the suggested journal entry'),
});

async function getAiModel() {
  const env = getEnv();

  if (env.AI_PROVIDER === 'none') {
    throw new ApiError('AI_NOT_CONFIGURED', 'AI provider is set to none');
  }

  if (env.AI_PROVIDER === 'anthropic') {
    if (!env.ANTHROPIC_API_KEY) {
      throw new ApiError('AI_NOT_CONFIGURED', 'ANTHROPIC_API_KEY is not set. Please configure it in .env');
    }
    const { anthropic } = await import('@ai-sdk/anthropic');
    return anthropic(env.AI_MODEL);
  }

  throw new ApiError('AI_NOT_CONFIGURED', `Unsupported AI provider: ${env.AI_PROVIDER}`);
}

export const aiService = {
  async suggestJournalFromDescription(description: string): Promise<JournalSuggestion | { status: string; message: string }> {
    let model;
    try {
      model = await getAiModel();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'AI_NOT_CONFIGURED') {
        return { status: 'ai_not_configured', message: err.message };
      }
      throw err;
    }

    const { generateObject } = await import('ai');

    const accountDict = await this.getAccountDictionary();

    const accountListText = accountDict
      .map((a) => `${a.account_code}: ${a.account_name} (${a.account_type})`)
      .join('\n');

    try {
      const result = await generateObject({
        model,
        schema: journalSuggestionSchema,
        prompt: `You are an expert Japanese bookkeeper. Given the following transaction description, suggest the appropriate double-entry journal entry.

## Available Accounts
${accountListText}

## Transaction Description
${description}

## Instructions
- Use ONLY account codes from the list above.
- The total debit_amount must equal the total credit_amount (balanced entry).
- Set confidence between 0 and 1 based on how certain you are.
- Provide reasoning in Japanese.
- For each line, set either debit_amount or credit_amount to a positive number and the other to 0.`,
      });

      return result.object;
    } catch (err) {
      throw new ApiError('AI_INFERENCE_FAILED', `AI inference failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  },

  async suggestJournal(documentId: string) {
    const document = await documentRepo.findById(documentId);
    if (!document) throw new ApiError('NOT_FOUND', 'Document not found');

    const rawText = (document as any).rawText;
    if (rawText) {
      try {
        return await this.suggestJournalFromDescription(rawText);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'AI_NOT_CONFIGURED') {
          return {
            document_id: documentId,
            status: 'ai_not_configured',
            suggestions: [],
            message: err.message,
          };
        }
        throw err;
      }
    }

    return {
      document_id: documentId,
      status: 'no_text',
      suggestions: [],
      message: 'Document has no extracted text for AI analysis.',
    };
  },

  async getAccountDictionary() {
    const accounts = await accountRepo.findAll({ flat: true, is_active: true });
    return accounts.map((account) => ({
      account_code: account.accountCode,
      account_name: account.accountName,
      account_type: account.accountType,
    }));
  },

  async getFlatTransactions(params: FlatTransactionParams = {}) {
    const db = getDb();
    const limit = params.limit ?? 200;

    const rows = await db.execute(sql`
      select * from v_ai_safe_transactions
      where 1=1
        ${params.date_from ? sql`and journal_date >= ${params.date_from}` : sql``}
        ${params.date_to ? sql`and journal_date <= ${params.date_to}` : sql``}
        ${params.account_code ? sql`and account_code = ${params.account_code}` : sql``}
      order by journal_date desc
      limit ${limit}
    `);

    return rows as any[];
  },

  async getLlmView(params: LlmViewParams = {}) {
    const db = getDb();
    const limit = params.limit ?? 200;

    const rows = await db.execute(sql`
      select * from v_ai_safe_transactions
      where 1=1
        ${params.date_from ? sql`and journal_date >= ${params.date_from}` : sql``}
        ${params.date_to ? sql`and journal_date <= ${params.date_to}` : sql``}
      order by journal_date desc
      limit ${limit}
    `);

    return rows as any[];
  },

  async listAnnotations(filters: Parameters<typeof aiRepo.findAnnotations>[0]) {
    return aiRepo.findAnnotations(filters);
  },
};
