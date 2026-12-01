// The back's errors: thrown as CodedError (a catalog code from @sagax/shared), turned into the
// shared AppError for the logs and into { code, message, requestId } for the front.
import {
  parseErrorCode,
  statusOf,
  type AppError,
  type BackErrorCode,
  type ErrorResponse,
} from '@sagax/shared';
import { scrubText } from '../modules/tracer/index.ts';

/** An expected error: its message is safe to show to the client. */
export class CodedError extends Error {
  constructor(
    readonly code: BackErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'CodedError';
  }
}

export type ErrorContext = {
  requestId: string;
  route: string;
  appVersion: string;
  /** Development only: keep the stack in the logs. */
  withStack: boolean;
};

/** Any thrown value → AppError. Unknown errors are back.core.internal (our bug). */
export function toAppError(err: unknown, ctx: ErrorContext): AppError {
  const e = err instanceof Error ? err : new Error(String(err));
  const code: BackErrorCode = err instanceof CodedError ? err.code : 'back.core.internal';
  const message = err instanceof CodedError ? e.message : `${e.name}: ${e.message}`;
  return {
    source: 'back',
    module: parseErrorCode(code).module,
    code,
    message: scrubText(message),
    requestId: ctx.requestId,
    route: ctx.route,
    appVersion: ctx.appVersion,
    ...(ctx.withStack && e.stack ? { stack: scrubText(e.stack) } : {}),
  };
}

/** What the front receives: the catalog code, a safe message, the request id. Never a stack. */
export function toErrorResponse(
  err: unknown,
  requestId: string,
): { status: number; body: ErrorResponse } {
  if (err instanceof CodedError) {
    return {
      status: statusOf(err.code),
      body: { code: err.code, message: err.message, requestId },
    };
  }
  return {
    status: 500,
    body: { code: 'back.core.internal', message: 'Internal error', requestId },
  };
}
