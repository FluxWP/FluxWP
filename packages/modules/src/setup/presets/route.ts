// Addresses inside the presets screen. The tabs, a preview and its mode live in the address hash, so Back, reload and
// a copied link work and wp-admin never loads a new page. Old links (?tab=…, ?preview=…&mode=fill, ?patch=…) still
// arrive as query arguments: the first render translates them once.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { sectionNavigator, type SectionNavigator } from '../../sectionNavigation';

export type PresetsTab = 'presets' | 'profile' | 'history' | 'tools';

/** What a preview is about. */
export interface PreviewOf {
  kind: 'PRESET' | 'UPDATE' | 'PATCH';
  id: string;
  /** Update id, for an update. */
  update: string;
  mode: 'APPLY' | 'FILL';
  /** Unchanged rows are listed too. */
  same?: boolean;
  /** Start of the preset; without it the one that fits the site. */
  start?: string;
}

export interface PresetsRoute {
  tab: PresetsTab;
  preview: PreviewOf | null;
}

const TABS: readonly PresetsTab[] = ['presets', 'profile', 'history', 'tools'];

/** The route of a hash, or null when the hash is not one of this screen (an anchor, for example). */
export function parsePresetsHash(hash: string): PresetsRoute | null {
  const raw = hash.replace(/^#/, '');
  if (!raw) return { tab: 'presets', preview: null };
  if (!raw.startsWith('/')) return null;
  const [path = '', query = ''] = raw.slice(1).split('?');
  const [name = '', id = '', update = ''] = path.split('/').map((x) => {
    try {
      return decodeURIComponent(x);
    } catch {
      return x;
    }
  });
  const tab = TABS.find((x) => x === name);
  if (tab) return { tab, preview: null };
  const kind = name === 'preset' ? 'PRESET' : name === 'update' ? 'UPDATE' : name === 'patch' ? 'PATCH' : null;
  if (!kind || !id || (kind === 'UPDATE' && !update)) return null;
  const args = new URLSearchParams(query);
  return { tab: 'presets', preview: { kind, id, update, mode: kind === 'PRESET' && args.get('mode') === 'fill' ? 'FILL' : 'APPLY', same: args.has('same'), start: kind === 'PRESET' ? (args.get('start') ?? '') : '' } };
}

export const tabHash = (tab: PresetsTab): string => (tab === 'presets' ? '#/presets' : '#/' + tab);

export function previewHash(p: PreviewOf): string {
  const id = encodeURIComponent(p.id);
  const args = [p.kind === 'PRESET' && p.mode === 'FILL' ? 'mode=fill' : '', p.kind === 'PRESET' && p.start ? 'start=' + encodeURIComponent(p.start) : '', p.same ? 'same=1' : ''].filter(Boolean).join('&');
  const path = p.kind === 'PATCH' ? 'patch/' + id : p.kind === 'UPDATE' ? 'update/' + id + '/' + encodeURIComponent(p.update) : 'preset/' + id;
  return '#/' + path + (args ? '?' + args : '');
}

/** Query arguments of the classic Presets page. */
const LEGACY = ['tab', 'preview', 'mode', 'migration', 'patch', 'same'];
const LEGACY_TABS: Record<string, PresetsTab> = { onayarlar: 'presets', profil: 'profile', gecmis: 'history', araclar: 'tools' };

/** Classic query arguments → hash; null when there are none, or when there are others this screen does not know. */
export function legacyPresetsHash(args: URLSearchParams, own: readonly string[]): string | null {
  const extra = [...args.keys()].filter((k) => !own.includes(k));
  if (!extra.length || extra.some((k) => !LEGACY.includes(k))) return null;
  const id = args.get('preview') ?? '';
  const update = args.get('migration') ?? '';
  const patch = args.get('patch') ?? '';
  const same = !!args.get('same');
  if (patch) return previewHash({ kind: 'PATCH', id: patch, update: '', mode: 'APPLY', same });
  if (id && update) return previewHash({ kind: 'UPDATE', id, update, mode: 'APPLY', same });
  if (id) return previewHash({ kind: 'PRESET', id, update: '', mode: args.get('mode') === 'fill' ? 'FILL' : 'APPLY', same });
  return tabHash(LEGACY_TABS[args.get('tab') ?? ''] ?? 'presets');
}

export interface ScreenAddress {
  /** Start page of the menu address (the theme settings tab); '' without one. */
  start: string;
  hash: string;
}

export interface ScreenRouteOptions {
  /** Arguments that belong to the menu address itself. */
  own: readonly string[];
  /** Start page the screen was opened with. */
  start?: string;
  /** wp-admin address of a start page; without it every start page has the same address. */
  url?: (start: string) => string | undefined;
}

/**
 * The address of a screen with sub-pages: [address, go]. In wp-admin the Flux screen navigator owns the history
 * (`el` is any element of the screen); elsewhere the hash is followed directly.
 */
export function useScreenAddress(el: HTMLElement | null, options: ScreenRouteOptions): [ScreenAddress, (hash: string, start?: string) => void] {
  const opts = useRef(options);
  opts.current = options;
  const [address, setAddress] = useState<ScreenAddress>(() => ({
    start: options.start ?? '',
    hash: legacyPresetsHash(new URLSearchParams(window.location.search), options.own) ?? window.location.hash,
  }));
  const shown = useRef(address);
  const nav = useRef<SectionNavigator | null>(null);
  const show = useCallback((hash: string, start: string, scroll: boolean) => {
    const last = shown.current;
    shown.current = { start, hash };
    if (scroll && (last.hash !== hash || last.start !== start)) window.scrollTo?.({ top: 0 });
    setAddress(shown.current);
  }, []);

  useLayoutEffect(() => {
    const screens = sectionNavigator();
    const root = el?.closest<HTMLElement>('.flx-screen');
    if (root && screens) {
      nav.current = screens;
      const unbind = screens.bindSections(root, {
        resolve: (url, initial) => {
          const u = new URL(url);
          const old = initial ? legacyPresetsHash(u.searchParams, opts.current.own) : null;
          if (old) {
            for (const k of [...u.searchParams.keys()]) if (!opts.current.own.includes(k)) u.searchParams.delete(k);
            u.hash = old;
          }
          return parsePresetsHash(u.hash) ? u.href : null;
        },
        show,
      });
      return () => {
        nav.current = null;
        unbind();
      };
    }
    const follow = () => show(window.location.hash, shown.current.start, false);
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [el, show]);

  const go = useCallback(
    (hash: string, start = shown.current.start) => {
      const url = opts.current.url?.(start);
      if (nav.current?.go(url && start !== shown.current.start ? url + hash : hash)) return;
      if (start !== shown.current.start) show(hash, start, true);
      if (window.location.hash !== hash) window.location.hash = hash;
    },
    [show],
  );
  return [address, go];
}
