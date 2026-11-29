// Tauri platformu: CORS'suz HTTP (Rust tarafı), Keychain, sistem tarayıcısı, fluxwp:// OAuth, panel penceresi.
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { Webview } from '@tauri-apps/api/webview';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { LogicalPosition, LogicalSize } from '@tauri-apps/api/dpi';
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { openUrl } from '@tauri-apps/plugin-opener';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { getVersion } from '@tauri-apps/api/app';
import { brand, createI18n, newerVersion, type AppUpdate, type EmbedHooks, type EmbedRect, type EmbeddedView, type KeyValueStore, type OAuthRedirect, type Platform } from '@fluxwp/core';
import { APP_VERSION, openConnectLink, usePrefs } from '@fluxwp/panel';
import { embedUserAgent } from '@fluxwp/runtime';
import { otaStatus } from './ota';

const secure: KeyValueStore = {
  get: (key) => invoke<string | null>('secure_get', { key }),
  set: (key, value) => invoke('secure_set', { key, value }),
  remove: (key) => invoke('secure_remove', { key }),
};

const storage: KeyValueStore = {
  get: async (k) => localStorage.getItem('flux.' + k),
  set: async (k, v) => localStorage.setItem('flux.' + k, v),
  remove: async (k) => localStorage.removeItem('flux.' + k),
};

/** Sign-in returns through the app's own `fluxwp://` link (no local server, so the sandbox needs no listening entitlement). */
async function prepareOAuthRedirect(path = 'oauth/callback'): Promise<OAuthRedirect> {
  const redirectUri = `fluxwp://${path}`;
  let off: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let reject: ((e: Error) => void) | null = null;
  const stop = () => {
    off?.();
    off = null;
    if (timer) clearTimeout(timer);
  };
  const result = new Promise<URL>((res, rej) => {
    reject = rej;
    timer = setTimeout(() => {
      stop();
      rej(new Error('timeout'));
    }, 600_000);
    void onOpenUrl((urls) => {
      const hit = urls.find((u) => u.startsWith(redirectUri));
      if (!hit) return;
      stop();
      void getCurrentWindow().setFocus().catch(() => undefined);
      res(new URL(hit));
    }).then((u) => {
      off = u;
    });
  });
  return {
    redirectUri,
    wait: () => result,
    cancel: () => {
      stop();
      reject?.(new Error('cancelled'));
    },
  };
}

// "Open in app" links from a site (fluxwp://connect?site=…), also the one that launched the app.
void getCurrent().then((urls) => urls?.forEach(openConnectLink)).catch(() => undefined);
void onOpenUrl((urls) => urls.forEach(openConnectLink)).catch(() => undefined);

let panelSeq = 0;
const osName = () => (/Windows/i.test(navigator.userAgent) ? 'windows' : /Mac/i.test(navigator.userAgent) ? 'macos' : 'linux');
/** Flux App hides admin chrome for this UA (`FLXApp/<version> (desktop; <brand>; <os>)`). */
const embedUA = () => `Mozilla/5.0 ${embedUserAgent({ version: APP_VERSION, surface: 'desktop', brand: brand.slug, os: osName() })}`;

let focused = true;
const focusListeners = new Set<(visible: boolean) => void>();
void getCurrentWindow().onFocusChanged(({ payload }) => {
  focused = payload;
  const visible = payload && document.visibilityState !== 'hidden';
  focusListeners.forEach((fn) => fn(visible));
}).catch(() => undefined);

const appVisible = () => focused && document.visibilityState !== 'hidden';

let notifyWired = false;
async function notifyDesktop(n: { title: string; body?: string; data?: Record<string, unknown> }) {
  const detail = n.data ?? {};
  try {
    const mod = await import('@tauri-apps/plugin-notification');
    let granted = await mod.isPermissionGranted();
    if (!granted) granted = (await mod.requestPermission()) === 'granted';
    if (granted) {
      if (!notifyWired && 'onAction' in mod && typeof mod.onAction === 'function') {
        notifyWired = true;
        await mod.onAction(() => window.dispatchEvent(new CustomEvent('flux-notify', { detail })));
      }
      mod.sendNotification({ title: n.title, body: n.body });
      return;
    }
  } catch {
    /* plugin missing or permission blocked: fall through to the web notification */
  }
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'default') await Notification.requestPermission();
  if (Notification.permission !== 'granted') return;
  const note = new Notification(n.title, { body: n.body });
  note.onclick = () => window.dispatchEvent(new CustomEvent('flux-notify', { detail }));
}

