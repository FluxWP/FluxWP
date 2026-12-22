// Flux Tasks ana ekranı (WP assets/js/pages.js karşılığı): sol menü (Benim görevlerim, Bildirimler, proje ağacı),
// görünüm sekmeleri, araç çubuğu, liste/pano/takvim, bildirim kutusu, görev penceresi. Görünüm ReUI parçalarından, düzen tasks.css'ten gelir.
import { takeReplace } from './nav';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { brand, type FlxgList, type FlxgNotif, type FlxgView } from '@fluxwp/core';
import { useSiteTheme } from '@fluxwp/runtime';
import { flxgGraphQL } from '@fluxwp/graphql/flx-tasks';
import { useHost } from '../host';
import { addDays, dayKey, rank, store, FlxgEngine, type FlxgDocRef, type FlxgPreload, type Route } from './engine';
import { addMenu, folderMenu, listMenu, listSettings, Skel, spaceMenu, spaceModal, tree, treeDragProps, treeDropProps } from './admin';
import { AiPanel, DashboardPage, openAI, ProfilePage, SettingsPage, themeMenu, useThemeMode } from './pages';
import { DocPage, docMenu, newDoc, useDocBridge } from './docs';
import { loadYtgLang, setYtgLang, tt, flxgLocale, ytgLangReady } from './i18n';
import { ago, Avatar, cls, cv, fullTime, Ic, Ui, FlxgCtx, useYtg, type Ctx } from './ui';
import { Button, Segmented, Sheet, SheetContent, SheetTitle, Skeleton } from '@fluxwp/ui/reui';
import { Layer } from './layer';
import { BoardView, BulkBar, CalendarView, EmptyState, ListView, quickCreate, Toolbar } from './views';
import { GanttView } from './gantt';
import { TaskDrawer } from './TaskModal';
import './tasks.css';

/* ---------------- Adres ⇄ yönlendirme (WP'de #/list/3/v/5/t/9, uygulamada yerel kayıt) ---------------- */
function parseHash(h: string): Partial<Route> {
  const p = h.replace(/^#\/?/, '').split('/');
  const r: Partial<Route> = { page: 'home', id: 0, view: 0, task: 0, pg: 0 };
  let i = 0;
  if (p[0] === 'list' || p[0] === 'space' || p[0] === 'doc') {
    r.page = p[0];
    r.id = +(p[1] ?? 0);
    i = 2;
  } else if (p[0] === 'inbox' || p[0] === 'home' || p[0] === 'dashboard' || p[0] === 'settings' || p[0] === 'profile') {
    r.page = p[0];
    i = 1;
  } else if (p[0] === 'task') {
    r.task = +(p[1] ?? 0);
    return r;
  }
  while (i < p.length) {
    if (p[i] === 'v') r.view = +(p[i + 1] ?? 0);
    if (p[i] === 't') r.task = +(p[i + 1] ?? 0);
    if (p[i] === 'p') r.pg = +(p[i + 1] ?? 0);
    i += 2;
  }
  return r;
}
function toHash(r: Route) {
  let h = '#/' + (r.page === 'list' || r.page === 'space' || r.page === 'doc' ? r.page + '/' + r.id : r.page);
  if (r.view && (r.page === 'list' || r.page === 'space' || r.page === 'home')) h += '/v/' + r.view;
  if (r.page === 'doc' && r.pg) h += '/p/' + r.pg;
  if (r.task) h += '/t/' + r.task;
  return h;
}

/** The data flx-tasks printed into the page (#flxg-pre), for the first mount only. */
let taken: FlxgPreload | null = null;
function takePreload(): FlxgPreload | null {
  const el = document.getElementById('flxg-pre');
  // A render that was thrown away (Suspense while the language loads, StrictMode) asks again: same data.
  if (!el) return taken;
  el.remove();
  try {
    const v = JSON.parse(el.textContent || 'null') as FlxgPreload | null;
    taken = v && v.boot && v.boot.me ? v : null;
  } catch {
    taken = null;
  }
  return taken;
}

/**
 * wp-admin: another Flux screen opens in this one's place, and Tasks, its usage dashboard and its settings are three
 * menu pages. The next visit takes the same data over: it shows at once and only picks up what changed.
 */
let kept: { e: FlxgEngine; scope: string; screens: number } | null = null;

/**
 * The screen's own light / dark switch. In wp-admin the choice goes to the host element: the embed sets the `--flux-*`
 * values of that mode there, so the windows and menus follow too. FluxApp has no such host, see `AppTheme`.
 */
function useTheme(ref: React.RefObject<HTMLElement | null>) {
  const mode = useThemeMode();
  const system = () => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const read = () => {
    const el = ref.current?.parentElement?.closest<HTMLElement>('[data-theme]') ?? document.documentElement;
    const v = el.dataset.theme;
    return v === 'dark' || v === 'light' ? v : system();
  };
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  useEffect(() => {
    setTheme(read());
    const mo = new MutationObserver(() => setTheme(read()));
    mo.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['data-theme'] });
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const f = () => setTheme(read());
    mq?.addEventListener('change', f);
    return () => {
      mo.disconnect();
      mq?.removeEventListener('change', f);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const chosen = useRef(false);
  useLayoutEffect(() => {
    const host = ref.current?.parentElement?.closest<HTMLElement>('.flux-root');
    if (!host) return;
    if (mode !== 'auto') {
      chosen.current = true;
      host.dataset.theme = mode;
    } else if (chosen.current) {
      // Back to "System": the panel's mode, without the panel theme the device's.
      chosen.current = false;
      const page = document.documentElement.classList;
      host.dataset.theme = page.contains('flxa-html') ? (page.contains('flxa-dark') ? 'dark' : 'light') : system();
    }
  }, [mode, ref]);
  return mode === 'auto' ? theme : mode;
}

/** FluxApp: puts the site theme of the screen's mode on the screen, which may differ from the app's. */
function AppTheme({ root, theme }: { root: React.RefObject<HTMLElement | null>; theme: 'light' | 'dark' }) {
  const { colors } = useSiteTheme(theme, brand.colors);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const vars = Object.entries({ ...colors, primaryContrast: colors.onPrimary }).map(([k, v]) => ['--flux-' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()), v] as const);
    vars.forEach(([k, v]) => el.style.setProperty(k, v));
    return () => vars.forEach(([k]) => el.style.removeProperty(k));
  }, [root, theme, colors]);
  return null;
}

