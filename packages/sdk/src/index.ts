// ── Types ──
export type {
  ApiResponse,
  PaginationMeta,
  ApiErrorShape,
  ErrorCode,
  PaginationParams,
  CreateJournalInput,
  JournalResult,
  JournalRef,
  CoreClient,
  AccountingModule,
} from './types.js';

export { defineModule } from './types.js';

// ── Hono Types ──
export type {
  AuthUser,
  AuthType,
  AppVariables,
  AppEnv,
} from './hono-types.js';

// ── Errors ──
export { ApiError, toApiError, statusForError } from './errors.js';

// ── Helpers ──
export { ok, getValidatedBody, getRequestId } from './helpers.js';

// ── Validators ──
export {
  parseAmountToCents,
  centsToString,
  negateAmount,
  isPastOrToday,
  uuidSchema,
  dateSchema,
  fiscalPeriodSchema,
  amountSchema,
  paginationSchema,
} from './validators.js';

// ── Middleware ──
export { validate, requireRole } from './middleware.js';

// ── HTTP Client ──
export { HttpCoreClient } from './http-client.js';
export type { HttpCoreClientConfig } from './http-client.js';
