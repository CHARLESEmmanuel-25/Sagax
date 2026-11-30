const STATUS = {
  invalid_input: 400,
  unauthorized: 401,
  forbidden: 403,
  account_required: 403,
  premium_required: 403,
  not_found: 404,
  conflict: 409,
  quota_exceeded: 403,
  invalid_config: 500,
} as const;

export type ErrorCode = keyof typeof STATUS;

/** An expected error: its message is safe to show to the client. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export type ErrorBody = { error: { code: string; message: string } };

export function toErrorResponse(err: unknown): { status: number; body: ErrorBody } {
  if (err instanceof AppError) {
    return { status: STATUS[err.code], body: { error: { code: err.code, message: err.message } } };
  }
  return { status: 500, body: { error: { code: 'internal', message: 'Internal error' } } };
}
