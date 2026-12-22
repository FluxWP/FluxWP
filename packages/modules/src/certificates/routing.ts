// Hash routing of the Certificates screen: #/queue?cert=5, #/person/3, #/templates/new.
// WordPress owns the menu address (admin.php?page=flxs-kuyruk), the screen owns the path after it. Old deep links
// (?page=flxs-kuyruk&cert=5) are turned into such a path by plugins/flx-certificates/includes/admin/flux-ui.php.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { FlxCertificatePage } from '@fluxwp/graphql/types';
import { sectionNavigator, type SectionNavigator } from '../sectionNavigation';
import { msg } from './i18n';

export interface Route {
  name: string;
  id: string;
  q: URLSearchParams;
  /** Path and query, to tell two routes apart. */
  key: string;
}

/** Route name, menu page and tab text of each page. */
export const PAGES: Record<FlxCertificatePage, { route: string; page: string; label: string }> = {
  RECORDS: { route: 'records', page: 'flxs', label: msg('Certificates') },
  NEW: { route: 'new', page: 'flxs-yeni', label: msg('New certificate') },
  PEOPLE: { route: 'people', page: 'flxs-kisiler', label: msg('People') },
  DASHBOARD: { route: 'dashboard', page: 'flxs-dashboard', label: msg('Dashboard') },
  EVENTS: { route: 'events', page: 'flxs-etkinlikler', label: msg('Events') },
  QUEUE: { route: 'queue', page: 'flxs-kuyruk', label: msg('Send queue') },
  BULK: { route: 'bulk', page: 'flxs-toplu', label: msg('Bulk send') },
  TEMPLATES: { route: 'templates', page: 'flxs-sablonlar', label: msg('Templates') },
  LOGS: { route: 'logs', page: 'flxs-kayitlar', label: msg('Log') },
  SETTINGS: { route: 'settings', page: 'flxs-ayarlar', label: msg('Settings') },
  SYSTEM: { route: 'system', page: 'flxs-sistem', label: msg('System check') },
};
const LIST = Object.values(PAGES);

/** Tab of a route: one person's page belongs to People. */
export const tabOf = (name: string) => (name === 'person' ? 'people' : name);
const pageOf = (name: string) => LIST.find((p) => p.route === tabOf(name));

/** Arguments of the old addresses; PHP has already read them into the start path. */
const LEGACY = new Set(['person', 's', 'status', 'event', 'ref', 'template', 'by', 'id', 'add', 'channel', 'batch', 'cert', 'ids', 'people', 'tab', 'edit', 'new', 'act', 'user', 'type', 'object', 'from', 'to', 'paged', 'flxs_msg', 'flxs_err']);

export const href = (to: string) => '#/' + to;

function parse(hash: string, start: string): Route {
  const raw = (hash.replace(/^#\/?/, '') || start || 'records').replace(/^\/+/, '');
  const [path = '', query = ''] = raw.split('?');
  const [name = '', id = ''] = path.split('/');
  return pageOf(name) ? { name, id, q: new URLSearchParams(query), key: raw } : { name: 'records', id: '', q: new URLSearchParams(), key: 'records' };
}

/** Path with a query of the filled values: to('queue', { status: 'failed' }) => queue?status=failed. */
export function to(path: string, query: Record<string, string | number | undefined> = {}): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') q.set(k, String(v));
  const s = q.toString();
  return path + (s ? '?' + s : '');
}

/** An address of this screen (admin.php?page=flxs-kuyruk&status=failed) as a path; null for other addresses. */
export function pathOf(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url, window.location.href);
  } catch {
    return null;
  }
  const page = LIST.find((p) => p.page === u.searchParams.get('page'));
  if (!page || !u.pathname.endsWith('/admin.php')) return null;
  const q = Object.fromEntries([...u.searchParams].filter(([k]) => k !== 'page'));
  if (page.route === 'people' && q.person) return 'person/' + q.person;
  if (page.route === 'new' && q.id) return 'new/' + q.id;
  if ((page.route === 'events' || page.route === 'templates') && q.edit) return page.route + '/' + q.edit;
  return to(page.route, q);
}

function wpRoute(source: URL, start?: string): string | null {
  const url = new URL(source);
  if (start && [...url.searchParams.keys()].some((k) => k !== 'page')) {
    if (![...url.searchParams.keys()].every((k) => k === 'page' || LEGACY.has(k))) return null;
    const page = url.searchParams.get('page') ?? 'flxs';
    url.search = '';
    url.searchParams.set('page', page);
    if (!url.hash) url.hash = href(start);
  }
  if (url.hash) {
    const name = url.hash.replace(/^#\/?/, '').split(/[/?]/)[0] ?? '';
    const page = pageOf(name);
    if (!page) return null;
    url.searchParams.set('page', page.page);
    if (url.hash === href(page.route)) url.hash = '';
  }
  return url.href;
}

/** The open route and the function that opens another one in place. */
export function useRoute(start: string, mode: 'app' | 'wp', el: HTMLElement | null): [Route, (path: string) => void] {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash, start));
  const path = useRef(route.name + '/' + route.id);
  // null: the screen is gone (a late answer must not move the page); undefined: no wp-admin navigator.
  const nav = useRef<SectionNavigator | null | undefined>(undefined);
  useLayoutEffect(() => {
    const show = (hash: string, initial: string, scroll: boolean) => {
      const next = parse(hash, initial);
      const at = next.name + '/' + next.id;
      if (scroll && at !== path.current) window.scrollTo?.({ top: 0 });
      path.current = at;
      setRoute((cur) => (cur.key === next.key ? cur : next));
    };
    const screens = mode === 'wp' ? sectionNavigator() : undefined;
    const root = el?.closest<HTMLElement>('.flx-screen');
    if (root && screens) {
      nav.current = screens;
      const unbind = screens.bindSections(root, { resolve: (url, initial) => wpRoute(url, initial ? start : undefined), show });
      return () => {
        nav.current = null;
        unbind();
      };
    }
    nav.current = undefined;
    const on = () => show(window.location.hash, start, false);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [start, mode, el]);
  const go = useCallback((target: string) => {
    if (nav.current === null || nav.current?.go(href(target))) return;
    window.location.hash = href(target);
    window.scrollTo?.({ top: 0 });
  }, []);
  return [route, go];
}
