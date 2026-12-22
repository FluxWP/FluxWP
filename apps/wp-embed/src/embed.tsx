// The wp-admin mount shared by the FluxWP screens bundle (index.tsx) and the shared runtime (runtime.tsx):
// one React root per screen element, cookie + nonce client, Flux Admin theme, one React Query cache per bundle.
import { Component, Fragment, StrictMode, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { brand, createClient, createI18n, setPlatform, memoryStore } from '@fluxwp/core';
import type { BrandColors } from '@fluxwp/tokens';
import { toCssVars } from '@fluxwp/tokens';
import { ModuleHostProvider, type ModuleHost } from '@fluxwp/modules/src/host';
import { flxQueryRetry, flxRetryDelay, flxStoreRecord, isFlxTransientError } from '@fluxwp/graphql';
import { FlxStoreRecording, syncFlxQueryCache } from '@fluxwp/graphql/screen';
import { siteFromRest, withGraphQLEndpoint } from './site';
import { NetStatus } from './net-status';

/** Where the mount finds screens: FluxWP's own (index.tsx) or the ones plugins register (runtime.tsx). */
export interface ScreenSource {
  get: (id: string) => ComponentType | undefined;
  preload: (id: string) => Promise<void>;
  /** Called once for every i18next instance the mount creates (runtime.tsx adds plugin translations). */
  i18n?: (inst: ReturnType<typeof createI18n>) => void;
}

export interface EmbedApi {
  mount: (el: HTMLElement, o: MountOptions) => () => void;
  unmount: (el: HTMLElement) => boolean;
  preload: (module: string) => Promise<void>;
  setNonce: (nonce: string) => void;
}

export interface MountOptions {
  /** flxapp_modules id'si, ör. 'flxc-inbox'. */
  module: string;
  /** REST kökü (rest_url()), ör. https://site.org/wp-json/ */
  rest: string;
  /** GraphQL URL of the site (`/graphql`; `/?graphql=1` on plain permalinks). Empty: next to `/wp-json/`. */
  graphql?: string;
  /** wp_create_nonce('wp_rest') */
  nonce: string;
  locale?: string;
  /** 'admin': follows Flux Admin's light / dark switch (html.flxa-dark), also when it changes on the page. */
  theme?: 'auto' | 'light' | 'dark' | 'admin';
  colors?: Partial<BrandColors>;
  /** Geliştirme/test: gerçek sunucu yerine bu fetch. */
  fetchImpl?: typeof fetch;
  /** Ekran başlığı ve geri dönüş için (ModuleHost'a aynen geçer). */
  siteName?: string;
  adminUrl?: string;
  appIcon?: string;
  appDesc?: string;
  /** Paketin sol menüdeki adı ("Performans"); ürün adıyla başlıklanan ekranlar bunu gösterir. */
  menuTitle?: string;
  /** Eklentinin vurgu rengi (--brand). */
  accent?: string;
  /** Flux AI ortak sohbeti sayfada yüklü. */
  aiEmbed?: boolean;
  /** İlk sayfa (WP alt menüsü), ör. 'dashboard'. */
  startPage?: string;
  /** Eski: klasik sayfası henüz kalkmamış paketlerin geçiş bağlantısı. Klasik ekranı kalkan paket vermez. */
  classicUrl?: string;
  /** Small values the plugin's page hands to its screen (ModuleHost.data). */
  data?: Record<string, unknown>;
  /**
   * wp-admin screen shell (Flux GraphQL): the queries the server preloaded for this screen. The screen's
   * first queries are recorded; when they differ, they are sent to `url` so the next load preloads them.
   */
  learn?: { url: string; key: string; known: string[] };
}

/** Queries a screen sends in its first moments count as its first queries. */
const LEARN_MS = 2500;

/** Times a crashed screen comes back by itself after the site answers again (a render bug would loop). */
const AUTO_RECOVER_MAX = 3;
/** How often a screen that broke while the site was unreachable asks again. */
const GUARD_POLL_MS = 10_000;

/** Reads that last failed with a transient error (maintenance, network), on screen or not. */
const transientReads = (qc: QueryClient) =>
  qc
    .getQueryCache()
    .getAll()
    .filter((q) => isFlxTransientError(q.state.error) || isFlxTransientError(q.state.fetchFailureReason));

/**
 * A screen whose code cannot load (stale cached file, failed chunk, runtime error) used to leave a blank page.
 * This shows what happened and the ways out instead: try again in place, or reload. There is no classic
 * screen to fall back to. (A bundle that cannot load at all is caught by flx-graphql
 * flx_admin_screen_failsafe() with the same text.)
 *
 * When reads were failing as the screen broke (the site in maintenance during a plugin update), it says
 * so and comes back by itself as soon as a read succeeds again.
 */
class ScreenGuard extends Component<
  { i18n: ReturnType<typeof createI18n>; qc: QueryClient; children: ReactNode },
  { failed: boolean; transient: boolean; attempt: number }
> {
  state = { failed: false, transient: false, attempt: 0 };
  private recovered = 0;
  private unsub: (() => void) | null = null;
  private timer = 0;

  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error('[FluxWP] screen failed to load', error);
    const transient = transientReads(this.props.qc).length > 0;
    this.setState({ transient });
    if (transient) this.watch();
  }
  componentWillUnmount() {
    this.stop();
  }
  private stop() {
    this.unsub?.();
    this.unsub = null;
    if (this.timer) window.clearInterval(this.timer);
    this.timer = 0;
  }
  /**
   * Reads were failing as the screen broke: the screen is unmounted now, so nothing reads; ask the site
   * again now and then, and bring the screen back as soon as a read succeeds.
   */
  private watch() {
    this.stop();
    if (this.recovered >= AUTO_RECOVER_MAX) return;
    const qc = this.props.qc;
    this.unsub = qc.getQueryCache().subscribe((ev) => {
      if (ev.type === 'updated' && ev.action.type === 'success' && this.state.failed) {
        this.recovered++;
        this.retry();
      }
    });
    const again = () => {
      const hashes = new Set(transientReads(qc).map((q) => q.queryHash));
      if (hashes.size) void qc.refetchQueries({ predicate: (q) => hashes.has(q.queryHash) }).catch(() => undefined);
    };
    this.timer = window.setInterval(again, GUARD_POLL_MS);
  }
  private retry = () => {
    this.stop();
    this.setState((s) => ({ failed: false, transient: false, attempt: s.attempt + 1 }));
  };
  render() {
    // A new key remounts the screen on "Try again", so it starts from a clean state.
    if (!this.state.failed) return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
    const { t } = this.props.i18n;
    const btn = { padding: '8px 14px', borderRadius: 8, border: '1px solid currentColor', background: 'transparent', color: 'inherit', cursor: 'pointer', font: 'inherit', textDecoration: 'none' } as const;
    return (
      <div role="alert" style={{ maxWidth: 520, margin: '48px auto', padding: 24, textAlign: 'center', color: 'var(--flux-text, inherit)' }}>
        <h2 style={{ margin: '0 0 8px', font: 'inherit', fontSize: 18, fontWeight: 600 }}>{t('screenLoadError.title')}</h2>
        <p style={{ margin: '0 0 16px', opacity: 0.8 }}>{this.state.transient ? t('screenLoadError.unavailable') : t('screenLoadError.body')}</p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" style={{ ...btn, fontWeight: 600 }} onClick={this.retry}>
            {t('screenLoadError.retry')}
          </button>
          <button type="button" style={btn} onClick={() => location.reload()}>
            {t('screenLoadError.reload')}
          </button>
        </div>
      </div>
    );
  }
}

