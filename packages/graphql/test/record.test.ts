import { describe, expect, it } from 'vitest';
import { flxStoreNote, flxStoreRecord } from '../src/store';

describe('flxStoreRecord', () => {
  it('records keys in first-use order, once each, until stopped', () => {
    flxStoreNote('before');
    const stop = flxStoreRecord();
    flxStoreNote('a:{}');
    flxStoreNote('b:{"x":1}');
    flxStoreNote('a:{}');
    expect(stop()).toEqual(['a:{}', 'b:{"x":1}']);
    flxStoreNote('after');
  });
  it('overlapping recordings each see every key', () => {
    const one = flxStoreRecord();
    flxStoreNote('a:{}');
    const two = flxStoreRecord();
    flxStoreNote('b:{}');
    expect(two()).toEqual(['b:{}']);
    expect(one()).toEqual(['a:{}', 'b:{}']);
  });
  it('keeps incoming and outgoing screen keys separate while both roots are mounted', () => {
    const from = Symbol('list');
    const to = Symbol('list');
    const stopFrom = flxStoreRecord(from);
    const stopTo = flxStoreRecord(to);
    flxStoreNote('a:{}', from);
    flxStoreNote('b:{}', to);
    flxStoreNote('outside:{}');
    flxStoreNote('a:{}', from);
    expect(stopFrom()).toEqual(['a:{}']);
    flxStoreNote('a:{}', from);
    flxStoreNote('c:{}', to);
    expect(stopTo()).toEqual(['b:{}', 'c:{}']);
  });
});
