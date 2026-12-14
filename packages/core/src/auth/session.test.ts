import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clientFor, dropClient } from '../accounts/session';
import { accountsStore } from '../accounts/store';
import { loadTokens, saveTokens } from '../accounts/tokens';
import type { Account } from '../accounts/types';
import { memoryStore, setPlatform } from '../platform';
import { loginOAuth } from './login';

const site = {
  url: 'https://example.org', name: 'Example', description: '', icon: '', hasFluxApp: true,
  hasYtApp: true, appPasswordsUrl: null, namespaces: ['flxapp/v1'],
};
const account: Account = {
  siteUrl: site.url, siteName: site.name, siteIcon: '', userId: 1, userName: 'User', userAvatar: '',
  id: 'example.org#1', authKind: 'oauth', addedAt: 1,
};
const expired = { access: 'old', refresh: 'renew', expiresAt: 1 };
const response = () => Response.json({ access_token: 'new', refresh_token: 'next', expires_in: 3600 });
const fetchMock = vi.fn<typeof fetch>();
const redirectUri = 'fluxwp://oauth/callback';
const current = () => accountsStore.getState().accounts[0];

beforeEach(async () => {
  fetchMock.mockReset();
  dropClient(account.id);
  let state = '';
  setPlatform({
    kind: 'mobile', fetch: fetchMock, secure: memoryStore(), storage: memoryStore(),
    openExternal: async (url) => { state = new URL(url).searchParams.get('state')!; },
    prepareOAuthRedirect: async () => ({
      redirectUri, cancel: () => {},
      wait: async () => new URL(redirectUri + '?code=one&state=' + state),
    }),
  });
  accountsStore.setState({ accounts: [account], activeId: account.id });
  await saveTokens(account.id, expired);
});

describe('browser approval', () => {
  it('retries only profile reads, omits cookies and restores a signed-out account', async () => {
    const onApproved = vi.fn();
    await accountsStore.getState().update(account.id, { needsLogin: true });
    fetchMock.mockResolvedValueOnce(response())
      .mockResolvedValueOnce(new Response('Maintenance', { status: 503 }))
      .mockResolvedValueOnce(Response.json({ site: { name: 'Example', icon: '' }, user: { id: 1, name: 'User', avatar: '' } }));
    await loginOAuth(site, { onApproved, scope: 'flx offline_access' });
    expect(onApproved).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls.map(([, init]) => init?.method)).toEqual(['POST', 'GET', 'GET']);
    expect(fetchMock.mock.calls.every(([, init]) => init?.credentials === 'omit')).toBe(true);
    expect(current()?.needsLogin).toBe(false);
    expect(await loadTokens(account.id)).toMatchObject({ access: 'new' });
  });
  it('does not replay a single-use code or overwrite saved credentials on a bad response', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({}));
    await expect(loginOAuth(site)).rejects.toMatchObject({ code: 'invalid_token_response' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await loadTokens(account.id)).toEqual(expired);
  });
});

describe('session refresh', () => {
  it.each([429, 500, 503])('keeps the grant on HTTP %i, with no anonymous request', async (status) => {
    fetchMock.mockResolvedValueOnce(new Response('Busy', { status }));
    await expect(clientFor(account)('private')).rejects.toMatchObject({ status });
    expect(current()?.needsLogin).toBeFalsy();
    expect(await loadTokens(account.id)).toEqual(expired);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('recovers from offline without another login and shares one refresh between requests', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(response())
      .mockImplementation(async () => Response.json({ ok: true }));
    const api = clientFor(account);
    await expect(api('private')).rejects.toThrow('offline');
    expect(current()?.needsLogin).toBeFalsy();
    await Promise.all([api('first'), api('second')]);
    expect(fetchMock.mock.calls.map(([, init]) => init?.method)).toEqual(['POST', 'POST', 'GET', 'GET']);
    expect(await loadTokens(account.id)).toMatchObject({ refresh: 'next' });
  });
  it('marks only a rejected grant as expired and stops before the private request', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: 'invalid_grant' }, { status: 400 }));
    await expect(clientFor(account)('private')).rejects.toMatchObject({ status: 401 });
    expect(current()?.needsLogin).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('does not replace a new login with a stale refresh response', async () => {
    fetchMock.mockImplementationOnce(async () => {
      await saveTokens(account.id, { access: 'other', refresh: 'other-refresh' });
      return response();
    });
    await expect(clientFor(account)('private')).rejects.toMatchObject({ status: 401 });
    expect(await loadTokens(account.id)).toMatchObject({ access: 'other' });
    expect(current()?.needsLogin).toBeFalsy();
  });
  it('does not rotate a second time for a late 401', async () => {
    await saveTokens(account.id, { access: 'old', refresh: 'renew' });
    fetchMock.mockImplementationOnce(async () => {
      await saveTokens(account.id, { access: 'new', refresh: 'next' });
      return new Response('', { status: 401 });
    }).mockResolvedValueOnce(Response.json({ ok: true }));
    await clientFor(account)('private');
    expect(fetchMock.mock.calls.map(([, init]) => new Headers(init?.headers).get('Authorization'))).toEqual(['Bearer old', 'Bearer new']);
  });
});
