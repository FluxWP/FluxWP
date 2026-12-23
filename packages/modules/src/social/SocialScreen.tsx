// Flux Social › Social Media. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write
// goes through the Flux Social GraphQL operations (plugins/flx-social/graphql/operations).
// Dashboard, posts, approvals, calendar, accounts (connect,
// WhatsApp), settings (apps, networks, auto sharing, log), the composer and the post details.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxSocialBoot, FlxSocialCounts, FlxSocialTickRun } from '@fluxwp/graphql/operations';
import { ChevronLeft, Menu, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import { Loading } from '@fluxwp/ui';
import { Badge, Button, Sheet, SheetContent, SheetHeader, SheetTitle, useToasts } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { translator } from './i18n';
import { SocialCtx, type Ctx, type Page, type Post, type Query } from './common';
import { Dashboard } from './Dashboard';
import { PostsPage } from './Posts';
import { CalendarPage } from './Calendar';
import { AccountsPage } from './Accounts';
import { SettingsPage } from './Settings';
import { Composer } from './Composer';
import { PostDetail } from './PostDetail';
import { Note, Win } from './parts';
import './social.css';

interface Route {
  page: Page;
  query: Query;
}
interface ConfirmState {
  title: string;
  text: string;
  action: string;
  danger?: boolean;
  extra?: ReactNode;
  run: () => void;
}

const PAGES: Page[] = ['dashboard', 'posts', 'approvals', 'calendar', 'accounts', 'settings'];

function parseHash(start: string | undefined): Route {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path = '', qs = ''] = raw.split('?');
  const page = (PAGES as string[]).includes(path) ? (path as Page) : (PAGES as string[]).includes(start ?? '') ? (start as Page) : 'dashboard';
  return { page, query: Object.fromEntries(new URLSearchParams(qs)) };
}

export function SocialScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Social />
    </FlxGraphQLProvider>
  );
}

