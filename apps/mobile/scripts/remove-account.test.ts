import { beforeEach, expect, mock, test } from 'bun:test';
import { accountsStore, loadTokens, memoryStore, platform, setPlatform, type Account } from '@fluxwp/core';
import { deviceStorageKey, queryClientFor } from '@fluxwp/runtime';
import { removeAccount } from '../src/platform/remove-account';

const account: Account = {
  id: 'example.org#1', siteUrl: 'https://example.org', siteName: 'Test', siteIcon: '',
  userId: 1, userName: 'Test', userAvatar: '', authKind: 'oauth', addedAt: 1, needsLogin: true,
};
const other = { ...account, userId: 2, id: 'example.org#2', needsLogin: false };
const tokens = { access: 'old', refresh: 'old-refresh', expiresAt: 1 };

beforeEach(async () => {
  setPlatform({
    kind: 'mobile', secure: memoryStore(), storage: memoryStore(),
    fetch: async () => { throw new TypeError('offline'); },
    openExternal: async () => {}, prepareOAuthRedirect: async () => { throw new Error('unexpected sign-in'); },
  });
  await accountsStore.getState().load();
  await accountsStore.getState().add(account, tokens);
  await accountsStore.getState().update(account.id, { needsLogin: true });
  await platform().storage.set(deviceStorageKey(account.id), 'device');
});

test('removes the last expired account offline and stays signed out across reload', async () => {
  const cleanup = mock((_id: string) => {});
  queryClientFor(account.id).setQueryData(['private'], 'cached');
  await removeAccount(account, cleanup);
  await accountsStore.getState().load();
  expect(accountsStore.getState().accounts).toEqual([]);
  expect(accountsStore.getState().activeId).toBeNull();
  expect(await loadTokens(account.id)).toBeNull();
  expect(await platform().storage.get(deviceStorageKey(account.id))).toBeNull();
  expect(queryClientFor(account.id).getQueryData(['private'])).toBeUndefined();
  expect(cleanup).toHaveBeenCalledWith(account.id);
});

test('a pending revocation cannot block removal, refresh the grant or affect a second login', async () => {
  const calls: [string, string | null][] = [];
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => { finish = resolve; });
  platform().fetch = async (url, init) => {
    calls.push([new URL(String(url)).pathname, new URLSearchParams(String(init?.body)).get('token')]);
    return pending;
  };
  await accountsStore.getState().add(other, { access: 'second' });
  await accountsStore.getState().setActive(account.id);
  await removeAccount(account, () => {});
  expect(calls).toEqual([['/wp-json/flxapp/v1/oauth/revoke', 'old-refresh']]);
  expect(accountsStore.getState().activeId).toBe(other.id);
  expect(await loadTokens(other.id)).toEqual({ access: 'second' });
  await accountsStore.getState().add(account, { access: 'new' });
  finish(new Response('', { status: 503 }));
  await Bun.sleep(1);
  expect(await loadTokens(account.id)).toEqual({ access: 'new' });
});

test('does not revoke a personal API key or disturb the active account', async () => {
  const apiKey = { ...account, authKind: 'apikey' as const };
  await accountsStore.getState().add(apiKey, { access: 'key' });
  await accountsStore.getState().add(other, { access: 'second' });
  const fetch = mock(async () => Response.json({}));
  platform().fetch = fetch;
  await removeAccount(apiKey, () => {});
  expect(fetch).not.toHaveBeenCalled();
  expect(accountsStore.getState().activeId).toBe(other.id);
  expect(await loadTokens(account.id)).toBeNull();
});

test('a real secure storage failure does not silently orphan credentials', async () => {
  platform().secure.remove = async () => { throw new Error('locked'); };
  await expect(removeAccount(account, () => {})).rejects.toThrow('locked');
  expect(accountsStore.getState().activeId).toBe(account.id);
});
