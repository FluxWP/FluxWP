// A full screen with its own light / dark choice (Flux Tasks, Flux Studio), next to the panel's.
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { brand } from '@fluxwp/core';
import { useSiteTheme } from '@fluxwp/runtime';

export type ScreenMode = 'light' | 'dark';
export type ScreenThemePref = 'auto' | ScreenMode;

/** The panel's mode, without the panel theme the device's. */
function pageMode(): ScreenMode {
  const page = document.documentElement.classList;
  if (page.contains('flxa-html')) return page.contains('flxa-dark') ? 'dark' : 'light';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Mode the screen is drawn in; `root` is its outermost element. In wp-admin the choice goes to the host element: the
 * embed sets the `--flux-*` values of that mode there, so windows and menus follow too. FluxApp has no such host, see
 * `AppTheme`.
 */
export function useScreenTheme(root: RefObject<HTMLElement | null>, pref: ScreenThemePref): ScreenMode {
  const [around, setAround] = useState<ScreenMode>('light');
  const chosen = useRef(false);
  useLayoutEffect(() => {
    const above = root.current?.parentElement;
    const host = above?.closest<HTMLElement>('.flux-root');
    const sync = () => {
      // The embed writes the panel's mode here when it starts and when the panel changes: the own choice wins again.
      if (host && pref !== 'auto' && host.dataset.theme !== pref) host.dataset.theme = pref;
      const mode = (host ?? above?.closest<HTMLElement>('[data-theme]') ?? document.documentElement).dataset.theme;
      setAround(mode === 'dark' || mode === 'light' ? mode : pageMode());
    };
    if (pref !== 'auto') chosen.current = true;
    else if (host && chosen.current) {
      chosen.current = false;
      host.dataset.theme = pageMode();
    }
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(host ?? document.documentElement, { attributes: true, subtree: !host, attributeFilter: ['data-theme'] });
    const device = window.matchMedia?.('(prefers-color-scheme: dark)');
    device?.addEventListener('change', sync);
    return () => {
      mo.disconnect();
      device?.removeEventListener('change', sync);
    };
  }, [pref, root]);
  return pref === 'auto' ? around : pref;
}

/** FluxApp: puts the site theme of the screen's mode on the screen, which may differ from the app's. */
export function AppTheme({ root, theme }: { root: RefObject<HTMLElement | null>; theme: ScreenMode }) {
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
