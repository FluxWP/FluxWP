// wp-embed imports these separately so the entry does not pull in the generated operation catalog.
import { createContext, useContext } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { flxStoreGet, flxStoreNote } from './store';

/** Identifies one mounted screen, even when it shares a QueryClient with the outgoing screen. */
export const FlxStoreRecording = createContext<symbol | undefined>(undefined);

export function useFlxStoreNote(key?: string): void {
  const screen = useContext(FlxStoreRecording);
  if (key) flxStoreNote(key, screen);
}

/**
 * React Query only uses initialData for new queries. Before mounting a wp-admin screen, copy newer
 * navigator / other bundle results into inactive queries too. Keep the original timestamp so each
 * observer's staleTime still applies, and leave explicit invalidations and active reads alone.
 */
export function syncFlxQueryCache(qc: QueryClient): void {
  for (const q of qc.getQueryCache().getAll()) {
    const key = q.meta?.flxStoreKey;
    if (typeof key !== 'string' || q.queryKey[0] !== 'wp' || q.queryKey[1] !== 'gql') continue;
    if (q.getObserversCount() || q.state.fetchStatus !== 'idle' || q.state.isInvalidated) continue;
    const entry = flxStoreGet(key);
    if (!entry) continue;
    if (entry.at === 0) q.invalidate(); // A mutation in a different bundle.
    else if (entry.at > q.state.dataUpdatedAt) q.setData(entry.data, { manual: true, updatedAt: entry.at });
  }
}
