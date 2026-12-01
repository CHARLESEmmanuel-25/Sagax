import type { AppError } from '@sagax/shared';
import { scrub, scrubText } from './scrub.ts';

export type Level = 'debug' | 'info' | 'warn' | 'error';
export type Attrs = Record<string, unknown>;

type Base = { ts: string; requestId?: string; attrs: Attrs };
export type TraceRecord = Base &
  (
    | { kind: 'log'; level: Level; message: string }
    | { kind: 'span'; name: string; ok: boolean; durationMs: number }
    | { kind: 'error'; errorName: string; message: string; stack?: string; level?: Level }
    | { kind: 'track'; event: string }
  );

/** Where records go. Swap it for Sentry / OpenTelemetry without touching other modules. */
export interface TraceAdapter {
  emit(record: TraceRecord): void;
}

export interface Tracer {
  /** Runs fn and records its duration and outcome. Sync stays sync, async stays async. */
  span<T>(name: string, attrs: Attrs, fn: () => T): T;
  log(level: Level, message: string, attrs?: Attrs): void;
  error(err: unknown, context?: Attrs): void;
  track(event: string, props?: Attrs): void;
  /** An AppError (back or front) as one error record: code, source, module, where it happened. */
  report(e: AppError, level?: 'info' | 'warn' | 'error'): void;
}

export type TracerOptions = {
  adapter: TraceAdapter;
  requestId?: string;
  minLevel?: Level;
  now?: () => number;
};

const LEVELS: Level[] = ['debug', 'info', 'warn', 'error'];
type Payload = TraceRecord extends infer R
  ? R extends TraceRecord
    ? Omit<R, keyof Base>
    : never
  : never;

export function createTracer({
  adapter,
  requestId,
  minLevel = 'info',
  now = () => performance.now(),
}: TracerOptions): Tracer {
  const emit = (payload: Payload, attrs: Attrs = {}) =>
    adapter.emit({
      ts: new Date().toISOString(),
      ...(requestId === undefined ? {} : { requestId }),
      ...payload,
      attrs: scrub(attrs),
    } as TraceRecord);

  return {
    span(name, attrs, fn) {
      const start = now();
      const done = (ok: boolean) =>
        emit({ kind: 'span', name, ok, durationMs: now() - start }, attrs);
      let result;
      try {
        result = fn();
      } catch (err) {
        done(false);
        throw err;
      }
      if (result instanceof Promise) {
        return result.then(
          (value: unknown) => (done(true), value),
          (err: unknown) => {
            done(false);
            throw err;
          },
        ) as typeof result;
      }
      done(true);
      return result;
    },
    log(level, message, attrs) {
      if (LEVELS.indexOf(level) < LEVELS.indexOf(minLevel)) return;
      emit({ kind: 'log', level, message: scrubText(message) }, attrs);
    },
    error(err, context) {
      const e = err instanceof Error ? err : new Error(String(err));
      emit(
        {
          kind: 'error',
          errorName: e.name,
          message: scrubText(e.message),
          ...(e.stack === undefined ? {} : { stack: scrubText(e.stack) }),
        },
        context,
      );
    },
    track(event, props) {
      emit({ kind: 'track', event }, props);
    },
    report(e, level = 'error') {
      if (LEVELS.indexOf(level) < LEVELS.indexOf(minLevel)) return;
      const { message, stack, code, ...context } = e;
      emit(
        {
          kind: 'error',
          level,
          errorName: code,
          message: scrubText(message),
          ...(stack === undefined ? {} : { stack: scrubText(stack) }),
        },
        { ...context, code },
      );
    },
  };
}