async function embedWebView(url: string, r: EmbedRect, hooks?: EmbedHooks): Promise<EmbeddedView> {
  // Tauri "unstable" özelliği: ana pencereye çocuk webview. wp-admin iframe'e izin vermediği için gerekli.
  // Gezinme kararı embed_open içindedir (aynı origin, diğer http(s) sistem tarayıcısı). JS yedeği o kontrolü taşıyamaz.
  const label = `embed-${++panelSeq}`;
  await invoke('embed_open', {
    args: { label, url, x: r.x, y: r.y, width: Math.max(1, r.width), height: Math.max(1, r.height), userAgent: embedUA() },
  });
  const wv = await Webview.getByLabel(label);
  if (!wv) throw new Error('embed');
  const view = wv;
  const unlisten: Array<() => void> = [];
  if (hooks?.onNavigate) {
    const off = await listen<{ label: string; url: string }>('embed://navigate', (e) => {
      if (e.payload.label === label) hooks.onNavigate!(e.payload.url);
    });
    unlisten.push(off);
  }
  if (hooks?.onMessage) {
    const off = await listen<{ label: string; raw: string }>('embed://message', (e) => {
      if (e.payload.label === label) hooks.onMessage!(e.payload.raw);
    });
    unlisten.push(off);
  }
  return {
    setRect: async (n) => {
      await view.setPosition(new LogicalPosition(n.x, n.y));
      await view.setSize(new LogicalSize(Math.max(1, n.width), Math.max(1, n.height)));
    },
    setVisible: (v) => (v ? view.show() : view.hide()),
    reload: async () => {
      await invoke('webview_reload', { label: view.label }).catch(() => view.setFocus());
    },
    close: async () => {
      unlisten.forEach((off) => off());
      await view.close();
    },
  };
}

/**
 * Güncelleme: önce Tauri updater (imzalı .app.tar.gz; kullanıcı onaylayınca indirilir, yeniden başlatınca kurulur).
 * İmzalı paket yoksa güncelleme sunucusunun /latest ucuna bakılır; yeni sürüm varsa dmg indirme adresi açılır.
 */
async function checkUpdate(): Promise<AppUpdate | null> {
  if (!brand.updateUrl) return null;
  let signedError: unknown = null;
  try {
    const u: Update | null = await check({ timeout: 20_000 });
    if (u) {
      let total = 0;
      let got = 0;
      return {
        version: u.version,
        notes: u.body,
        date: u.date,
        installable: true,
        download: (onProgress) =>
          u.download((e) => {
            if (e.event === 'Started') total = e.data.contentLength ?? 0;
            else if (e.event === 'Progress') {
              got += e.data.chunkLength;
              onProgress?.(total ? got / total : -1);
            } else if (e.event === 'Finished') onProgress?.(1);
          }),
        install: async () => {
          await u.install();
          await relaunch();
        },
      };
    }
  } catch (e) {
    signedError = e;
  }
  const r = await tauriFetch(`${brand.updateUrl.replace(/\/$/, '')}/v1/fluxapp/${brand.slug}/latest`);
  if (!r.ok) throw signedError ?? new Error(`HTTP ${r.status}`);
  const d = (await r.json()) as { version: string | null; notes?: string; released?: string; assets?: Record<string, { url: string } | undefined>; page?: string };
  const cur = await getVersion();
  if (!d.version || !newerVersion(d.version, cur)) return null;
  // İmzalı paket yoksa kurulum dosyası açılır: Windows'ta setup.exe (yoksa msi), macOS'ta dmg, Linux'ta AppImage (yoksa deb).
  const os = osName();
  const url =
    (os === 'windows' ? d.assets?.exe?.url ?? d.assets?.msi?.url : os === 'linux' ? d.assets?.appimage?.url ?? d.assets?.deb?.url : d.assets?.dmg?.url) ?? d.page ?? '';
  return {
    version: d.version,
    notes: d.notes,
    date: d.released,
    installable: false,
    download: async () => undefined,
    install: () => openUrl(url),
  };
}

export const desktopPlatform: Platform = {
  kind: 'desktop',
  fetch: tauriFetch as typeof fetch,
  secure,
  storage,
  headers: () => ({ 'X-FluxWP-Platform': 'desktop' }),
  visibility: {
    visible: appVisible,
    subscribe(fn) {
      focusListeners.add(fn);
      const on = () => fn(appVisible());
      document.addEventListener('visibilitychange', on);
      return () => {
        focusListeners.delete(fn);
        document.removeEventListener('visibilitychange', on);
      };
    },
  },
  notify: notifyDesktop,
  openExternal: (url) => openUrl(url),
  prepareOAuthRedirect,
  embedWebView,
  openWeb: (url, title) => openPanel(url, title ?? brand.name),
  // Store builds receive application updates through the Mac App Store.
  ...(import.meta.env.VITE_APP_STORE === 'true' ? {} : { checkUpdate }),
  async panelBundle() {
    const s = await otaStatus();
    return s.enabled ? { update: s.update, pending: s.pending, device: s.device, channel: s.channel } : null;
  },
  async openWebView(url, title) {
    return openPanel(url, title);
  },
};

async function openPanel(url: string, title: string) {
    // wp-admin iframe'e izin vermez (X-Frame-Options); ayrı pencere açılır.
    // "FLXApp/" user agent'ı Flux App'nın gömülü görünümünü (menüsüz panel) açar.
    const w = new WebviewWindow(`panel-${++panelSeq}`, {
      url,
      title: `${title} · ${brand.name}`,
      width: 1200,
      height: 820,
      userAgent: embedUA(),
    });
    await new Promise<void>((res, rej) => {
      void w.once('tauri://created', () => res());
      void w.once('tauri://error', (e) => rej(new Error(String(e.payload))));
    });
}
