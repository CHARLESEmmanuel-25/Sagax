// Errors of the api client: the back's catalog code when it answered, front.api.* otherwise.
// Every ApiError keeps the x-request-id of its call: the same id is in the back's logs.
import { isErrorCode, type BackErrorCode } from '@sagax/shared';

export type ApiErrorCode = BackErrorCode | 'front.api.network' | 'front.api.bad_response';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** An expected refusal (4xx: anonymous, quota, validation), already logged by the back. */
  get refused() {
    return this.status >= 400 && this.status < 500;
  }
}

/** Old answer format { error: { code } }, until the deployed api function is updated. */
const LEGACY: Record<string, BackErrorCode> = {
  unauthorized: 'back.identity.unauthorized',
  account_required: 'back.identity.account_required',
  premium_required: 'back.entitlements.premium_required',
  quota_exceeded: 'back.entitlements.quota_exceeded',
  invalid_input: 'back.core.invalid_input',
  not_found: 'back.core.route_not_found',
  conflict: 'back.game.session_completed',
  internal: 'back.core.internal',
};

type Body = {
  code?: unknown;
  message?: unknown;
  requestId?: unknown;
  error?: { code?: unknown; message?: unknown };
} | null;

/** Reads { code, message, requestId } (or the old shape); anything unreadable is bad_response. */
export function toApiError(status: number, body: unknown, requestId: string | null): ApiError {
  const b = (typeof body === 'object' ? body : null) as Body;
  const raw = b?.code ?? b?.error?.code;
  const text = b?.message ?? b?.error?.message;
  let code: ApiErrorCode = status >= 500 ? 'back.core.internal' : 'front.api.bad_response';
  if (typeof raw === 'string' && raw.startsWith('back.') && isErrorCode(raw))
    code = raw as BackErrorCode;
  else if (typeof raw === 'string' && LEGACY[raw]) code = LEGACY[raw];
  return new ApiError(
    status,
    code,
    typeof text === 'string' ? text : `HTTP ${status}`,
    typeof b?.requestId === 'string' ? b.requestId : requestId,
  );
}
