import type { Context, Handler } from 'hono';
import { z } from 'zod';
import { parseBody, type AppEnv } from '../../core/http.ts';
import { createProgress, type ProgressDeps } from './service.ts';

const TestDateBody = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => !Number.isNaN(Date.parse(d)), 'invalid date')
    .nullable(),
  testType: z.enum(['company', 'public_exam', 'none']).optional(),
  timezone: z.string().min(1).max(64).optional(),
});

const tz = (c: Context<AppEnv>) => c.req.query('timezone') ?? 'Europe/Paris';

export function createProgressHttp(deps: ProgressDeps) {
  const progress = createProgress(deps);

  const setTestDate: Handler<AppEnv> = async (c) => {
    const body = await parseBody(c.req, TestDateBody);
    return c.json(
      await progress.setTestDate(
        c.get('user').id,
        body.date,
        new Date(),
        body.timezone ?? 'Europe/Paris',
        body.testType,
      ),
    );
  };
  const readiness: Handler<AppEnv> = async (c) =>
    c.json(await progress.readiness(c.get('user').id, new Date(), tz(c)));
  const view: Handler<AppEnv> = async (c) =>
    c.json(await progress.progress(c.get('user'), new Date(), tz(c)));
  const stats: Handler<AppEnv> = async (c) =>
    c.json(await progress.stats(c.get('user'), new Date(), tz(c)));
  const plan: Handler<AppEnv> = async (c) =>
    c.json(await progress.plan(c.get('user'), new Date(), tz(c)));

  return { subscribe: progress.subscribe, setTestDate, readiness, view, stats, plan };
}
