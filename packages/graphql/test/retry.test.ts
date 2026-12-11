import { describe, expect, it } from 'vitest';
import { FlxGraphQLError, flxQueryRetry, flxRetryDelay, isFlxTransientError } from '../src/errors';

const err = (status: number, code?: string) => new FlxGraphQLError('Op', status, [code ? { message: 'x', extensions: { code } } : { message: 'x' }]);

describe('retry policy', () => {
  it('retries maintenance and network errors for a while', () => {
    expect(isFlxTransientError(err(503))).toBe(true);
    expect(isFlxTransientError(err(0, 'NETWORK'))).toBe(true);
    expect(flxQueryRetry(5, err(503))).toBe(true);
    expect(flxQueryRetry(12, err(503))).toBe(false);
  });

  it('never retries expected errors, other errors once', () => {
    expect(flxQueryRetry(0, err(200, 'FORBIDDEN'))).toBe(false);
    expect(flxQueryRetry(0, err(400))).toBe(false);
    expect(flxQueryRetry(0, err(500))).toBe(true);
    expect(flxQueryRetry(1, err(500))).toBe(false);
    expect(flxQueryRetry(0, new Error('render'))).toBe(true);
  });

  it('backs off up to 15 s', () => {
    expect(flxRetryDelay(0)).toBe(1500);
    expect(flxRetryDelay(2)).toBe(6000);
    expect(flxRetryDelay(9)).toBe(15_000);
  });
});
