import { describe, expect, it } from 'vitest';
import { createConsoleAdapter, createMemoryTracer, createTracer } from './index.ts';

describe('tracer', () => {
  it('logs with the request id and attributes', () => {
    const { tracer, records } = createMemoryTracer({ requestId: 'req-1' });
    tracer.log('info', 'hello', { count: 2 });
    expect(records).toEqual([
      expect.objectContaining({
        kind: 'log',
        level: 'info',
        message: 'hello',
        requestId: 'req-1',
        attrs: { count: 2 },
      }),
    ]);
  });

  it('drops logs below the minimum level', () => {
    const { tracer, records } = createMemoryTracer({ minLevel: 'warn' });
    tracer.log('info', 'ignored');
    tracer.log('warn', 'kept');
    expect(records.map((r) => r.kind === 'log' && r.message)).toEqual(['kept']);
  });

  it('spans record duration and success, and return the result', async () => {
    let t = 100;
    const { tracer, records } = createMemoryTracer({ now: () => (t += 5) });
    const result = await tracer.span('work', { a: 1 }, () => 42);
    expect(result).toBe(42);
    expect(records).toEqual([
      expect.objectContaining({
        kind: 'span',
        name: 'work',
        ok: true,
        durationMs: 5,
        attrs: { a: 1 },
      }),
    ]);
  });

  it('spans record failure and rethrow', () => {
    const { tracer, records } = createMemoryTracer();
    expect(() =>
      tracer.span('work', {}, () => {
        throw new Error('nope');
      }),
    ).toThrow('nope');
    expect(records).toContainEqual(expect.objectContaining({ kind: 'span', ok: false }));
  });

  it('captures errors with context', () => {
    const { tracer, records } = createMemoryTracer();
    tracer.error(new TypeError('bad'), { route: '/x' });
    expect(records).toEqual([
      expect.objectContaining({
        kind: 'error',
        errorName: 'TypeError',
        message: 'bad',
        attrs: { route: '/x' },
      }),
    ]);
  });

  it('tracks product events', () => {
    const { tracer, records } = createMemoryTracer();
    tracer.track('session_completed', { mode: 'daily' });
    expect(records).toEqual([
      expect.objectContaining({
        kind: 'track',
        event: 'session_completed',
        attrs: { mode: 'daily' },
      }),
    ]);
  });

  describe('no personal data', () => {
    it('redacts personal keys, nested too', () => {
      const { tracer, records } = createMemoryTracer();
      tracer.log('info', 'signup', {
        email: 'a@b.fr',
        fullName: 'Ada',
        provider: 'apple',
        user: { phone: '0600000000', token: 'x' },
      });
      expect(records[0]?.attrs).toEqual({
        email: '[redacted]',
        fullName: '[redacted]',
        provider: 'apple',
        user: { phone: '[redacted]', token: '[redacted]' },
      });
    });

    it('masks e-mail addresses in any string, messages included', () => {
      const { tracer, records } = createMemoryTracer();
      tracer.log('info', 'sent to a.b@c.io', { note: 'cc x@y.fr' });
      tracer.error(new Error('no user z@z.com'), {});
      expect(JSON.stringify(records)).not.toMatch(/@/);
    });
  });

  it('console adapter writes one JSON line per record', () => {
    const lines: string[] = [];
    const tracer = createTracer({
      adapter: createConsoleAdapter((l) => lines.push(l)),
      requestId: 'r',
    });
    tracer.log('warn', 'hi');
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({
      kind: 'log',
      level: 'warn',
      requestId: 'r',
    });
  });
});

describe('async spans', () => {
  it('wait for the promise before recording', async () => {
    const { tracer, records } = createMemoryTracer();
    const pending = tracer.span('io', {}, () => Promise.reject(new Error('late')));
    expect(records).toEqual([]);
    await expect(pending).rejects.toThrow('late');
    expect(records).toContainEqual(
      expect.objectContaining({ kind: 'span', name: 'io', ok: false }),
    );
  });
});
