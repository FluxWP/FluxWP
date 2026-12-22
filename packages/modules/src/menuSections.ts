// The address of a screen whose tabs are wp-admin menu pages (admin.php?page=flx-ads-log, ?page=flx-payment&tab=moves).
// WordPress owns the menu address, the screen owns the path after it (#/customer/12). In wp-admin the shared navigator
// (screens.js) keeps address, title and menu highlight in step without mounting the screen again; elsewhere the hash is enough.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { sectionNavigator, type SectionNavigator } from './sectionNavigation';

export interface MenuRoute {
  name: string;
  id: string;
  q: URLSearchParams;
  /** Path and query, to tell two routes apart. */
  key: string;
}

export interface MenuSections {
  /** admin.php arguments of the menu page that owns a route name; null for a name this screen does not know. */
  page: (name: string) => Record<string, string> | null;
  /** Start page as PHP names it, as a path of this screen. */
  start?: (raw: string) => string;
  /** Route of the menu page itself, used when the address names none. */
  first: string;
}

const hashOf = (path: string) => '#/' + path;

function parse(hash: string, start: string, sections: MenuSections): MenuRoute {
  const begin = (sections.start ? sections.start(start) : start) || sections.first;
  const raw = (hash.replace(/^#\/?/, '') || begin).replace(/^\/+/, '');
  const [path = '', query = ''] = raw.split('?');
  const [name = '', id = ''] = path.split('/');
  return sections.page(name)
    ? { name, id, q: new URLSearchParams(query), key: raw }
    : { name: sections.first, id: '', q: new URLSearchParams(), key: sections.first };
}

function resolve(source: URL, sections: MenuSections): string | null {
  const url = new URL(source);
  if (!url.hash) return url.href;
  const name = url.hash.replace(/^#\/?/, '').split(/[/?]/)[0] ?? '';
  const args = sections.page(name);
  if (!args) return null;
  url.search = '';
  for (const [k, v] of Object.entries(args)) url.searchParams.set(k, v);
  // The menu address says it all when the path is only the page's own name.
  if (url.hash === hashOf(name)) url.hash = '';
  return url.href;
}

/** [route, go('customers?s=…')]. `el` is any element inside the mounted screen, `sections` a constant of the module. */
export function useMenuSections(el: HTMLElement | null, mode: 'app' | 'wp' | undefined, start: string, sections: MenuSections): [MenuRoute, (path: string) => void] {
  const [route, setRoute] = useState<MenuRoute>(() => parse(window.location.hash, start, sections));
  const at = useRef(route.name + '/' + route.id);
  // null: the screen is gone (a late answer must not move the page); undefined: no wp-admin navigator.
  const nav = useRef<SectionNavigator | null | undefined>(undefined);
  const show = useCallback(
    (hash: string, initial: string, scroll: boolean) => {
      const next = parse(hash, initial, sections);
      const place = next.name + '/' + next.id;
      if (scroll && place !== at.current) window.scrollTo?.({ top: 0 });
      at.current = place;
      setRoute((cur) => (cur.key === next.key ? cur : next));
    },
    [sections],
  );
  useLayoutEffect(() => {
    const screens = mode === 'wp' ? sectionNavigator() : undefined;
    const root = el?.closest<HTMLElement>('.flx-screen');
    if (root && screens) {
      nav.current = screens;
      const unbind = screens.bindSections(root, {
        // PHP has already read old arguments (?page=…&s=…) into the start page: such an address stays as it is.
        resolve: (url, initial) => (initial && !url.hash ? null : resolve(url, sections)),
        show,
      });
      return () => {
        nav.current = null;
        unbind();
      };
    }
    nav.current = undefined;
    const follow = () => show(window.location.hash, start, false);
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [el, mode, start, sections, show]);

  const go = useCallback(
    (path: string) => {
      if (nav.current === null) return;
      const hash = hashOf(path);
      if (nav.current) {
        if (nav.current.go(hash)) return;
        // An unsaved form or a missing script: load the page, so that the browser asks before it is left.
        const to = resolve(new URL(hash, window.location.href), sections);
        if (to && new URL(to).search !== window.location.search) {
          window.location.assign(to);
          return;
        }
      }
      window.location.hash = hash;
      show(hash, start, true);
    },
    [sections, show, start],
  );
  return [route, go];
}
