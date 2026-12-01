// POST /api/client-errors: the front's errors, logged next to the back's with source front.
// Strict format (no extra field can smuggle personal data), size cap, per-player rate limit.
import { isErrorCode, parseErrorCode, type AppError } from '@sagax/shared';
import type { Handler } from 'hono';
import { z } from 'zod';
import { CodedError } from './errors.ts';
import type { AppEnv } from './http.ts';

const MAX_BYTES = 8_192;

const frontCode = (prefix: 'front.' | 'back.') => (c: string) =>
  c.startsWith(prefix) && isErrorCode(c);

const FrontError = z
  .object({
    source: z.literal('front'),
    module: z.string().regex(/^[a-z_]{1,32}$/),
    code: z.string().max(80).refine(frontCode('front.')),
    message: z.string().min(1).max(300),
    requestId: z
      .string()
      .regex(/^[\w-]{1,64}$/)
      .nullable(),
    screen: z.string().max(64).optional(),
    cause: z.string().max(80).refine(frontCode('back.')).optional(),
    appVersion: z.string().min(1).max(32),
    /** Development builds only. */
    stack: z.string().max(4_000).optional(),
  })
  .strict()
  .refine((e) => parseErrorCode(e.code).module === e.module);

const invalid = () => new CodedError('back.core.invalid_input', 'Invalid error report');

export function createClientErrors({
  limit = 30,
  windowMs = 60_000,
  now = () => Date.now(),
}: { limit?: number; windowMs?: number; now?: () => number } = {}) {
  /** Recent reports per player (per function instance: enough to stop a loop). */
  const hits = new Map<string, number[]>();

  const report: Handler<AppEnv> = async (c) => {
    const userId = c.get('user').id;
    const t = now();
    const recent = (hits.get(userId) ?? []).filter((at) => t - at < windowMs);
    if (recent.length >= limit)
      throw new CodedError('back.core.rate_limited', 'Too many error reports');
    hits.set(userId, [...recent, t]);

    const raw = await c.req.text();
    if (raw.length > MAX_BYTES) throw invalid();
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      throw invalid();
    }
    const parsed = FrontError.safeParse(json);
    if (!parsed.success) throw invalid();
    c.get('tracer').report(parsed.data as AppError, 'error');
    return c.body(null, 204);
  };

  return { report };
}
