import { describe, expect, it } from 'vitest';
import { createConsoleAdapter, createMemoryTracer, newRequestId } from './index.ts';

describe('front tracer (same interface as the back)', () => {
  it('log, track, error with the request id', () => {
    const { tracer, records } = createMemoryTracer();
    const t = tracer.child('req-1');
    t.log('info', 'hello', { n: 1 });
    t.track('session_started', { mode: 'daily' });
    t.error(new TypeError('boom'), { screen: 'home' });
    expect(records).toEqual([
      expect.objectContaining({
        kind: 'log',
        level: 'info',
        message: 'hello',
        requestId: 'req-1',
        attrs: { n: 1 },
      }),
      expect.objectContaining({ kind: 'track', event: 'session_started', requestId: 'req-1' }),
      expect.objectContaining({
        kind: 'error',
        errorName: 'TypeError',
        message: 'boom',
        attrs: { screen: 'home' },
      }),
    ]);
  });

  it('spans: sync and async, success and failure', async () => {
    let t = 0;
    const { tracer, records } = createMemoryTracer({ now: () => (t += 10) });
    expect(tracer.span('sync', {}, () => 1)).toBe(1);
    await expect(tracer.span('async', {}, () => Promise.reject(new Error('x')))).rejects.toThrow(
      'x',
    );
    expect(records).toEqual([
      expect.objectContaining({ kind: 'span', name: 'sync', ok: true, durationMs: 10 }),
      expect.objectContaining({ kind: 'span', name: 'async', ok: false }),
    ]);
  });

  it('drops logs under the minimum level', () => {
    const { tracer, records } = createMemoryTracer({ minLevel: 'warn' });
    tracer.log('debug', 'no');
    tracer.log('warn', 'yes');
    expect(records).toHaveLength(1);
  });

  it('no personal data: personal keys redacted, e-mails masked everywhere', () => {
    const { tracer, records } = createMemoryTracer();
    tracer.log('info', 'login a.b@c.io', {
      email: 'a@b.fr',
      displayName: 'Ada',
      token: 'jwt',
      provider: 'apple',
      nested: { phone: '06' },
    });
    tracer.error(new Error('no account for z@z.com'));
    expect(records[0]).toMatchObject({
      message: 'login [email]',
      attrs: {
        email: '[redacted]',
        displayName: '[redacted]',
        token: '[redacted]',
        provider: 'apple',
        nested: { phone: '[redacted]' },
      },
    });
    expect(JSON.stringify(records)).not.toMatch(/@|jwt|Ada/);
  });

  it('request ids are unique and accepted by the back (^[\\w-]{1,64}$)', () => {
    const ids = new Set(Array.from({ length: 1000 }, newRequestId));
    expect(ids.size).toBe(1000);
    for (const id of ids) expect(id).toMatch(/^[\w-]{1,64}$/);
  });

  it('console adapter: one JSON line per record', () => {
    const lines: string[] = [];
    const { tracer } = createMemoryTracer({ adapter: createConsoleAdapter((l) => lines.push(l)) });
    tracer.track('app_open');
    expect(JSON.parse(lines[0]!)).toMatchObject({ kind: 'track', event: 'app_open' });
  });
});
