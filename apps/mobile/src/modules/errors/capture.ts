// The front's one error funnel: errors.capture(err, context). Every error becomes the shared
// AppError (source front), is logged on the device in development, and is sent to the back
// (POST /client-errors), except expected refusals the back has already logged.
import {
  parseErrorCode,
  type AppError,
  type BackErrorCode,
  type FrontErrorCode,
} from '@sagax/shared';
import { ApiError } from '../api/index.ts';

export type CaptureContext = {
  /** Screen (route) where it happened. */
  screen?: string;
  /** What kind of failure, when not an api error (default front.app.caught). */
  code?: FrontErrorCode;
};

type Send = (e: AppError) => Promise<void>;

const MAX_MESSAGE = 300;
const MAX_STACK = 4_000;
const MAX_QUEUE = 20;
const SAME_ERROR_MS = 5_000;
const EMAIL = /[^\s@"']+@[^\s@"']+\.[^\s@"']+/g;

const clean = (text: string, max: number) => text.replace(EMAIL, '[email]').slice(0, max);

export type ErrorsOptions = {
  appVersion: string;
  /** Development build: stacks kept, errors logged on the device. */
  dev: boolean;
  log: (e: AppError) => void;
  now?: () => number;
};

export function createErrors(initial: ErrorsOptions) {
  let options = initial;
  const now = () => (options.now ?? Date.now)();
  let send: Send | null = null;
  const queue: AppError[] = [];
  const lastSeen = new Map<string, number>();
  /** An api failure is captured by the api client first; the screen catching it adds nothing. */
  const captured = new WeakSet<object>();
  let flushing = false;

  function normalize(err: unknown, ctx: CaptureContext): { error: AppError; refused: boolean } {
    const e = err instanceof Error ? err : new Error(String(err));
    let code: FrontErrorCode = ctx.code ?? 'front.app.caught';
    let cause: BackErrorCode | undefined;
    let requestId: string | null = null;
    let refused = false;
    if (err instanceof ApiError) {
      requestId = err.requestId;
      refused = err.refused;
      if (err.code === 'front.api.network' || err.code === 'front.api.bad_response')
        code = err.code;
      else {
        code = 'front.api.http_error';
        cause = err.code;
      }
    }
    const message = err instanceof ApiError ? e.message : `${e.name}: ${e.message}`;
    return {
      refused,
      error: {
        source: 'front',
        module: parseErrorCode(code).module,
        code,
        message: clean(message, MAX_MESSAGE),
        requestId,
        ...(ctx.screen ? { screen: ctx.screen } : {}),
        ...(cause ? { cause } : {}),
        appVersion: options.appVersion,
        ...(options.dev && e.stack ? { stack: clean(e.stack, MAX_STACK) } : {}),
      },
    };
  }

  async function flush() {
    if (!send || flushing) return;
    flushing = true;
    try {
      while (queue.length > 0) {
        const next = queue[0];
        if (!next) break;
        // Offline or refused: keep it for the next report. Never captured again (no loop).
        const ok = await send(next).then(
          () => true,
          () => false,
        );
        if (!ok) break;
        queue.shift();
      }
    } finally {
      flushing = false;
    }
  }

  return {
    capture(err: unknown, ctx: CaptureContext = {}): AppError {
      const { error, refused } = normalize(err, ctx);
      if (typeof err === 'object' && err !== null) {
        if (captured.has(err)) return error;
        captured.add(err);
      }
      if (options.dev || refused) options.log(error);
      if (refused) return error;
      const key = `${error.code}|${error.message}`;
      const seen = lastSeen.get(key);
      if (seen !== undefined && now() - seen < SAME_ERROR_MS) return error;
      lastSeen.set(key, now());
      queue.push(error);
      if (queue.length > MAX_QUEUE) queue.shift();
      void flush();
      return error;
    },
    /** Composition root: app version, dev build, where to log on the device. */
    configure(next: Partial<ErrorsOptions>) {
      options = { ...options, ...next };
    },
    /** Once a player exists (signed in), reports can reach the back. */
    connect(sender: Send) {
      send = sender;
      void flush();
    },
  };
}

export type Errors = ReturnType<typeof createErrors>;