export function createEmbed(screens: ScreenSource): EmbedApi {
  let nonce = '';
  const roots = new Map<HTMLElement, () => void>();

  /**
   * One React Query cache per bundle, kept across mounts: going from one screen to another in the same tab
   * (the Flux GraphQL screen navigator) shows what was already read at once. Reads younger than the stale
   * time are not sent again; older ones show and refresh in the background.
   */
  let sharedQc: QueryClient | null = null;
  function queryClient(): QueryClient {
    sharedQc ??= new QueryClient({
      defaultOptions: {
        queries: {
          // Maintenance (a plugin update), a dropped connection or a proxy timeout is retried for a couple of
          // minutes; access and input errors are not retried; anything else once (flxQueryRetry).
          retry: flxQueryRetry,
          retryDelay: flxRetryDelay,
          refetchOnWindowFocus: true,
          staleTime: 30_000,
          gcTime: 15 * 60_000,
        },
      },
    });
    return sharedQc;
  }

  const i18ns = new Map<string, ReturnType<typeof createI18n>>();
  function i18nFor(locale: string) {
    let i = i18ns.get(locale);
    if (!i) {
      i = createI18n(locale);
      screens.i18n?.(i);
      i18ns.set(locale, i);
    }
    return i;
  }

  /** The wp-admin screen navigator (Flux GraphQL, assets/js/screens.js), when the page has it. */
  interface FlxScreensNav {
    go: (url: string) => boolean;
    setNonce?: (nonce: string) => void;
    nonce?: string;
    fetch?: typeof fetch;
  }
  const screensNav = (): FlxScreensNav | undefined => (window as { FlxScreens?: FlxScreensNav }).FlxScreens;

  function Themed({ el, theme }: { el: HTMLElement; theme: NonNullable<MountOptions['theme']> }) {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const [dark, setDark] = useState(mq.matches);
    useEffect(() => {
      const on = (e: MediaQueryListEvent) => setDark(e.matches);
      mq.addEventListener('change', on);
      return () => mq.removeEventListener('change', on);
    }, [mq]);
    const html = document.documentElement;
    const [adminDark, setAdminDark] = useState(html.classList.contains('flxa-dark'));
    useEffect(() => {
      if (theme !== 'admin') return;
      const obs = new MutationObserver(() => setAdminDark(html.classList.contains('flxa-dark')));
      obs.observe(html, { attributes: true, attributeFilter: ['class'] });
      return () => obs.disconnect();
    }, [html, theme]);
    const mode = theme === 'auto' ? (dark ? 'dark' : 'light') : theme === 'admin' ? (adminDark ? 'dark' : 'light') : theme;
    useEffect(() => void (el.dataset.theme = mode), [el, mode]);
    return null;
  }

  function learnFirstQueries(o: MountOptions, screen: symbol): () => void {
    const l = o.learn;
    if (!l?.url || !l.key) return () => undefined;
    const stop = flxStoreRecord(screen);
    let sent = false;
    // Sent after LEARN_MS, or earlier when the user leaves the screen (another page, the navigator).
    const send = (whole: boolean) => {
      if (sent) return;
      sent = true;
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', leave);
      const keys = stop();
      // Nothing new: the server's list already covers this visit.
      if (!keys.some((k) => !l.known.includes(k))) return;
      // A visit that ended early may not have asked for everything yet: it only adds to the list.
      const list = whole ? keys : [...new Set([...l.known, ...keys])];
      const body = new FormData();
      body.append('action', 'flx_screen_learn');
      body.append('_wpnonce', screensNav()?.nonce || nonce);
      body.append('key', l.key);
      for (const k of list.slice(0, 10)) body.append('keys[]', k);
      if (navigator.sendBeacon?.(l.url, body)) return;
      void fetch(l.url, { method: 'POST', body, credentials: 'same-origin', keepalive: true }).catch(() => undefined);
    };
    const leave = () => send(false);
    const timer = window.setTimeout(() => send(true), LEARN_MS);
    window.addEventListener('pagehide', leave);
    return leave;
  }

  function mount(el: HTMLElement, o: MountOptions): () => void {
    const Screen = screens.get(o.module);
    if (!Screen) throw new Error(`FluxModules: unknown module ${o.module}`);
    // The navigator holds the newest nonce of the page (a screen may have renewed it).
    nonce = screensNav()?.nonce || o.nonce;
    const site = siteFromRest(o.rest);
    setPlatform({
      kind: 'web',
      fetch: o.fetchImpl ?? ((...a) => fetch(...a)),
      secure: memoryStore(),
      storage: memoryStore(),
      openExternal: async (u) => void window.open(u, '_blank', 'noopener'),
      prepareOAuthRedirect: async () => {
        throw new Error('oauth_unsupported');
      },
    });
    const client = withGraphQLEndpoint(
      createClient({
        siteUrl: site,
        fetchImpl: o.fetchImpl ?? screensNav()?.fetch,
        credentials: 'same-origin',
        getCredentials: async () => null,
        extraHeaders: () => ({ 'X-WP-Nonce': screensNav()?.nonce || nonce }),
      }),
      o.graphql,
    );
    const host: ModuleHost = {
      mode: 'wp',
      client,
      siteUrl: site,
      scope: 'wp',
      // Another Flux screen opens in place (navigator); other wp-admin pages load as usual.
      openUrl: (u) => {
        if (screensNav()?.go(u)) return;
        if (u.startsWith(location.origin)) location.href = u;
        else window.open(u, '_blank', 'noopener');
      },
      // Test ortamında (sahte fetch) medya da istemciden geçsin; gerçek WP'de çerezli adres doğrudan.
      blobMedia: !!o.fetchImpl,
      setNonce: (n) => {
        nonce = n;
        screensNav()?.setNonce?.(n);
      },
      siteName: o.siteName,
      adminUrl: o.adminUrl,
      appIcon: o.appIcon,
      appDesc: o.appDesc,
      appMenuTitle: o.menuTitle,
      aiEmbed: o.aiEmbed,
      startPage: o.startPage || undefined,
      classicUrl: o.classicUrl,
      data: o.data,
    };
    const colors = { ...brand.colors, ...o.colors };
    el.classList.add('flux-root');
    if (o.accent) el.style.setProperty('--brand', o.accent);
    const html = document.documentElement;
    let applied = '';
    const apply = () => {
      const mode = el.dataset.theme === 'dark' ? 'dark' : 'light';
      // The panel's colours, unless the screen's own light / dark switch (Tasks, Studio) differs from the panel's.
      const panel = html.classList.contains('flxa-dark') === (mode === 'dark');
      if (applied === mode + panel) return;
      applied = mode + panel;
      for (const [k, v] of Object.entries(toCssVars(mode, colors, panel))) el.style.setProperty(k, v);
    };
    const obs = new MutationObserver(apply);
    obs.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
    obs.observe(html, { attributes: true, attributeFilter: ['class'] });
    apply();

    const qc = queryClient();
    syncFlxQueryCache(qc);
    const i18n = i18nFor(o.locale ?? document.documentElement.lang);
    el.dir = i18n.language === 'ar' ? 'rtl' : 'ltr';
    const screen = Symbol(o.module);
    const unlearn = learnFirstQueries(o, screen);
    const root = createRoot(el);
    root.render(
      <StrictMode>
        <I18nextProvider i18n={i18n}>
          <QueryClientProvider client={qc}>
            <ModuleHostProvider value={host}>
              <Themed el={el} theme={o.theme ?? 'auto'} />
              <NetStatus i18n={i18n} />
              <ScreenGuard i18n={i18n} qc={qc}>
                <FlxStoreRecording.Provider value={screen}>
                  <Screen />
                </FlxStoreRecording.Provider>
              </ScreenGuard>
            </ModuleHostProvider>
          </QueryClientProvider>
        </I18nextProvider>
      </StrictMode>,
    );
    const stop = () => {
      unlearn();
      obs.disconnect();
      root.unmount();
      roots.delete(el);
    };
    roots.set(el, stop);
    return stop;
  }

  /** Loads a screen's code ahead of mount(): the screen then paints without a loading fallback. */
  function preload(module: string): Promise<void> {
    return screens.preload(module);
  }

  /** Unmounts the screen in `el` (the navigator, before it shows the next screen). */
  function unmount(el: HTMLElement): boolean {
    const stop = roots.get(el);
    if (!stop) return false;
    stop();
    return true;
  }

  /** Sunucu yeni nonce verdiğinde (ör. /sync cevabı) güncelle. */
  function setNonce(n: string) {
    nonce = n;
    screensNav()?.setNonce?.(n);
  }

  return { mount, unmount, preload, setNonce };
}
