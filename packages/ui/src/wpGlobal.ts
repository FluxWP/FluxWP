// Things only some wp-admin pages load: the media library (wp.media), the classic editor (wp.editor), Flux AI's chat.
// Opened in place, a screen may not have them yet: the Flux screen navigator (plugins/flx-graphql/assets/js/screens.js)
// brings what the screen's page names in 'needs' / 'wants' from that page. Outside wp-admin there is nothing to bring.
import { useCallback, useEffect, useReducer } from 'react';

interface ScreensNav {
  can?: (name: string) => boolean;
  need?: (name: string) => Promise<boolean>;
}

const nav = (): ScreensNav | undefined => (typeof window === 'undefined' ? undefined : (window as { FlxScreens?: ScreensNav }).FlxScreens);

function read(path: string): unknown {
  if (typeof window === 'undefined') return undefined;
  let o: unknown = window;
  for (const key of path.split('.')) {
    if (o === null || (typeof o !== 'object' && typeof o !== 'function')) return undefined;
    o = (o as Record<string, unknown>)[key];
  }
  return o || undefined;
}

export interface WpGlobal<T> {
  /** The global while it is on the page. */
  value: T | undefined;
  /** It is here or load() can bring it: show the button that uses it. */
  can: boolean;
  /** Brings it, at once when it is already here. */
  load: () => Promise<T | undefined>;
}

/** `path`: a dotted path from window, as the page's 'needs' / 'wants' name it ("wp.media"). */
export function useWpGlobal<T>(path: string): WpGlobal<T> {
  const [, seen] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    window.addEventListener('flx-screens:parts', seen);
    return () => window.removeEventListener('flx-screens:parts', seen);
  }, []);
  const load = useCallback(async () => {
    if (!read(path)) await nav()?.need?.(path);
    return read(path) as T | undefined;
  }, [path]);
  const value = read(path) as T | undefined;
  return { value, can: value !== undefined || !!nav()?.can?.(path), load };
}
