import { useCallback, useState } from 'react';

/**
 * Pull-to-refresh state. The spinner follows only the user's own pull: when a background refresh drives it, iOS
 * moves the list by the spinner's height and a freshly opened screen stays scrolled below its first rows.
 */
export function usePull(refetch: () => unknown): { refreshing: boolean; onRefresh: () => void } {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void Promise.resolve(refetch()).catch(() => undefined).finally(() => setRefreshing(false));
  }, [refetch]);
  return { refreshing, onRefresh };
}
