import type { z } from 'zod';
import type { createJournalSchema, updateJournalSchema } from '../validators/journal.schema.js';
import type { createAccountSchema, updateAccountSchema } from '../validators/account.schema.js';
import type { createTaxClassSchema, updateTaxClassSchema } from '../validators/tax-class.schema.js';
import type { loginSchema, changePasswordSchema, createUserSchema, createApiKeySchema } from '../validators/auth.schema.js';
import type {
  trialBalanceQuerySchema,
  profitLossQuerySchema,
  balanceSheetQuerySchema,
  generalLedgerQuerySchema,
} from '../validators/report.schema.js';

export type ApiResponse<T> =
  | { ok: true; data: T; meta?: PaginationMeta }
  | { ok: false; error: ApiError };

export type PaginationMeta = {
  page: number;
  per_page: number;
  total: number;
  request_id: string;
};

export type ApiError = {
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

export type CreateJournalRequest = z.infer<typeof createJournalSchema>;
export type UpdateJournalRequest = z.infer<typeof updateJournalSchema>;
export type CreateAccountRequest = z.infer<typeof createAccountSchema>;
export type UpdateAccountRequest = z.infer<typeof updateAccountSchema>;
export type CreateTaxClassRequest = z.infer<typeof createTaxClassSchema>;
export type UpdateTaxClassRequest = z.infer<typeof updateTaxClassSchema>;
export type LoginRequest = z.infer<typeof loginSchema>;
export type ChangePasswordRequest = z.infer<typeof changePasswordSchema>;
export type CreateUserRequest = z.infer<typeof createUserSchema>;
export type CreateApiKeyRequest = z.infer<typeof createApiKeySchema>;
export type TrialBalanceQueryParams = z.infer<typeof trialBalanceQuerySchema>;
export type ProfitLossQueryParams = z.infer<typeof profitLossQuerySchema>;
export type BalanceSheetQueryParams = z.infer<typeof balanceSheetQuerySchema>;
export type GeneralLedgerQueryParams = z.infer<typeof generalLedgerQuerySchema>;
