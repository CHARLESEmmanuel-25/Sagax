// Public API of the tracer module: same interface as the back (span, log, error, track).
export {
  createAppTracer,
  createConsoleAdapter,
  createMemoryAdapter,
  createMemoryTracer,
  noopAdapter,
} from './adapters.ts';
export { createTracer, newRequestId } from './tracer.ts';
export type { Attrs, Level, TraceAdapter, TraceRecord, Tracer, TracerOptions } from './tracer.ts';