function Social() {
  const host = useHost();
  const { i18n } = useTranslation();
  const t = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const boot = useFlxQuery(FlxSocialBoot, {}, { refetchOnWindowFocus: false });
  const [route, setRoute] = useState<Route>(() => parseHash(host.startPage));
  const [composer, setComposer] = useState<{ post: Post | null; scheduledAt?: number } | null>(null);
  const [detail, setDetail] = useState<Post | null>(null);
  // Right side of the page header; a page puts its own controls there (classic top bar).
  const [topSlot, setTopSlot] = useState<HTMLElement | null>(null);
  const { toast, toasts } = useToasts();
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const on = () => setRoute(parseHash(host.startPage));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [host.startPage]);

  const go = useCallback((page: Page, query?: Query) => {
    const qs = query && Object.keys(query).length ? '?' + new URLSearchParams(query).toString() : '';
    window.location.hash = '/' + page + qs;
    setRoute({ page, query: query ?? {} });
    setMenu(false);
  }, []);

  const refreshPosts = useCallback(() => {
    void qc.invalidateQueries({ queryKey: [scope, 'gql', 'FlxSocialPosts'] });
    void qc.invalidateQueries({ queryKey: [scope, 'gql', 'FlxSocialPost'] });
    void qc.invalidateQueries({ queryKey: [scope, 'gql', 'FlxSocialStats'] });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxSocialCounts, {}) });
    host.refreshCounts?.();
  }, [qc, scope, host]);
  const reloadBoot = useCallback(() => void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxSocialBoot, {}) }), [qc, scope]);

  // Heartbeat: counts every 45 s while the tab is visible; when posts are due the panel runs the scheduler.
  const counts = useFlxQuery(FlxSocialCounts, {}, { refetchInterval: 45_000, refetchIntervalInBackground: false, refetchOnWindowFocus: true });
  const tick = useFlxMutation(FlxSocialTickRun, { onSuccess: (r) => r.flxSocialTickRun && r.flxSocialTickRun.processed > 0 && refreshPosts() });
  const due = counts.data?.flxSocialCounts.due ?? 0;
  useEffect(() => {
    if (due > 0 && !tick.isPending && document.visibilityState === 'visible') tick.mutate({ input: {} });
  }, [due, counts.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = boot.data;
  const cfg = data?.flxSocialConfig;
  const ctx = useMemo<Ctx | null>(() => {
    if (!data || !cfg) return null;
    const tz = cfg.tzOffset;
    const loc = i18n.language || 'en';
    const fmt: Ctx['fmt'] = (ts, style = 'datetime') => {
      const d = new Date((ts + tz) * 1000);
      const opt: Intl.DateTimeFormatOptions =
        style === 'date' ? { dateStyle: 'medium' } : style === 'time' ? { timeStyle: 'short' } : style === 'day' ? { weekday: 'long', day: 'numeric', month: 'long' } : { dateStyle: 'medium', timeStyle: 'short' };
      return new Intl.DateTimeFormat(loc, { ...opt, timeZone: 'UTC' }).format(d);
    };
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      t,
      boot: data,
      accounts: data.flxSocialAccounts,
      net: (id) => cfg.networks.find((n) => n.id === id),
      go,
      edit: (post, preset) => setComposer({ post, scheduledAt: preset?.scheduledAt }),
      detail: (p) => setDetail(p),
      toast,
      confirm: (o) => setConfirm(o),
      reloadBoot,
      refreshPosts,
      locale: loc,
      fmt,
      inputToTs: (v) => {
        const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v);
        if (!m) return 0;
        const ts = Math.floor(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +(m[4] ?? 10), +(m[5] ?? 0)) / 1000) - tz;
        // Only a day was chosen: ten in the morning, or in an hour when that has passed.
        return m[4] ? ts : Math.max(ts, Math.floor(Date.now() / 1000) + 3600);
      },
      tsToInput: (ts) => {
        if (!ts) return '';
        const d = new Date((ts + tz) * 1000);
        return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
      },
      openUrl: host.openUrl,
      appMode: host.mode === 'app',
      topSlot,
    };
  }, [data, cfg, t, go, toast, reloadBoot, refreshPosts, i18n.language, host.openUrl, host.mode, topSlot]);

  if (boot.isLoading) return <Loading />;
  if (boot.isError || !ctx || !cfg) {
    return (
      <div className="flxsm-app flx-reui is-failed">
        <Note
          kind="error"
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void boot.refetch()}>
              <RefreshCw /> {t('Try again')}
            </Button>
          }
        >
          {boot.error?.message || t('Something went wrong.')}
        </Note>
      </div>
    );
  }

  const c = counts.data?.flxSocialCounts ?? data!.flxSocialCounts;
  const nav: { page: Page; label: string; badge?: number; show: boolean }[] = [
    { page: 'dashboard', label: t('Dashboard'), show: true },
    { page: 'posts', label: t('Posts'), show: true },
    { page: 'approvals', label: t('Awaiting approval'), badge: c.pending, show: cfg.canPublish },
    { page: 'calendar', label: t('Calendar'), show: true },
    { page: 'accounts', label: t('Accounts'), show: true },
    { page: 'settings', label: t('Settings'), show: cfg.canManage },
  ];
  const page = route.page === 'settings' && !cfg.canManage ? 'dashboard' : route.page === 'approvals' && !cfg.canPublish ? 'posts' : route.page;

  const title = nav.find((n) => n.page === page)?.label;
  // The same list stands at the side on wide screens and in a sheet on the phone.
  const side = (
    <>
      <Button
        type="button"
        className="flxsm-new"
        onClick={() => {
          setMenu(false);
          ctx.edit(null);
        }}
      >
        <Plus /> {t('New post')}
      </Button>
      <nav aria-label={t('Social Media')}>
        {nav
          .filter((n) => n.show)
          .map((n) => (
            <Button key={n.page} type="button" variant="ghost" className="flxsm-nav" aria-current={page === n.page ? 'page' : undefined} onClick={() => go(n.page)}>
              <span>{n.label}</span>
              {!!n.badge && (
                <Badge radius="full" className="flxsm-count">
                  {n.badge}
                </Badge>
              )}
            </Button>
          ))}
      </nav>
      {c.failed > 0 && (
        <Button type="button" variant="ghost" className="flxsm-nav is-warn" onClick={() => go('posts', { status: 'FAILED,PARTIAL' })}>
          <span>{t('{n} posts with errors', { n: c.failed })}</span>
          <TriangleAlert />
        </Button>
      )}
      {host.adminUrl && host.mode === 'wp' && (
        <Button asChild variant="ghost" size="sm" className="flxsm-back">
          <a href={host.adminUrl}>
            <ChevronLeft className="flxsm-flip" /> {t('Back to dashboard')}
          </a>
        </Button>
      )}
    </>
  );

  return (
    <SocialCtx.Provider value={ctx}>
      <div className="flxsm-app flx-reui">
        <aside className="flxsm-side">
          <div className="flxsm-brand">
            {host.appIcon && <img src={host.appIcon} alt="" width={24} height={24} />}
            <strong>{t('Social Media')}</strong>
          </div>
          {side}
        </aside>
        <main className="flxsm-main">
          <header className="flxsm-top">
            <Button type="button" variant="outline" size="icon" className="flxsm-burger" aria-label={t('Menu')} aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}>
              <Menu />
            </Button>
            <h1>{title}</h1>
            <div className="flxsm-top-acts" ref={setTopSlot} />
          </header>
          {page === 'dashboard' && <Dashboard />}
          {(page === 'posts' || page === 'approvals') && <PostsPage key={page + (route.query.status ?? '')} approvals={page === 'approvals'} initial={route.query} />}
          {page === 'calendar' && <CalendarPage />}
          {page === 'accounts' && <AccountsPage query={route.query} />}
          {page === 'settings' && <SettingsPage tab={route.query.tab} />}
        </main>
        <Sheet open={menu} onOpenChange={setMenu}>
          <SheetContent side="left" className="flxsm-drawer" aria-describedby={undefined}>
            <SheetHeader>
              <SheetTitle>{t('Social Media')}</SheetTitle>
            </SheetHeader>
            <div className="flxsm-drawer-body">{side}</div>
          </SheetContent>
        </Sheet>
        {composer && (
          <Composer
            post={composer.post}
            presetAt={composer.scheduledAt}
            onClose={() => setComposer(null)}
            onSaved={() => {
              setComposer(null);
              refreshPosts();
            }}
          />
        )}
        {detail && <PostDetail postId={detail.databaseId} initial={detail} onClose={() => setDetail(null)} />}
        {confirm && (
          <Win
            title={confirm.title}
            onClose={() => setConfirm(null)}
            footer={
              <>
                <Button type="button" variant="outline" onClick={() => setConfirm(null)}>
                  {t('Cancel')}
                </Button>
                <Button
                  type="button"
                  variant={confirm.danger ? 'destructive' : 'default'}
                  onClick={() => {
                    const run = confirm.run;
                    setConfirm(null);
                    run();
                  }}
                >
                  {confirm.action}
                </Button>
              </>
            }
          >
            <p>{confirm.text}</p>
            {confirm.extra}
          </Win>
        )}
        {toasts}
      </div>
    </SocialCtx.Provider>
  );
}
