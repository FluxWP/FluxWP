import { accountsStore, createClient, dropClient, loadTokens, platform, revokeToken, type Account, type StoredTokens } from '@fluxwp/core';
import { deviceStorageKey, dropAccountCache } from '@fluxwp/runtime';

// Revoke only the detached grant. Flux App also removes its push device and web sessions.
// Never refresh an expired session or read a later login's credentials to sign out.
async function endGrant(siteUrl: string, tokens: StoredTokens) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    if (tokens.refresh) {
      await revokeToken(siteUrl, tokens.refresh, controller.signal);
    } else if (tokens.access) {
      const api = createClient({ siteUrl, getCredentials: async () => ({ token: tokens.access }) });
      await api('flxapp/v1/logout', { method: 'POST', signal: controller.signal });
    }
  } catch {
    // Remote revocation is best-effort. Never retain a credential to retry after removal.
  } finally {
    clearTimeout(timer);
  }
}

export async function removeAccount(account: Account, deleteCache: (id: string) => void): Promise<void> {
  const { id, authKind, siteUrl } = account;
  const tokens = authKind === 'oauth' || authKind === 'otp' ? await loadTokens(id).catch(() => null) : null;
  await accountsStore.getState().remove(id);
  if (tokens) void endGrant(siteUrl, tokens);
  dropClient(id);
  dropAccountCache(id);
  try {
    deleteCache(id);
  } finally {
    await platform().storage.remove(deviceStorageKey(id));
  }
}
