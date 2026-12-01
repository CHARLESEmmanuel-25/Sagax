// Errors nobody caught: thrown JS errors (ErrorUtils) and rejected promises (Hermes tracker).
import type { Errors } from './capture.ts';

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type Globals = {
  ErrorUtils?: { getGlobalHandler(): GlobalHandler; setGlobalHandler(h: GlobalHandler): void };
  HermesInternal?: {
    enablePromiseRejectionTracker?: (options: {
      allRejections: boolean;
      onUnhandled: (id: number, error: unknown) => void;
    }) => void;
  };
};

let installed = false;

export function installGlobalHandlers(errors: Errors) {
  if (installed) return;
  installed = true;
  const g = globalThis as unknown as Globals;
  const previous = g.ErrorUtils?.getGlobalHandler();
  g.ErrorUtils?.setGlobalHandler((error, isFatal) => {
    errors.capture(error, { code: 'front.app.unhandled' });
    // Keep React Native's own behaviour (red screen in development).
    previous?.(error, isFatal);
  });
  g.HermesInternal?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id, error) => errors.capture(error, { code: 'front.app.unhandled_rejection' }),
  });
}