export function TasksScreen() {
  const host = useHost();
  const { i18n } = useTranslation();
  setYtgLang(i18n.language);
  const rootRef = useRef<HTMLDivElement>(null);
  const theme = useTheme(rootRef);
  const c = useMemo<Ctx & { open?: Partial<Route> }>(() => {
    const fromWp = () => {
      if (location.hash.length > 2) return parseHash(location.hash);
      if (host.startPage === 'dashboard' || host.startPage === 'settings') return { page: host.startPage } as Partial<Route>;
      // Son açılan liste/proje.
      const m = /^(list|space):(\d+)$/.exec(store.get('last') ?? '');
      if (m) return { page: m[1], id: +m[2]! } as Partial<Route>;
      // Another browser: the scope the server remembers (and preloaded).
      const sc = pre?.scope;
      return sc && sc.type !== 'home' ? ({ page: sc.type, id: sc.id } as Partial<Route>) : {};
    };
    // wp-admin: the plugin printed the first data into the page (flxg_print_preload); read it once.
    const pre = host.mode === 'wp' ? takePreload() : null;
    const initial = host.mode === 'wp' ? fromWp() : (store.json<Partial<Route>>('route-' + host.scope) ?? {});
    const again = host.mode === 'wp' && !pre && kept?.scope === host.scope && kept.e.S.ready ? kept.e : null;
    const e = again ?? new FlxgEngine(flxgGraphQL(host.client), initial);
    if (again) e.api = flxgGraphQL(host.client);
    const ui = new Ui();
    e.onError = ui.fail;
    let firstRoute = false;
    e.onRoute = (r) => {
      if (r.page === 'list' || r.page === 'space') store.set('last', r.page + ':' + r.id);
      if (host.mode === 'wp') {
        const h = toHash(r);
        const rep = takeReplace() || !firstRoute;
        firstRoute = true;
        if (location.hash !== h) (rep ? history.replaceState : history.pushState).call(history, null, '', h);
      } else store.set('route-' + host.scope, JSON.stringify({ ...r, task: 0 }));
    };
    e.onNotify = (list: FlxgNotif[]) => {
      for (const n of list.slice(0, 3))
        host.notify?.({ title: notifText(e, n), body: n.title, onClick: () => void e.go({ page: 'inbox', task: n.task }) });
      host.refreshCounts?.();
    };
    if (pre) {
      try {
        e.hydrate(pre);
      } catch {
        e.S.ready = false;
      }
    }
    return { e, ui, open: again ? initial : undefined };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host.client, host.scope]);
  useEffect(() => {
    taken = null; // Mounted: a later mount (navigator) loads fresh.
    if (host.mode === 'wp') kept = { e: c.e, scope: host.scope, screens: kept?.e === c.e ? kept.screens + 1 : 1 };
    if (c.open) {
      // The last visit's data: open what this address asks for and pick up what changed.
      c.e.S.q = '';
      c.e.S.selected = {};
      c.e.resume();
      void c.e.go(c.open);
    }
    // Started from the page's data: only load what it did not hold, then keep in sync.
    else if (c.e.hydrated && c.e.S.ready) void c.e.start();
    // Shown again after being kept hidden (app): the data is still here, only pick up changes.
    else if (c.e.S.ready) c.e.resume();
    else void c.e.boot();
    c.e.attach(host.realtime);
    const onHash = () => host.mode === 'wp' && void c.e.go(parseHash(location.hash));
    window.addEventListener('hashchange', onHash);
    const vis = () => !document.hidden && c.e.schedule(500);
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('hashchange', onHash);
      document.removeEventListener('visibilitychange', vis);
      // The next Tasks page mounts before this one goes: it may be using the same data by now.
      if (kept?.e === c.e && --kept.screens > 0) return;
      c.e.dispose();
    };
  }, [c, host.mode, host.realtime, host.scope]);

  // A language other than English / Turkish: its words load beside the first data (one small file).
  const langOk = ytgLangReady(i18n.language);
  const [, setLangTick] = useState(0);
  useEffect(() => {
    if (!langOk) void loadYtgLang(i18n.language).then(() => setLangTick((n) => n + 1));
  }, [langOk, i18n.language]);

  return (
    <FlxgCtx.Provider value={c}>
      {langOk ? (
        <>
          <Shell rootRef={rootRef} theme={theme} />
          {host.mode === 'app' && <AppTheme root={rootRef} theme={theme} />}
        </>
      ) : (
        <div ref={rootRef} className="flxg flx-reui" data-theme={theme}>
          <div className="flxg-shell">
            <SideSkeleton />
            <main className="flxg-main">
              <PageSkeleton />
            </main>
          </div>
        </div>
      )}
    </FlxgCtx.Provider>
  );
}

