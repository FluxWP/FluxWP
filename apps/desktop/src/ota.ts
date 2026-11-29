// Panel bundle OTA (src-tauri/src/ota.rs). The shell checks the update server when asked, downloads a new
// signed bundle in the background and uses it from the next launch; nothing changes in the running page.
// The page confirms that it started (ota_ready), otherwise the shell falls back to the embedded bundle
// after two silent launches. Accounts go as `site#userId` for the update server's beta list (no names).
import { invoke } from '@tauri-apps/api/core';
import { accountsStore } from '@fluxwp/core';

export interface OtaStatus {
  enabled: boolean;
  runtime: string;
  channel: string;
  update: string | null;
  pending: string | null;
  device: string;
  checked: number;
  error: string;
}

const HOUR = 3_600_000;

export const otaStatus = () => invoke<OtaStatus>('ota_status');

function accounts(): string[] {
  return accountsStore
    .getState()
    .accounts.filter((a) => a.authKind !== 'demo')
    .map((a) => a.id.toLowerCase())
    .filter((id) => /^[a-z0-9.:/_~-]+#[0-9]+$/.test(id))
    .slice(0, 10);
}

const deviceName = () => (/Windows/i.test(navigator.userAgent) ? 'Windows' : /Mac/i.test(navigator.userAgent) ? 'macOS' : 'Desktop');

let last = '';
async function check(): Promise<void> {
  const args = { accounts: accounts(), deviceName: deviceName() };
  last = JSON.stringify(args.accounts);
  await invoke<OtaStatus>('ota_check', { args }).catch(() => undefined);
}

/** Confirms the start once the page drew something, then checks at start, hourly and on account changes. */
export function startOta(root: HTMLElement): void {
  if (!('__TAURI_INTERNALS__' in window)) return;
  let tries = 0;
  const ready = () => {
    if (root.childElementCount > 0) {
      void invoke('ota_ready').catch(() => undefined);
      return;
    }
    if (++tries < 60) setTimeout(ready, 500);
  };
  setTimeout(ready, 500);
  setTimeout(() => void check(), 4_000);
  setInterval(() => void check(), HOUR);
  accountsStore.subscribe((s, prev) => {
    if (s.accounts !== prev.accounts && JSON.stringify(accounts()) !== last) void check();
  });
}
