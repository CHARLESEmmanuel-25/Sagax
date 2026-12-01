import type { AppError } from '@sagax/shared';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/index.ts';
import { createErrors } from './capture.ts';

function setup(options: { dev?: boolean; failSend?: boolean } = {}) {
  const sent: AppError[] = [];
  const logged: AppError[] = [];
  let failing = options.failSend ?? false;
  let t = 0;
  const errors = createErrors({
    appVersion: '0.1.0',
    dev: options.dev ?? false,
    now: () => (t += 10_000),
    log: (e) => logged.push(e),
  });
  errors.connect(async (e) => {
    if (failing) throw new Error('offline');
    sent.push(e);
  });
  return { errors, sent, logged, recover: () => (failing = false) };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('errors.capture: one funnel for every front error', () => {
  it('a crash becomes an AppError with source front, sent to the back', async () => {
    const { errors, sent } = setup();
    errors.capture(new TypeError('x is undefined'), {
      screen: 'session',
      code: 'front.app.render',
    });
    await flush();
    expect(sent).toEqual([
      {
        source: 'front',
        module: 'app',
        code: 'front.app.render',
        message: 'TypeError: x is undefined',
        requestId: null,
        screen: 'session',
        appVersion: '0.1.0',
      },
    ]);
  });

  it('an api failure keeps the back code and the request id of the call', async () => {
    const { errors, sent } = setup();
    errors.capture(new ApiError(500, 'back.core.internal', 'Internal error', 'req-7'), {
      screen: 'session',
    });
    await flush();
    expect(sent[0]).toMatchObject({
      source: 'front',
      module: 'api',
      code: 'front.api.http_error',
      cause: 'back.core.internal',
      requestId: 'req-7',
    });
  });

  it('an expected refusal (4xx) stays local: the back logged it already, same request id', async () => {
    const { errors, sent, logged } = setup();
    errors.capture(new ApiError(403, 'back.identity.account_required', 'x', 'req-1'));
    await flush();
    expect(sent).toEqual([]);
    expect(logged).toHaveLength(1);
  });

  it('stack in development only; e-mails masked; message cut to the back limit', async () => {
    const dev = setup({ dev: true });
    dev.errors.capture(new Error(`mail jo@ex.fr ${'x'.repeat(400)}`));
    await flush();
    expect(dev.sent[0]?.stack).toContain('Error');
    expect(dev.sent[0]?.message).toContain('[email]');
    expect(dev.sent[0]?.message.length).toBeLessThanOrEqual(300);
    const prod = setup();
    prod.errors.capture(new Error('boom'));
    await flush();
    expect(prod.sent[0]).not.toHaveProperty('stack');
  });

  it('offline: kept and sent with the next report', async () => {
    const { errors, sent, recover } = setup({ failSend: true });
    errors.capture(new ApiError(0, 'front.api.network', 'down', 'req-a'));
    await flush();
    expect(sent).toEqual([]);
    recover();
    errors.capture(new Error('later'));
    await flush();
    expect(sent.map((e) => e.code)).toEqual(['front.api.network', 'front.app.caught']);
  });

  it('the same error object is captured once (api client, then the screen)', async () => {
    const { errors, sent } = setup();
    const err = new ApiError(500, 'back.core.internal', 'x', 'req-3');
    errors.capture(err);
    errors.capture(err, { screen: 'home' });
    await flush();
    expect(sent).toHaveLength(1);
  });

  it('the same error in a loop is sent once per 5 s', async () => {
    const sent: AppError[] = [];
    let t = 0;
    const errors = createErrors({
      appVersion: '1',
      dev: false,
      now: () => t,
      log: () => undefined,
    });
    errors.connect(async (e) => {
      sent.push(e);
    });
    for (let i = 0; i < 5; i++) errors.capture(new Error('same'));
    t = 6_000;
    errors.capture(new Error('same'));
    await flush();
    expect(sent).toHaveLength(2);
  });

  it('not connected yet (before sign-in): kept until connected', async () => {
    const sent: AppError[] = [];
    const errors = createErrors({ appVersion: '1', dev: false, log: () => undefined });
    errors.capture(new Error('early'), { code: 'front.auth.sign_in_failed' });
    errors.connect(async (e) => {
      sent.push(e);
    });
    await flush();
    expect(sent.map((e) => e.code)).toEqual(['front.auth.sign_in_failed']);
  });
});