function Shell({ rootRef, theme }: { rootRef: React.RefObject<HTMLDivElement | null>; theme: string }) {
  const c = useYtg();
  const { e } = c;
  const S = e.S;
  const host = useHost();
  const [sideCol, setSideCol] = useState(() => store.get('side-col') === '1');
  const [navOpen, setNavOpen] = useState(false);
  const [sideW, setSideW] = useState(() => {
    const w = Number(store.get('side-w'));
    return w >= 200 && w <= 480 ? w : 0;
  });
  const [resizing, setResizing] = useState(false);
  const mobile = useSyncExternalStore(
    (f) => (window.addEventListener('resize', f), () => window.removeEventListener('resize', f)),
    () => window.innerWidth <= 720,
  );
  const toggleSide = () => {
    if (mobile) return setNavOpen(true);
    store.set('side-col', sideCol ? null : '1');
    setSideCol(!sideCol);
  };
  const setCol = (v: boolean) => (store.set('side-col', v ? '1' : null), setSideCol(v));
  const closeNav = () => setNavOpen(false);
  useEffect(closeNav, [S.route.page, S.route.id]);

  useDocBridge(toggleSide);
  // Kısayollar (WP ile aynı): n yeni görev, / arama.
  useEffect(() => {
    const on = (ev: KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null;
      if (a && (a.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(a.tagName))) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey || !e.S.scope || c.ui.pop || c.ui.modals.length) return;
      const root = rootRef.current;
      if (!root || !root.isConnected) return;
      if (ev.key === 'n') (ev.preventDefault(), quickCreate(c));
      if (ev.key === '/') {
        const sr = root.querySelector<HTMLInputElement>('.flxg-search');
        if (sr) (ev.preventDefault(), sr.focus());
      }
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, [c, e, rootRef]);
  const top = ({ title, extra }: { title: ReactNode; extra?: ReactNode }) => <TopBar title={title} extra={extra} toggleSide={toggleSide} mobile={mobile} />;
  let main: ReactNode;
  if (S.error && !S.ready)
    main = (
      <div className="flxg-empty">
        <div className="flxg-empty-ic">
          <Ic n="x" s={34} />
        </div>
        <p>{S.error}</p>
        <Button type="button" variant="outline" onClick={() => ((S.error = ''), void e.boot())}>
          {tt("Try again")}
        </Button>
      </div>
    );
  else if (!S.ready) main = <PageSkeleton />;
  else if (S.route.page === 'inbox') main = <Inbox toggleSide={toggleSide} mobile={mobile} />;
  else if (S.route.page === 'dashboard') main = <DashboardPage Top={top} />;
  else if (S.route.page === 'settings') main = <SettingsPage Top={top} />;
  else if (S.route.page === 'profile') main = <ProfilePage Top={top} />;
  else if (S.route.page === 'doc') main = <DocPage key={S.route.id} skeleton={<PageSkeleton />} toggleSide={toggleSide} />;
  else main = <ScopePage toggleSide={toggleSide} mobile={mobile} />;

  const side = <Side closeNav={closeNav} hide={() => setCol(true)} setW={setSideW} setResizing={setResizing} collapse={() => setCol(true)} />;
  return (
    <div
      ref={rootRef}
      className={cls('flxg flx-reui', sideCol && 'side-collapsed', resizing && 'is-side-resizing')}
      data-theme={theme}
      style={sideW ? ({ ['--side-w' as string]: sideW + 'px' } as React.CSSProperties) : undefined}
      onPointerDown={() => e.touchInput()}
      onKeyDown={() => e.touchInput()}
    >
      <div className="flxg-shell">
        {!S.ready ? (
          <SideSkeleton />
        ) : !mobile ? (
          side
        ) : (
          <Sheet open={navOpen} onOpenChange={setNavOpen}>
            <SheetContent side="left" showCloseButton={false} className="flxg-side-sheet" data-flxa-modal="" aria-describedby={undefined}>
              <SheetTitle className="sr-only">{tt("Menu")}</SheetTitle>
              {side}
            </SheetContent>
          </Sheet>
        )}
        <main className="flxg-main">{main}</main>
      </div>
      {S.ready && <TaskDrawer />}
      {S.ready && <AiPanel embed={!!host.aiEmbed} dark={theme === 'dark'} />}
      <Layer />
    </div>
  );
}

/** The side menu's frame while the first data is on its way (app; wp-admin gets the data with the page). */
function SideSkeleton() {
  const host = useHost();
  return (
    <aside className="flxg-side" aria-busy="true">
      <div className="flxg-brand">
        {host.appIcon ? (
          <img className="flxg-brand-logo" src={host.appIcon} alt="" />
        ) : (
          <span className="flxg-brand-mark">
            <Ic n="check" s={16} />
          </span>
        )}
        <div className="flxg-brand-text">
          <b>{tt("Tasks")}</b>
          <span>{host.siteName ?? ''}</span>
        </div>
      </div>
      <nav className="flxg-nav">
        <span className="flxg-nav-item">
          <Ic n="home" s={17} />
          <span className="flxg-nav-label">{tt("My tasks")}</span>
        </span>
        <span className="flxg-nav-item">
          <Ic n="inbox" s={17} />
          <span className="flxg-nav-label">{tt("Notifications")}</span>
        </span>
      </nav>
      <div className="flxg-side-sk">
        {['45%', '70%', '62%', '74%', '58%'].map((w, i) => (
          <Skeleton key={i} style={{ width: w }} />
        ))}
      </div>
    </aside>
  );
}

function PageSkeleton() {
  return (
    <div className="flxg-content">
      <header className="flxg-top">
        <div className="flxg-top-title">
          <Skeleton />
        </div>
      </header>
      <div className="flxg-page-sk">
        {['35%', '80%', '72%', '86%', '64%', '78%'].map((w, i) => (
          <Skeleton key={i} style={{ width: w }} />
        ))}
      </div>
    </div>
  );
}

/* ---------------- Sol menü ---------------- */
function useTreeMap(k: 'sp-open' | 'collapsed') {
  const m = useSyncExternalStore(tree.subscribe, () => store.get(k) ?? '{}', () => '{}');
  return useMemo(() => {
    try {
      return JSON.parse(m) as Record<string, 1>;
    } catch {
      return {};
    }
  }, [m]);
}
function Side({ closeNav, hide, setW, setResizing, collapse }: { closeNav: () => void; hide: () => void; setW: (w: number) => void; setResizing: (b: boolean) => void; collapse: () => void }) {
  const c = useYtg();
  const { e } = c;
  const S = e.S;
  const host = useHost();
  const r = S.route;
  const sideRef = useRef<HTMLElement>(null);
  const spOpen = useTreeMap('sp-open');
  const col = useTreeMap('collapsed');
  const [treeDrag, setTreeDrag] = useState(false);
  // Yeni bir sayfaya gelince o sayfanın projesi (ve klasörü) açılır; sonra kullanıcı kapatabilir.
  const auto = useRef('');
  useEffect(() => {
    const key = r.page + r.id;
    if (auto.current === key) return;
    auto.current = key;
    const obj = r.page === 'list' ? e.list(r.id) : r.page === 'doc' ? e.doc(r.id) : null;
    const sid = r.page === 'space' ? r.id : obj ? obj.space_id : 0;
    if (sid && !spOpen[sid]) tree.set('sp-open', sid, true);
    if (obj?.folder_id && col['f' + obj.folder_id]) tree.set('collapsed', 'f' + obj.folder_id, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.page, r.id]);
  const go = (route: Partial<Route>) => {
    closeNav();
    void e.go(route);
  };
  const mkDoc = (space: number, folder: number) => newDoc(c, space, folder);
  const listRow = (l: FlxgList) => (
    <div
      key={'l' + l.id}
      className={cls('flxg-tree-row', 'is-list', r.page === 'list' && r.id === l.id && 'is-active')}
      {...(rank(l.role) >= 4 ? treeDragProps({ list: l }, setTreeDrag) : {})}
    >
      <a className="flxg-tree-link" href={'#/list/' + l.id} onClick={(ev) => (ev.preventDefault(), go({ page: 'list', id: l.id }))}>
        {l.kind === 'meeting' ? <Ic n="meeting" s={14} /> : <span className="flxg-dot" style={{ background: l.color }} />}
        <span className="flxg-tree-name">{l.name}</span>
        {l.access === 'members' && <Ic n="lock" s={12} cls="flxg-lock" />}
      </a>
      {rank(l.role) >= 4 && (
        <Button type="button" variant="ghost" size="icon-sm" className="flxg-tree-more" aria-label={tt("List menu")} onClick={(ev) => listMenu(c, ev.currentTarget, l)}>
          <Ic n="dots" s={15} />
        </Button>
      )}
    </div>
  );
  const docRow = (d: FlxgDocRef) => (
    <div key={'d' + d.id} className={cls('flxg-tree-row', 'is-list', 'is-doc', r.page === 'doc' && r.id === d.id && 'is-active')}>
      <a className="flxg-tree-link" href={'#/doc/' + d.id} onClick={(ev) => (ev.preventDefault(), go({ page: 'doc', id: d.id }))}>
        <Ic n="doc" s={15} cls="flxg-doc-tic" />
        <span className="flxg-tree-name">{d.title}</span>
      </a>
      {rank(d.role) >= 3 && (
        <Button type="button" variant="ghost" size="icon-sm" className="flxg-tree-more" aria-label={tt("Document menu")} onClick={(ev) => docMenu(c, ev.currentTarget, d)}>
          <Ic n="dots" s={15} />
        </Button>
      )}
    </div>
  );
  const unread = S.unread;
  const can = S.me?.can;
  const canSort = S.spaces.length > 1;
  const mode = useThemeMode();
  return (
    <aside ref={sideRef} className={cls('flxg-side', treeDrag && 'is-tree-drag')}>
      <div className="flxg-brand">
        {host.appIcon ? (
          <img className="flxg-brand-logo" src={host.appIcon} alt="" />
        ) : (
          <span className="flxg-brand-mark">
            <Ic n="check" s={16} />
          </span>
        )}
        <div className="flxg-brand-text">
          <b>{tt("Tasks")}</b>
          <span>{host.siteName ?? ''}</span>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" className="flxg-only-mobile" aria-label={tt("Close")} onClick={closeNav}>
          <Ic n="x" s={18} />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" className="flxg-side-hide" title={tt("Hide sidebar")} aria-label={tt("Hide sidebar")} onClick={hide}>
          <Ic n="sidebar" s={17} />
        </Button>
      </div>
      <nav className="flxg-nav">
        <a className={cls('flxg-nav-item', r.page === 'home' && 'is-active')} href="#/home" onClick={(ev) => (ev.preventDefault(), go({ page: 'home' }))}>
          <Ic n="home" s={17} />
          <span className="flxg-nav-label">{tt("My tasks")}</span>
        </a>
        <a className={cls('flxg-nav-item', r.page === 'inbox' && 'is-active')} href="#/inbox" onClick={(ev) => (ev.preventDefault(), go({ page: 'inbox' }))}>
          <Ic n="inbox" s={17} />
          <span className="flxg-nav-label">{tt("Notifications")}</span>
          {unread > 0 && <span className="flxg-count">{unread > 99 ? '99+' : unread}</span>}
        </a>
        {can?.ai && (
          <Button type="button" variant="ghost" size={null} className="flxg-nav-item" onClick={() => (closeNav(), openAI())}>
            <Ic n="sparkle" s={17} />
            <span className="flxg-nav-label">{tt("AI assistant")}</span>
          </Button>
        )}
        {can?.manage && (
          <>
            <a className={cls('flxg-nav-item', r.page === 'dashboard' && 'is-active')} href="#/dashboard" onClick={(ev) => (ev.preventDefault(), go({ page: 'dashboard' }))}>
              <Ic n="chart" s={17} />
              <span className="flxg-nav-label">{tt("Usage dashboard")}</span>
            </a>
            <a className={cls('flxg-nav-item', r.page === 'settings' && 'is-active')} href="#/settings" onClick={(ev) => (ev.preventDefault(), go({ page: 'settings' }))}>
              <Ic n="settings" s={17} />
              <span className="flxg-nav-label">{tt("Settings")}</span>
            </a>
          </>
        )}
      </nav>
      <div className="flxg-tree">
        <div className="flxg-tree-head">
          <span>{tt("Projects")}</span>
          {can?.create && (
            <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("New project")} title={tt("New project")} onClick={() => spaceModal(c)}>
              <Ic n="plus" s={15} />
            </Button>
          )}
        </div>
        {S.spaces.map((sp) => {
          const isCol = !spOpen[sp.id];
          const folders = S.folders.filter((f) => f.space_id === sp.id);
          const canMake = !!can?.create && rank(sp.role) >= 3;
          return (
            <div key={sp.id} className={cls('flxg-space', isCol && 'is-collapsed')} data-space={sp.id}>
              <div
                className={cls('flxg-tree-row', 'is-space', r.page === 'space' && r.id === sp.id && 'is-active')}
                {...treeDropProps(c, { space: sp, folder: 0 })}
                {...(canSort && rank(sp.role) >= 4 ? treeDragProps({ space: sp }, setTreeDrag) : {})}
              >
                <Button type="button" variant="ghost" size={null} className="flxg-caret" aria-label={isCol ? tt("Expand") : tt("Collapse")} aria-expanded={!isCol} onClick={() => tree.set('sp-open', sp.id, isCol)}>
                  <Ic n={isCol ? 'chevR' : 'chevD'} s={14} />
                </Button>
                <a className="flxg-tree-link" href={'#/space/' + sp.id} onClick={(ev) => (ev.preventDefault(), go({ page: 'space', id: sp.id }))}>
                  <span className="flxg-space-ic" style={cv(sp.color)}>
                    {sp.name.slice(0, 1).toLocaleUpperCase('tr')}
                  </span>
                  <span className="flxg-tree-name">{sp.name}</span>
                  {sp.access === 'members' && <Ic n="lock" s={12} cls="flxg-lock" />}
                </a>
                {(canMake || rank(sp.role) >= 4) && (
                  <Button type="button" variant="ghost" size="icon-sm" className="flxg-tree-more" aria-label={tt("Project menu")} onClick={(ev) => spaceMenu(c, ev.currentTarget, sp, mkDoc)}>
                    <Ic n="dots" s={15} />
                  </Button>
                )}
              </div>
              {!isCol && (
                <div className="flxg-tree-kids">
                  {folders.map((f) => {
                    const fk = 'f' + f.id;
                    const fCol = !!col[fk];
                    const lists = S.lists.filter((l) => l.folder_id === f.id);
                    const fdocs = S.docs.filter((d) => d.folder_id === f.id);
                    return (
                      <div key={f.id} className="flxg-folder">
                        <div className="flxg-tree-row is-folder" {...treeDropProps(c, { space: sp, folder: f.id })}>
                          <Button type="button" variant="ghost" size={null} className="flxg-tree-link" aria-expanded={!fCol} onClick={() => tree.set('collapsed', fk, !fCol)}>
                            <Ic n={fCol ? 'chevR' : 'chevD'} s={14} cls="flxg-caret" />
                            <Ic n="folder" s={15} />
                            <span className="flxg-tree-name">{f.name}</span>
                          </Button>
                          {canMake && (
                            <Button type="button" variant="ghost" size="icon-sm" className="flxg-tree-more" aria-label={tt("Options")} onClick={(ev) => folderMenu(c, ev.currentTarget, f, sp, mkDoc)}>
                              <Ic n="dots" s={15} />
                            </Button>
                          )}
                        </div>
                        {!fCol && (
                          <div className="flxg-tree-kids">
                            {lists.map(listRow)}
                            {fdocs.map(docRow)}
                            {!lists.length && !fdocs.length && <div className="flxg-tree-empty">{tt("Empty folder")}</div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {S.lists.filter((l) => l.space_id === sp.id && (!l.folder_id || !e.folder(l.folder_id))).map(listRow)}
                  {S.docs.filter((d) => d.space_id === sp.id && (!d.folder_id || !e.folder(d.folder_id))).map(docRow)}
                  {canMake && (
                    <Button type="button" variant="ghost" size={null} className="flxg-tree-add" onClick={(ev) => addMenu(c, ev.currentTarget, sp.id, 0, mkDoc)}>
                      <Ic n="plus" s={14} />
                      {tt("Add")}
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {!S.spaces.length && <div className="flxg-tree-empty">{tt("You have no visible projects.")}</div>}
      </div>
      <div className="flxg-side-foot">
        <a className={cls('flxg-me', r.page === 'profile' && 'is-active')} href="#/profile" onClick={(ev) => (ev.preventDefault(), go({ page: 'profile' }))}>
          <Avatar u={S.me} size={28} />
          <span>{S.me?.name}</span>
        </a>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Theme")} title={tt("Theme")} onClick={(ev) => themeMenu(c, ev.currentTarget)}>
          <Ic n={mode === 'dark' ? 'moon' : 'sun'} s={17} />
        </Button>
        {host.mode === 'wp' && host.adminUrl && (
          <Button asChild variant="ghost" size="icon-sm">
            <a aria-label={tt("Back to WordPress admin")} href={host.adminUrl} title={tt("Back to WordPress admin")}>
              <Ic n="back" s={17} />
            </a>
          </Button>
        )}
      </div>
      <div
        className="flxg-side-resize"
        title={tt("Drag to resize, double-click to reset")}
        onPointerDown={(ev) => {
          if (ev.button !== 0) return;
          ev.preventDefault();
          const sx = ev.clientX;
          const sw = sideRef.current!.getBoundingClientRect().width;
          let raw = sw;
          let w = sw;
          document.body.classList.add('flxg-col-resizing');
          setResizing(true);
          const mv = (m: PointerEvent) => {
            raw = sw + m.clientX - sx;
            w = Math.round(Math.max(200, Math.min(480, raw)));
            setW(w);
          };
          const up = () => {
            document.removeEventListener('pointermove', mv);
            document.removeEventListener('pointerup', up);
            document.body.classList.remove('flxg-col-resizing');
            setResizing(false);
            // Çok daraltılırsa tamamen gizle.
            if (raw < 130) {
              setW(Math.round(sw));
              collapse();
              return;
            }
            store.set('side-w', String(w));
          };
          document.addEventListener('pointermove', mv);
          document.addEventListener('pointerup', up);
        }}
        onDoubleClick={() => (setW(0), store.set('side-w', null))}
      />
    </aside>
  );
}

/* ---------------- Üst şerit ---------------- */
function TopBar({ title, extra, toggleSide, mobile }: { title: ReactNode; extra?: ReactNode; toggleSide: () => void; mobile: boolean }) {
  const { e } = useYtg();
  const unread = e.S.unread;
  return (
    <header className="flxg-top">
      <Button type="button" variant="ghost" size="icon-sm" className="flxg-menu-btn" title={tt("Show sidebar")} aria-label={tt("Menu")} onClick={toggleSide}>
        <Ic n={mobile ? 'menu' : 'sidebar'} s={20} />
      </Button>
      <div className="flxg-top-title">{title}</div>
      <div className="flxg-top-actions">
        {extra}
        <Button asChild variant="ghost" size="icon-sm" className="flxg-only-mobile flxg-bell">
          <a href="#/inbox" aria-label={tt("Notifications")} onClick={(ev) => (ev.preventDefault(), void e.go({ page: 'inbox' }))}>
            <Ic n="bell" s={19} />
            {unread > 0 && <span className="flxg-dotbadge">{unread > 9 ? '9+' : unread}</span>}
          </a>
        </Button>
      </div>
    </header>
  );
}

function ScopeTitle() {
  const { e } = useYtg();
  const sc = e.S.scope;
  if (!sc || sc.type === 'home')
    return (
      <div className="flxg-crumbs">
        <h1>{tt("My tasks")}</h1>
      </div>
    );
  if (sc.type === 'space') {
    const sp = e.space(sc.id);
    return (
      <div className="flxg-crumbs">
        <span className="flxg-space-ic" style={cv(sp?.color)}>
          {sp?.name.slice(0, 1).toLocaleUpperCase('tr')}
        </span>
        <h1>{sp?.name}</h1>
        <span className="flxg-muted flxg-hide-sm">{tt("All lists")}</span>
      </div>
    );
  }
  const l = e.list(sc.id);
  const s2 = l ? e.space(l.space_id) : null;
  const f = l?.folder_id ? e.folder(l.folder_id) : null;
  return (
    <div className="flxg-crumbs">
      {s2 && (
        <a className="flxg-crumb flxg-hide-sm" href={'#/space/' + s2.id} onClick={(ev) => (ev.preventDefault(), void e.go({ page: 'space', id: s2.id }))}>
          {s2.name}
        </a>
      )}
      {s2 && <span className="flxg-crumb-sep flxg-hide-sm">/</span>}
      {f && <span className="flxg-crumb flxg-hide-sm">{f.name}</span>}
      {f && <span className="flxg-crumb-sep flxg-hide-sm">/</span>}
      <span className="flxg-dot is-lg" style={{ background: l?.color }} />
      <h1>{l?.name}</h1>
      {l?.access === 'members' && (
        <span className="flxg-pill-sm" title={tt("Visible to members only")}>
          <Ic n="lock" s={12} />
          {tt("Private")}
        </span>
      )}
    </div>
  );
}

/* ---------------- Liste / proje / benim görevlerim sayfası ---------------- */
const viewIcon = (type: string) => (type === 'board' ? 'board' : type === 'calendar' ? 'calendar' : type === 'gantt' ? 'gantt' : 'list');
function ScopePage({ toggleSide, mobile }: { toggleSide: () => void; mobile: boolean }) {
  const c = useYtg();
  const { e, ui } = c;
  const S = e.S;
  const host = useHost();
  const sc = S.scope;
  const v = S.view;
  const scopeId = () => (sc!.type === 'home' ? S.me!.id : sc!.id);
  const editableView = (x: FlxgView) => (x.user_id ? x.user_id === S.me?.id : rank(sc?.role) >= 3);
  const viewMenu = (anchor: HTMLElement, x: FlxgView) => {
    const editable = editableView(x);
    ui.menu(anchor, [
      editable && {
        label: tt("Rename"),
        icon: 'edit',
        onClick: () =>
          void ui.prompt(tt("View name"), x.name).then((n) => {
            if (n)
              e.api.updateView(x.id, { name: n }).then((r) => {
                x.name = r.view.name;
                e.bump();
              }, ui.fail);
          }),
      },
      {
        label: tt("Create a copy"),
        icon: 'copy',
        onClick: () =>
          e.api.createView({ scope: sc!.type, scope_id: scopeId(), name: x.name + ' 2', type: x.type, config: S.draft ?? x.config, shared: rank(sc!.role) >= 3 && sc!.type !== 'home' }).then((r) => {
            S.views = r.views;
            void e.go({ ...S.route, view: r.view.id });
          }, ui.fail),
      },
      editable &&
        sc!.type !== 'home' &&
        rank(sc!.role) >= 3 && {
          label: x.user_id ? tt("Share with everyone") : tt("Make private to me"),
          icon: x.user_id ? 'users' : 'lock',
          onClick: () =>
            e.api.updateView(x.id, { shared: !!x.user_id }).then((r) => {
              x.user_id = r.view.user_id;
              e.bump();
            }, ui.fail),
        },
      editable && S.views.length > 1 && { sep: true },
      editable &&
        S.views.length > 1 && {
          label: tt("Delete view"),
          icon: 'trash',
          danger: true,
          onClick: () =>
            void ui.confirm(tt("Delete view"), tt("The view \"{n}\" will be deleted. Tasks are not affected.", { n: x.name }), tt("Delete"), true).then((ok) => {
              if (ok)
                e.api.deleteView(x.id).then((r) => {
                  S.views = r.views;
                  void e.go({ ...S.route, view: 0 });
                }, ui.fail);
            }),
        },
    ]);
  };
  const addView = (anchor: HTMLElement) => {
    const mk = (type: string, name: string) =>
      e.api
        .createView({ scope: sc!.type, scope_id: scopeId(), name, type, shared: sc!.type !== 'home' && rank(sc!.role) >= 3, config: { fields: ['assignees', 'due', 'priority'], cover: type !== 'list', group: type === 'calendar' || type === 'gantt' ? 'none' : 'status', ...(type === 'gantt' ? { sort: { by: 'start', dir: 'asc' as const } } : {}) } })
        .then((r) => {
          S.views = r.views;
          void e.go({ ...S.route, view: r.view.id });
        }, ui.fail);
    ui.menu(anchor, [
      { head: tt("New view") },
      { label: tt("List"), icon: 'list', onClick: () => void mk('list', tt("List")) },
      { label: tt("Board"), icon: 'board', onClick: () => void mk('board', tt("Board")) },
      { label: tt("Calendar"), icon: 'calendar', onClick: () => void mk('calendar', tt("Calendar")) },
      { label: tt("Gantt"), icon: 'gantt', onClick: () => void mk('gantt', tt("Gantt")) },
    ]);
  };
  const extra = (
    <>
      {sc?.type === 'list' && rank(sc.role) >= 4 && (
        <>
          <Button type="button" variant="ghost" size="sm" className="flxg-hide-sm" onClick={() => listSettings(c, sc.id, 'access')}>
            <Ic n="users" s={15} />
            {tt("Share")}
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("List settings")} title={tt("List settings")} onClick={() => listSettings(c, sc.id, 'general')}>
            <Ic n="settings" s={18} />
          </Button>
        </>
      )}
      {S.me?.can.ai && (
        <Button type="button" variant="ghost" size="icon-sm" className="is-ai" aria-label={tt("AI assistant")} title={tt("AI assistant")} onClick={() => openAI()}>
          <Ic n="sparkle" s={18} />
        </Button>
      )}
    </>
  );

  let content: ReactNode;
  if (S.loading || !sc) content = <PageSkeleton />;
  else if (!v) content = <EmptyState />;
  else if (v.type === 'board') content = <BoardView />;
  else if (v.type === 'calendar') content = <CalendarView onQuick={(x) => quickCreate(c, x)} />;
  else if (v.type === 'gantt') content = <GanttView onQuick={(x) => quickCreate(c, x)} />;
  else content = <ListView />;

  return (
    <>
      <TopBar title={<ScopeTitle />} extra={extra} toggleSide={toggleSide} mobile={mobile} />
      <nav className="flxg-viewbar">
        <div className="flxg-tabs">
          {S.views.map((x) => {
            const on = v?.id === x.id;
            return (
              <span key={x.id} className={cls('flxg-tab', on && 'is-on')}>
                <a href="#" aria-current={on ? 'page' : undefined} onClick={(ev) => (ev.preventDefault(), void e.go({ ...S.route, view: x.id }))}>
                  <Ic n={viewIcon(x.type)} s={15} />
                  <span>{x.name}</span>
                  {x.user_id > 0 && <Ic n="lock" s={11} cls="flxg-lock" />}
                </a>
                {on && (
                  <Button type="button" variant="ghost" size="icon-xs" aria-label={tt("View menu")} onClick={(ev) => viewMenu(ev.currentTarget, x)}>
                    <Ic n="chevD" s={13} />
                  </Button>
                )}
              </span>
            );
          })}
          {sc && (
            <Button type="button" variant="ghost" size="sm" className="flxg-tab-add" onClick={(ev) => addView(ev.currentTarget)}>
              <Ic n="plus" s={15} />
              <span>{tt("View")}</span>
            </Button>
          )}
        </div>
      </nav>
      {sc && !S.loading && <Toolbar onQuick={() => quickCreate(c)} />}
      <div className={'flxg-content is-' + (v ? v.type : 'list')}>{content}</div>
      <BulkBar />
    </>
  );
}

/* ---------------- Bildirimler ---------------- */
function notifText(e: FlxgEngine, n: FlxgNotif) {
  const who = n.actor ? (e.S.users[n.actor]?.name ?? tt("Someone")) : '';
  switch (n.type) {
    case 'assigned': return tt("{n} assigned you to a task", { n: who });
    case 'mention': return tt("{n} mentioned you in a comment", { n: who });
    case 'comment': return tt("{n} wrote a comment", { n: who });
    case 'status': return tt("{n} changed the status to \"{s}\"", { n: who, s: n.data?.label ?? '' });
    case 'due': return tt("Due tomorrow");
    case 'overdue': return tt("Overdue");
  }
  return n.type;
}
const notifIcon: Record<string, string> = { assigned: 'user', mention: 'at', comment: 'msg', status: 'check', due: 'clock', overdue: 'clock' };
function Inbox({ toggleSide, mobile }: { toggleSide: () => void; mobile: boolean }) {
  const c = useYtg();
  const { e, ui } = c;
  const S = e.S;
  const host = useHost();
  const [filter, setFilter] = useState(() => store.get('inbox-filter') || 'all');
  const [items, setItems] = useState<FlxgNotif[]>([]);
  const [more, setMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const fetchMore = (reset: boolean, cur: FlxgNotif[]) => {
    const before = !reset && cur.length ? cur[cur.length - 1]!.id : undefined;
    return e.api.notifications({ before, unread: filter === 'unread' ? 1 : undefined }).then((r) => {
      const next = reset ? r.items : [...cur, ...r.items];
      setItems(next);
      setMore(r.items.length >= 30);
      setLoaded(true);
      if (next.length) S.lastNotif = Math.max(S.lastNotif, next[0]!.id);
      S.unread = r.unread;
      e.bump();
    }, ui.fail);
  };
  useEffect(() => {
    void fetchMore(true, []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);
  const td = dayKey(new Date());
  let lastDay = '';
  const rows: ReactNode[] = [];
  for (const n of items) {
    const d = new Date(n.created);
    const dk = dayKey(d);
    if (dk !== lastDay) {
      lastDay = dk;
      rows.push(
        <div key={'d' + dk} className="flxg-inbox-day">
          {dk === td ? tt("Today") : dk === addDays(td, -1) ? tt("Yesterday") : d.toLocaleDateString(flxgLocale(), { dateStyle: 'medium' })}
        </div>,
      );
    }
    const l = e.list(n.list);
    rows.push(
      <Button
        key={n.id}
        type="button"
        variant="ghost"
        size={null}
        className={'flxg-notif' + (!n.read ? ' is-unread' : '')}
        onClick={() => {
          if (!n.read) {
            n.read = true;
            e.api.read({ ids: [n.id] }).then((r) => {
              S.unread = r.unread;
              e.bump();
              host.refreshCounts?.();
            }, () => {});
            setItems([...items]);
          }
          e.openTask(n.task);
        }}
      >
        {n.actor ? (
          <Avatar u={S.users[n.actor]} size={34} />
        ) : (
          <span className="flxg-notif-ic">
            <Ic n={notifIcon[n.type] ?? 'bell'} s={18} />
          </span>
        )}
        <div className="flxg-notif-main">
          <div className="flxg-notif-line">
            <span className="flxg-notif-type">
              <Ic n={notifIcon[n.type] ?? 'bell'} s={13} />
            </span>
            <span>{notifText(e, n)}</span>
          </div>
          <div className="flxg-notif-title">{n.title || tt("(deleted task)")}</div>
          {n.data?.excerpt && <div className="flxg-notif-ex">{n.data.excerpt}</div>}
          <div className="flxg-notif-meta">
            {l && (
              <span>
                <span className="flxg-dot" style={{ background: l.color }} />
                {l.name}
              </span>
            )}
            <span title={fullTime(n.created)}>{ago(n.created)}</span>
          </div>
        </div>
        {!n.read && <span className="flxg-unread-dot" />}
      </Button>,
    );
  }
  return (
    <>
      <TopBar
        title={
          <div className="flxg-crumbs">
            <h1>{tt("Notifications")}</h1>
          </div>
        }
        toggleSide={toggleSide}
        mobile={mobile}
        extra={
          <>
            <Segmented
              size="sm"
              aria-label={tt("Notifications")}
              value={filter === 'unread' ? 'unread' : 'all'}
              onValueChange={(k) => (store.set('inbox-filter', k), setFilter(k))}
              options={[
                { value: 'all', label: tt("All") },
                { value: 'unread', label: tt("Unread") },
              ]}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={tt("Mark all as read")}
              onClick={() =>
                e.api.read({ all: true }).then((r) => {
                  S.unread = r.unread;
                  setItems(items.map((x) => ({ ...x, read: true })));
                  e.bump();
                  host.refreshCounts?.();
                }, ui.fail)
              }
            >
              <Ic n="check" s={14} />
              <span className="flxg-hide-sm">{tt("Mark all as read")}</span>
            </Button>
          </>
        }
      />
      <div className="flxg-content is-page">
        <div className="flxg-page-inner">
          {!loaded ? (
            <Skel rows={5} />
          ) : (
          <div className="flxg-inbox-list">
            {!items.length ? (
              <div className="flxg-empty">
                <div className="flxg-empty-ic">
                  <Ic n="bell" s={34} />
                </div>
                <p>{filter === 'unread' ? tt("No unread notifications. 🎉") : tt("No notifications yet.")}</p>
              </div>
            ) : (
              rows
            )}
            {more && (
              <Button type="button" variant="outline" className="flxg-more" onClick={() => void fetchMore(false, items)}>
                {tt("More")}
              </Button>
            )}
          </div>
          )}
        </div>
      </div>
    </>
  );
}
