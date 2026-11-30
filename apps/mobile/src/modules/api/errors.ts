/** Error codes the back sends, plus `network` when it cannot be reached. */
export type ApiErrorCode =
  | 'unauthorized'
  | 'account_required'
  | 'premium_required'
  | 'quota_exceeded'
  | 'invalid_input'
  | 'not_found'
  | 'conflict'
  | 'internal'
  | 'network';

const KNOWN: readonly string[] = [
  'unauthorized',
  'account_required',
  'premium_required',
  'quota_exceeded',
  'invalid_input',
  'not_found',
  'conflict',
  'network',
];

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Reads `{ error: { code, message } }`; anything else is `internal`. */
export function toApiError(status: number, body: unknown): ApiError {
  const error = (body as { error?: { code?: unknown; message?: unknown } } | null)?.error;
  const code =
    typeof error?.code === 'string' && KNOWN.includes(error.code) ? error.code : 'internal';
  const message = typeof error?.message === 'string' ? error.message : `HTTP ${status}`;
  return new ApiError(status, code as ApiErrorCode, message);
}
