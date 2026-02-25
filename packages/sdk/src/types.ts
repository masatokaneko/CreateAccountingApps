import type { Hono } from 'hono';
import type { Table } from 'drizzle-orm';
import type { AppEnv } from './hono-types.js';

// ── API Response Types ──

export type ApiResponse<T> =
  | { ok: true; data: T; meta?: PaginationMeta }
  | { ok: false; error: ApiErrorShape };

export type PaginationMeta = {
  page: number;
  per_page: number;
  total: number;
  request_id: string;
};

export type ApiErrorShape = {
  code: ErrorCode;
  message: string;
  details?: unknown;
  request_id: string;
};

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'JOURNAL_IMBALANCED'
  | 'PERIOD_CLOSED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'ALREADY_CONFIRMED'
  | 'ALREADY_REVERSED'
  | 'INACTIVE_ACCOUNT'
  | 'PERIOD_HAS_DRAFTS'
  | 'RATE_LIMITED'
  | 'AI_NOT_CONFIGURED'
  | 'AI_INFERENCE_FAILED'
  | 'INTERNAL_ERROR';

export type PaginationParams = {
  page: number;
  per_page: number;
  sort: string;
  order: 'asc' | 'desc';
};

// ── Journal Types (for CoreClient) ──

export interface CreateJournalInput {
  journal_date: string;
  description?: string;
  source_type?: string;
  source_id?: string;
  fiscal_period?: string;
  lines: Array<{
    account_code: string;
    amount: string;
    tax_code?: string | null;
    currency?: string;
    description?: string;
    tags?: string[];
    ai_suggested?: boolean;
    ai_confidence?: number;
  }>;
  metadata?: Record<string, unknown>;
}

export interface JournalResult {
  journalId: string;
  journalDate: string;
  description: string | null;
  status: string;
  sourceType: string | null;
  createdAt: Date;
  lines: Array<{
    lineId: string;
    accountId: string;
    amount: string;
  }>;
}

export interface JournalRef {
  journalId: string;
  status: string;
}

// ── CoreClient Interface ──

export interface CoreClient {
  /** Create a draft journal entry */
  createJournal(input: CreateJournalInput, createdBy?: string): Promise<JournalResult>;

  /** Confirm a draft journal */
  confirmJournal(id: string): Promise<JournalRef>;

  /** Reverse a confirmed journal */
  reverseJournal(id: string): Promise<JournalRef>;

  /** Call another module's API endpoint (for cross-module communication) */
  callModule<T>(moduleName: string, method: string, path: string, body?: unknown): Promise<T>;

  /** Get the database connection (embedded mode only) */
  getDb(): unknown;
}

// ── AccountingModule Interface ──

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface AccountingModule<TSchema extends Record<string, Table<any>> = Record<string, Table<any>>> {
  /** Unique module name (e.g., 'quotes', 'invoices') */
  name: string;

  /** Semantic version */
  version: string;

  /** Other modules this module depends on (optional) */
  dependencies?: string[];

  /** Hono routes for this module */
  routes: Hono<AppEnv>;

  /** Drizzle table definitions */
  schema?: TSchema;

  /** Called during initialization with the CoreClient */
  initialize(client: CoreClient): void;

  /** Event hooks */
  hooks?: {
    onJournalConfirmed?(journal: JournalRef): Promise<void>;
    onPeriodClosed?(period: string): Promise<void>;
  };
}

/** Helper to define a module with type inference */
export function defineModule<TSchema extends Record<string, Table<any>>>(
  config: AccountingModule<TSchema>,
): AccountingModule<TSchema> {
  return config;
}
