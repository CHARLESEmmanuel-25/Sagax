import { describe, expect, it } from 'vitest';
import { CodedError, toAppError, toErrorResponse } from './errors.ts';

const ctx = { requestId: 'req-1', route: '/api/sessions', appVersion: '1.2.3', withStack: false };

describe('toAppError: any thrown value becomes one clean AppError (source back)', () => {
  it('an expected error keeps its catalog code and message', () => {
    expect(
      toAppError(new CodedError('back.game.session_not_found', 'Session not found'), ctx),
    ).toEqual({
      source: 'back',
      module: 'game',
      code: 'back.game.session_not_found',
      message: 'Session not found',
      requestId: 'req-1',
      route: '/api/sessions',
      appVersion: '1.2.3',
    });
  });

  it('an unknown error becomes back.core.internal, e-mails masked, no stack outside dev', () => {
    const e = toAppError(new TypeError('cannot read x of undefined for jo@ex.fr'), ctx);
    expect(e).toMatchObject({ source: 'back', module: 'core', code: 'back.core.internal' });
    expect(e.message).toBe('TypeError: cannot read x of undefined for [email]');
    expect(e).not.toHaveProperty('stack');
    expect(toAppError('a string', ctx).code).toBe('back.core.internal');
    expect(toAppError(new Error('x'), { ...ctx, withStack: true }).stack).toContain('Error: x');
  });
});

describe('toErrorResponse: what the front receives', () => {
  it('code, message and requestId, with the catalog status', () => {
    expect(
      toErrorResponse(new CodedError('back.game.session_not_found', 'Session not found'), 'r1'),
    ).toEqual({
      status: 404,
      body: { code: 'back.game.session_not_found', message: 'Session not found', requestId: 'r1' },
    });
    expect(
      toErrorResponse(new CodedError('back.identity.account_required', 'x'), 'r1').status,
    ).toBe(403);
  });

  it('never a stack nor a technical detail', () => {
    const err = new Error('db password leaked');
    const { status, body } = toErrorResponse(err, 'r1');
    expect(status).toBe(500);
    expect(body).toEqual({
      code: 'back.core.internal',
      message: 'Internal error',
      requestId: 'r1',
    });
    expect(JSON.stringify(body)).not.toMatch(/stack|leaked|at \w/);
  });
});
