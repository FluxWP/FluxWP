// Hesap başına API istemcisi: süresi dolmak üzere olan belirteci yeniler, 401'de bir kez dener.
import { ApiError, createClient, type ApiClient, type Credentials } from '../api/client';
import { refreshTokens } from '../auth/oauth';
import { demoFetch } from '../demo/fetch';
import type { Account } from './types';
import { fromTokenResponse, loadTokens, saveTokens } from './tokens';
import { accountsStore } from './store';

const SKEW = 60_000;
const clients = new Map<string, ApiClient>();
const inflight = new Map<string, Promise<Credentials | null>>();

async function markNeedsLogin(id: string): Promise<void> {
  const cur = accountsStore.getState().accounts.find((x) => x.id === id);
  if (cur && !cur.needsLogin) await accountsStore.getState().update(id, { needsLogin: true });
}

const expired = () => new ApiError(401, 'login_required', 'Sign-in required');

async function refresh(a: Account, rejected: string): Promise<Credentials | null> {
  const running = inflight.get(a.id);
  if (running) return running;
  const p = (async () => {
    const t = await loadTokens(a.id);
    // A late 401 may belong to an access token another request already replaced.
    if (t && t.access !== rejected) return { token: t.access };
    if (!t?.refresh) {
      await markNeedsLogin(a.id);
      return null;
    }
    try {
      const next = fromTokenResponse(await refreshTokens(a.siteUrl, t.refresh));
      if ((await loadTokens(a.id))?.refresh !== t.refresh) throw expired();
      await saveTokens(a.id, next);
      const state = accountsStore.getState();
      if (state.accounts.some((x) => x.id === a.id && x.needsLogin)) await state.update(a.id, { needsLogin: false });
      return { token: next.access };
    } catch (error) {
      // Offline, throttling, maintenance and storage failures do not revoke a grant.
      if (!(error instanceof ApiError && [400, 401].includes(error.status) && error.code === 'invalid_grant')) throw error;
      if ((await loadTokens(a.id))?.refresh === t.refresh) await markNeedsLogin(a.id);
      return null;
    }
  })().finally(() => {
    if (inflight.get(a.id) === p) inflight.delete(a.id);
  });
  inflight.set(a.id, p);
  return p;
}

/**
 * Lets a transport (Flux App over GraphQL, `@fluxwp/graphql/flx-app`) wrap every account client. Without one
 * the client is plain REST. Demo accounts are never wrapped.
 */
export type ClientEnhancer = (api: ApiClient, account: Account | null) => ApiClient;
let enhancer: ClientEnhancer | null = null;

export function setClientEnhancer(next: ClientEnhancer | null): void {
  enhancer = next;
  clients.clear();
}

/** Applies the installed enhancer (anonymous discovery passes `null` for the account). */
export const enhanceClient = (api: ApiClient, account: Account | null): ApiClient => (enhancer && account?.authKind !== 'demo' ? enhancer(api, account) : api);

export function clientFor(a: Account): ApiClient {
  const hit = clients.get(a.id);
  if (hit) return hit;
  const c = createClient({
    siteUrl: a.siteUrl,
    fetchImpl: a.authKind === 'demo' ? demoFetch : undefined,
    getCredentials: async () => {
      if (a.authKind === 'demo') return { token: 'demo' };
      const t = await loadTokens(a.id);
      if (!t?.access) {
        await markNeedsLogin(a.id);
        throw expired();
      }
      if (t.expiresAt && t.expiresAt - (t.refresh ? SKEW : 0) <= Date.now()) {
        const next = await refresh(a, t.access);
        if (!next) throw expired();
        return next;
      }
      return { token: t.access, scheme: a.authKind === 'apppass' ? 'basic' : 'bearer' };
    },
    onUnauthorized: async (rejected) => {
      if (a.authKind === 'demo') return null;
      if (rejected && (a.authKind === 'oauth' || a.authKind === 'otp')) return refresh(a, rejected.token);
      await markNeedsLogin(a.id);
      return null;
    },
  });
  const wrapped = enhanceClient(c, a);
  clients.set(a.id, wrapped);
  return wrapped;
}

export const dropClient = (id: string) => {
  inflight.delete(id);
  return clients.delete(id);
};
