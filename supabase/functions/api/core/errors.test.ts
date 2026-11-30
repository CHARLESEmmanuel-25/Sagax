import { describe, expect, it } from 'vitest';
import { AppError, toErrorResponse } from './errors.ts';

describe('errors', () => {
  it('maps an AppError to its status and public body', () => {
    expect(toErrorResponse(new AppError('not_found', 'Session not found'))).toEqual({
      status: 404,
      body: { error: { code: 'not_found', message: 'Session not found' } },
    });
  });

  it('hides the details of unexpected errors', () => {
    expect(toErrorResponse(new Error('db password leaked'))).toEqual({
      status: 500,
      body: { error: { code: 'internal', message: 'Internal error' } },
    });
  });
});
