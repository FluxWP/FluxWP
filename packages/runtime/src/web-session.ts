// Webview fallback decisions (plan §9): SSO address, which account owns the WP cookie of a host,
// navigation classification and the bridge message whitelist. Mobile (react-native-webview) and
// desktop (Tauri embedWebView) apply these decisions; neither decides on its own.
import { adminPath, flxapp, trimEnd, trimStart, type Account, type ApiClient } from '@fluxwp/core';
import { safeAdminPath } from '@fluxwp/manifest';
import { routeForAdminPath, type ResolveEnv, type Route } from './resolve';

/** `FLXApp/<version> (mobile; <brand>; ios)`: flx-app hides the admin chrome for this UA (embed.php). */
export function embedUserAgent(p: { version: string; surface: 'mobile' | 'desktop'; brand: string; os: string }): string {
  return `FLXApp/${p.version} (${p.surface}; ${p.brand}; ${p.os})`;
}

const owners = new Map<string, string>();

export class WebSessionManager {
  constructor(private account: Account, private api: ApiClient, private webSession: boolean) {}

  private get host(): string {
    return new URL(this.account.siteUrl).host;
  }

  /** Full admin URL for a wp-admin relative path. */
  adminUrl(path: string): string {
    return trimEnd(this.account.siteUrl) + '/wp-admin/' + trimStart(path);
  }

  /**
   * Address to load. With web_session on, every open gets a one-time SSO URL (60 s), which also
   * re-points the host's WP cookie to this account when another account on the same host used it last.
   */
  async open(path: string): Promise<{ url: string; sso: boolean }> {
    const p = safeAdminPath(path) ?? 'index.php';
    if (!this.webSession || this.account.authKind === 'apppass') return { url: this.adminUrl(p), sso: false };
    const { url } = await flxapp(this.api).session(p);
    owners.set(this.host, this.account.id);
    return { url, sso: true };
  }

  /** Another account signed in to this host in the webview after us: the next open must SSO again. */
  ownsCookie(): boolean {
    return owners.get(this.host) === this.account.id;
  }

  async end(): Promise<void> {
    if (owners.get(this.host) === this.account.id) owners.delete(this.host);
    try {
      await this.api('flxapp/v1/session/end', { method: 'POST' });
    } catch {
      /* older flx-app: nothing to end server-side */
    }
  }
}

export type NavDecision =
  | { action: 'allow' }
  | { action: 'native'; route: Route }
  | { action: 'browser'; url: string }
  | { action: 'system'; url: string }
  | { action: 'relogin' }
  | { action: 'block'; reason: 'logout' | 'scheme' };

const SYSTEM = /^(tel|mailto|sms|whatsapp|geo|maps):/i;

const SSO_ACTIONS = new Set(['flxapp_sso', 'flxapp_session']);

export interface NavOptions {
  siteUrl: string;
  env: ResolveEnv;
  allowHosts?: string[];
  /** The one-time SSO address just loaded (always allowed). */
  ssoUrl?: string | null;
  /** bootstrap `auth.login_url`: custom login page (Flux Speed /fluxadmin/). */
  loginUrl?: string | null;
}

/** Login page hit outside an SSO hand-off → the WP cookie session dropped. */
function isLoginPage(u: URL, loginUrl?: string | null): boolean {
  if (/\/wp-login\.php$/.test(u.pathname)) return true;
  if (!loginUrl) return false;
  try {
    const l = new URL(loginUrl);
    return l.origin === u.origin && trimEnd(u.pathname) === trimEnd(l.pathname);
  } catch {
    return false;
  }
}

/**
 * `webview.allow_hosts` comes from the site itself, so a compromised site must not be able to open the
 * webview (and its shared cookies) onto another host. Only the site's own host family counts: the same
 * host with/without `www.` and its subdomains, same scheme and port. Everything else is ignored.
 */
export function isTrustedSiteHost(u: URL, site: URL, allowHosts?: string[]): boolean {
  if (u.origin === site.origin) return true;
  if (u.protocol !== site.protocol || u.port !== site.port) return false;
  const base = site.hostname.toLowerCase().replace(/^www\./, '');
  const h = u.hostname.toLowerCase();
  if (h !== base && h !== 'www.' + base && !h.endsWith('.' + base)) return false;
  return (allowHosts ?? []).some((a) => a.toLowerCase() === u.host.toLowerCase());
}

/** What to do when the webview is about to load `url` (onShouldStartLoadWithRequest / on_navigation). */
export function classifyNavigation(url: string, opts: NavOptions): NavDecision {
  if (SYSTEM.test(url) || /^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(url)) return { action: 'system', url };
  if (/^(about:blank|data:|blob:)/i.test(url)) return { action: 'allow' };
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { action: 'block', reason: 'scheme' };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { action: 'block', reason: 'scheme' };
  const site = new URL(opts.siteUrl);
  const sameSite = isTrustedSiteHost(u, site, opts.allowHosts);
  if (!sameSite) return { action: 'browser', url };
  if (opts.ssoUrl && url === opts.ssoUrl) return { action: 'allow' };
  if (isLoginPage(u, opts.loginUrl)) {
    const action = u.searchParams.get('action') ?? '';
    if (action === 'logout') return { action: 'block', reason: 'logout' };
    if (SSO_ACTIONS.has(action)) return { action: 'allow' };
    return { action: 'relogin' };
  }
  if (u.pathname.includes('/wp-admin/')) {
    const route = routeForAdminPath(adminPath(u.pathname + u.search), opts.env);
    // A route whose screen is itself a web page stays in this webview. Pushing it would open a new
    // webview on the same page, which SSO-redirects here again: an endless push (spinner / error).
    if (route && route.kind !== 'web' && route.kind !== 'none') return { action: 'native', route };
  }
  return { action: 'allow' };
}

