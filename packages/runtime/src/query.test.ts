import { dehydrate, hydrate } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { createQueryClient, keepsData, qk } from './query';

describe('persisted cache', () => {
  it('keeps the last data of a query whose refresh failed', async () => {
    const client = createQueryClient();
    client.setQueryData(qk.config(), { shell: { tabs: [{ id: 'crm' }] } });
    await client.fetchQuery({ queryKey: qk.config(), queryFn: () => Promise.reject(new Error('offline')), retry: false, staleTime: 0 }).catch(() => undefined);
    await client.fetchQuery({ queryKey: qk.dashboard(), queryFn: () => Promise.reject(new Error('offline')), retry: false }).catch(() => undefined);
    expect(client.getQueryState(qk.config())?.status).toBe('error');

    const saved = JSON.parse(JSON.stringify(dehydrate(client, { shouldDehydrateQuery: keepsData })));
    const next = createQueryClient();
    hydrate(next, saved);
    expect(next.getQueryData(qk.config())).toEqual({ shell: { tabs: [{ id: 'crm' }] } });
    expect(next.getQueryState(qk.dashboard())).toBeUndefined();
  });
});
