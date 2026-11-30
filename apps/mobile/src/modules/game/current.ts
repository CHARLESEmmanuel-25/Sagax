import type { SessionSummary } from '@sagax/shared';
import type { Run } from './run.ts';

/** The finished run and its summary, handed from the session screen to the result screen. */
let current: { run: Run; summary: SessionSummary } | null = null;

export const setFinished = (run: Run, summary: SessionSummary) => {
  current = { run, summary };
};
export const getFinished = () => current;