export type BridgeMessage =
  | { type: 'title'; title: string }
  | { type: 'route'; path: string }
  | { type: 'toast'; text: string; tone?: 'ok' | 'error' }
  | { type: 'counts'; counts: Record<string, number> }
  | { type: 'close' }
  | BridgeDialog;

/**
 * A site window the app opens natively (flx-app `embed-native.js`, mobile 1.0.2+): flxDialog confirm/alert/prompt,
 * a plain confirmation window of a React screen (`choice`: its ≤3 buttons) or a React menu (`menu`: ≤20 items,
 * an action sheet). Mobile 1.0.5+: the shared searchable dropdown (`select`: ≤400 options with `selected`/`hint`/
 * `group`/`disabled`, opened as the app's own sheet with search). Answer with `dialogAnswer` (`index` = chosen
 * button/item/option, -1 = dismissed).
 */
export interface BridgeDialog {
  type: 'dialog';
  id: string;
  kind: 'confirm' | 'alert' | 'prompt' | 'choice' | 'menu' | 'select';
  title: string;
  message: string;
  ok?: string;
  cancel?: string;
  danger?: boolean;
  value?: string;
  placeholder?: string;
  buttons?: { label: string; danger?: boolean; cancel?: boolean; selected?: boolean; hint?: string; group?: string; disabled?: boolean }[];
}

/** The page's answer to a `dialog` (posted into the webview). */
export function dialogAnswer(id: string, a: { ok: boolean; value?: string; index?: number }): string {
  return JSON.stringify({ type: 'flxapp:dialog', id, ok: a.ok, ...(a.value !== undefined ? { value: a.value } : {}), ...(a.index !== undefined ? { index: a.index } : {}) });
}

/** Whitelisted postMessage payloads from flx-app's embed bridge; anything else is ignored. */
export function parseBridgeMessage(raw: unknown): BridgeMessage | null {
  let m: unknown = raw;
  if (typeof raw === 'string') {
    if (raw.length > 60_000) return null;
    try {
      m = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!m || typeof m !== 'object') return null;
  const o = m as Record<string, unknown>;
  const s = (x: unknown, max = 300) => (typeof x === 'string' ? x.slice(0, max) : null);
  switch (o.type) {
    case 'title':
      return s(o.title) !== null ? { type: 'title', title: s(o.title)! } : null;
    case 'route':
      return s(o.path, 500) !== null ? { type: 'route', path: s(o.path, 500)! } : null;
    case 'toast':
      return s(o.text) !== null ? { type: 'toast', text: s(o.text)!, ...(o.tone === 'error' || o.tone === 'bad' ? { tone: 'error' as const } : {}) } : null;
    case 'dialog': {
      const id = s(o.id, 40);
      const kind = o.kind;
      if (!id || (kind !== 'confirm' && kind !== 'alert' && kind !== 'prompt' && kind !== 'choice' && kind !== 'menu' && kind !== 'select')) return null;
      const sel = kind === 'select';
      const buttons = Array.isArray(o.buttons)
        ? o.buttons
            .slice(0, sel ? 400 : kind === 'menu' ? 20 : 3)
            .filter((b): b is Record<string, unknown> => !!b && typeof b === 'object' && typeof (b as Record<string, unknown>).label === 'string')
            .map((b) =>
              sel
                ? { label: s(b.label, 120)!, ...(b.selected === true ? { selected: true } : {}), ...(b.disabled === true ? { disabled: true } : {}), ...(s(b.hint, 120) ? { hint: s(b.hint, 120)! } : {}), ...(s(b.group, 80) ? { group: s(b.group, 80)! } : {}) }
                : { label: s(b.label, 40)!, danger: b.danger === true, cancel: b.cancel === true },
            )
        : undefined;
      if ((kind === 'choice' || kind === 'menu' || sel) && !buttons?.length) return null;
      const opt = (k: string, max: number) => (s(o[k], max) ? { [k]: s(o[k], max)! } : {});
      return { type: 'dialog', id, kind, title: s(o.title, 120) ?? '', message: s(o.message, 600) ?? '', ...opt('ok', 40), ...opt('cancel', 40), ...opt('value', 500), ...opt('placeholder', 120), ...(o.danger === true ? { danger: true } : {}), ...(buttons ? { buttons } : {}) };
    }
    case 'counts': {
      if (!o.counts || typeof o.counts !== 'object') return null;
      const counts: Record<string, number> = {};
      for (const [k, x] of Object.entries(o.counts as Record<string, unknown>).slice(0, 100)) if (typeof x === 'number' && Number.isFinite(x)) counts[k.slice(0, 64)] = x;
      return { type: 'counts', counts };
    }
    case 'close':
      return { type: 'close' };
    default:
      return null;
  }
}
