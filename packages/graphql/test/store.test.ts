import { describe, expect, it } from 'vitest';
import { flxStoreGet, flxStoreInflight, flxStoreKey, flxStoreMarkStale, flxStoreSet, flxStoreTrack, stableVariables } from '../src/store';

describe('page-wide store', () => {
  it('builds the same key as PHP (sorted keys, empty = {})', () => {
    expect(stableVariables(undefined)).toBe('{}');
    expect(stableVariables({})).toBe('{}');
    expect(stableVariables([])).toBe('{}');
    expect(stableVariables({ b: 1, a: { d: 'x/y', c: null }, z: undefined })).toBe('{"a":{"c":null,"d":"x/y"},"b":1}');
    expect(flxStoreKey('abc', { first: 5 })).toBe('abc:{"first":5}');
  });

  it('keeps results and marks them stale after a write', () => {
    flxStoreSet('k:{}', { v: 1 }, 123);
    expect(flxStoreGet('k:{}')).toEqual({ data: { v: 1 }, at: 123 });
    flxStoreMarkStale();
    expect(flxStoreGet('k:{}')?.at).toBe(0);
  });

  it('advances the navigator generation on each write, including overlapping writes', () => {
    const page = globalThis as { __flxGqlGeneration?: number };
    const before = page.__flxGqlGeneration ?? 0;
    flxStoreMarkStale();
    expect(page.__flxGqlGeneration).toBe(before + 1);
    flxStoreMarkStale();
    expect(page.__flxGqlGeneration).toBe(before + 2);
  });

  it('lets a query wait for the same request that is already under way', async () => {
    expect(flxStoreInflight('r:{}')).toBeUndefined();
    let finish = () => {};
    const request = new Promise<void>((resolve) => { finish = resolve; }).then(() => flxStoreSet('r:{}', { v: 2 }));
    flxStoreTrack('r:{}', request);
    const waiting = flxStoreInflight('r:{}');
    finish();
    expect((await waiting)?.data).toEqual({ v: 2 });
    expect(flxStoreInflight('r:{}')).toBeUndefined();
  });

  it('gives nothing when that request failed or a write came in between', async () => {
    flxStoreTrack('f:{}', Promise.reject(new Error('offline')));
    expect(await flxStoreInflight('f:{}')).toBeUndefined();
    flxStoreTrack('w:{}', Promise.resolve().then(() => flxStoreSet('w:{}', { v: 1 })));
    const waiting = flxStoreInflight('w:{}');
    flxStoreMarkStale();
    expect(await waiting).toBeUndefined();
    expect(flxStoreGet('w:{}')?.data).toEqual({ v: 1 });
  });
});
