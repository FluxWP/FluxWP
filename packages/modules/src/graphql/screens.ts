// Screens of this module folder, by flxapp_modules id (src/registry.ts).
import type { ModuleScreens } from '../registry';

export const screens: ModuleScreens = {
  'flxgql-settings': () => import('./GraphqlSettingsScreen').then((m) => ({ default: m.GraphqlSettingsScreen })),
};
