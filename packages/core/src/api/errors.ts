import type { ApiError as ApiErrorShape, ErrorCode } from '../types/api.js';

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  JOURNAL_IMBALANCED: 400,
  PERIOD_CLOSED: 409,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  ALREADY_CONFIRMED: 409,
  ALREADY_REVERSED: 409,
  INACTIVE_ACCOUNT: 409,
  PERIOD_HAS_DRAFTS: 409,
  RATE_LIMITED: 429,
  AI_NOT_CONFIGURED: 503,
  AI_INFERENCE_FAILED: 502,
  INTERNAL_ERROR: 500,
};

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown, status?: number) {
    super(message);
    this.code = code;
    this.status = status ?? STATUS_BY_CODE[code];
    this.details = details;
  }

  toResponse(requestId: string): ApiErrorShape {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
      request_id: requestId,
    };
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof Error) {
    console.error('[InternalError]', err.message, err.stack);
    return new ApiError('INTERNAL_ERROR', 'An internal error occurred');
  }
  console.error('[InternalError]', err);
  return new ApiError('INTERNAL_ERROR', 'An internal error occurred');
}

export function statusForError(err: ApiError): number {
  return err.status;
}
