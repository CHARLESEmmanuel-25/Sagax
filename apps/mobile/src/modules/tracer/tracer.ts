import { scrub, scrubText } from './scrub.ts';

export type Level = 'debug' | 'info' | 'warn' | 'error';
export type Attrs = Record<string, unknown>;

type Base = { ts: string; requestId?: string; attrs: Attrs };
export type TraceRecord = Base &
  (
    | { kind: 'log'; level: Level; message: string }
    | { kind: 'span'; name: string; ok: boolean; durationMs: number }
    | { kind: 'error'; errorName: string; message: string; stack?: string }
    | { kind: 'track'; event: string }
  );

/** Where records go: console in development; Sentry or a product-analytics tool can plug in later. */
export interface TraceAdapter {
  emit(record: TraceRecord): void;
}

/** Same interface as the back tracer, plus child() to bind a request id. */
export interface Tracer {
  /** Runs fn and records its duration and outcome. Attrs are read when fn ends. */
  span<T>(name: string, attrs: Attrs, fn: () => T): T;
  log(level: Level, message: string, attrs?: Attrs): void;
  error(err: unknown, context?: Attrs): void;
  track(event: string, props?: Attrs): void;
  child(requestId: string): Tracer;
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

export function createTracer(options: TracerOptions): Tracer {
  const { adapter, requestId, minLevel = 'info', now = () => Date.now() } = options;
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
    child(childRequestId) {
      return createTracer({ ...options, requestId: childRequestId });
    },
  };
}

/** Request id sent as x-request-id; the back keeps it in its logs. Not a secret, so Math.random is fine. */
export function newRequestId(): string {
  const hex = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${hex(4)}-${hex(12)}`;
}
