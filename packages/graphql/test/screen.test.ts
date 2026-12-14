import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { syncFlxQueryCache } from '../src/screen';
import { flxStoreSet } from '../src/store';

const key = 'donations:{"first":20}';
const queryKey = ['wp', 'gql', 'FlxDonateDonations', { first: 20 }];
const meta = { flxStoreKey: key };
const old = { version: 1 };
const fresh = { version: 2 };

function previousVisit(scope = 'wp') {
  const qc = new QueryClient();
  const opts = {
    queryKey: [scope, ...queryKey.slice(1)],
    meta,
    initialData: old,
    initialDataUpdatedAt: Date.now() - 60_000,
    staleTime: 30_000,
    queryFn: vi.fn(async () => fresh),
  };
  const query = qc.getQueryCache().build(qc, opts);
  return { qc, opts, query };
}

describe('wp-admin screen cache', () => {
  it('uses a newer prefetch on return without a second request or resetting the age', () => {
    const { qc, opts, query } = previousVisit();
    const at = Date.now() - 5000;
    flxStoreSet(key, fresh, at);
    syncFlxQueryCache(qc);
    const observer = new QueryObserver(qc, opts);
    const stop = observer.subscribe(() => {});
    expect(observer.getCurrentResult().data).toEqual(fresh);
    expect(query.state.dataUpdatedAt).toBe(at);
    expect(opts.queryFn).not.toHaveBeenCalled();
    stop();
    qc.clear();
  });

  it('shows an expired seed while refreshing once with the configured staleTime', () => {
    const { qc, opts } = previousVisit();
    flxStoreSet(key, fresh, Date.now() - 5000);
    syncFlxQueryCache(qc);
    const observer = new QueryObserver(qc, { ...opts, staleTime: 1000 });
    const stop = observer.subscribe(() => {});
    expect(observer.getCurrentResult().data).toEqual(fresh);
    expect(opts.queryFn).toHaveBeenCalledTimes(1);
    stop();
    qc.clear();
  });

  it('preserves invalidations and propagates writes from other bundles', () => {
    const { qc, query } = previousVisit();
    flxStoreSet(key, old, 0);
    syncFlxQueryCache(qc);
    expect(query.state.isInvalidated).toBe(true);
    flxStoreSet(key, fresh);
    syncFlxQueryCache(qc);
    expect(query.state.isInvalidated).toBe(true);
    expect(query.state.data).toEqual(old);
    qc.clear();
  });

  it('skips older data, active observers and separate accounts', () => {
    const { qc, opts, query } = previousVisit();
    const other = previousVisit('another-site');
    flxStoreSet(key, fresh, query.state.dataUpdatedAt - 1);
    syncFlxQueryCache(qc);
    expect(query.state.data).toEqual(old);
    const observer = new QueryObserver(qc, { ...opts, enabled: false });
    const stop = observer.subscribe(() => {});
    flxStoreSet(key, fresh);
    syncFlxQueryCache(qc);
    syncFlxQueryCache(other.qc);
    expect(query.state.data).toEqual(old);
    expect(other.query.state.data).toEqual(old);
    stop();
    qc.clear();
    other.qc.clear();
  });
});
