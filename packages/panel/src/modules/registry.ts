// Panelde yerel ekranı olan modüller: uygulamanın kendi ekranları + @fluxwp/modules (WP admin ile ortak).
import { createElement, lazy, Suspense, type ComponentType } from 'react';
import { Loading } from '@fluxwp/ui';
import type { ModuleInfo } from '@fluxwp/core';
import { moduleScreens } from '@fluxwp/modules';
import { Dashboard } from '../screens/Dashboard';

/** Sunucuda kaydı olmayan, uygulamanın kendi modülleri (WP çekirdek menülerine bağlanır). */
export const builtinModules: Record<string, ModuleInfo> = {
  'core-dashboard': { title: 'Dashboard', menu: 'index.php', icon: 'dashboard', order: 0 },
};

type Loader = () => Promise<{ default: ComponentType }>;

/**
 * Screens of plugins that are not in this repository (private plugins built with @fluxwp/plugin-kit). Only the
 * desktop OTA build copies them to `<vite root>/extras/<plugin>/screens/` (tools/fluxapp/desktop-extras.mjs,
 * never committed); everywhere else this is empty. A screen id already in @fluxwp/modules wins.
 */
const extraLoaders: Record<string, Loader> = {};
for (const [path, map] of Object.entries(import.meta.glob<Record<string, Loader>>('/extras/*/screens/index.ts', { eager: true, import: 'screens' })).sort()) {
  for (const [id, load] of Object.entries(map ?? {})) {
    if (id in extraLoaders || id in moduleScreens) console.error(`[panel] extra screen "${id}" (${path}) is declared twice; the first one is used.`);
    else extraLoaders[id] = load;
  }
}
const extraScreens: Record<string, ComponentType> = Object.fromEntries(
  Object.entries(extraLoaders).map(([id, load]) => {
    const Screen = lazy(load);
    return [id, () => createElement(Suspense, { fallback: createElement(Loading) }, createElement(Screen))];
  }),
);

export const screens: Record<string, ComponentType> = {
  'core-dashboard': Dashboard,
  ...extraScreens,
  ...moduleScreens,
};

export const implemented: ReadonlySet<string> = new Set(Object.keys(screens));
