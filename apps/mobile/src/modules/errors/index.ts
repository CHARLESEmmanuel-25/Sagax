// Public API of the errors module: the front's one error funnel. Everything else is private.
import { createErrors } from './capture.ts';

/** errors.capture(err, { screen }) from anywhere; configured and connected by services. */
export const errors = createErrors({ appVersion: 'unknown', dev: false, log: () => undefined });

export { installGlobalHandlers } from './global.ts';
export type { CaptureContext, Errors } from './capture.ts';
