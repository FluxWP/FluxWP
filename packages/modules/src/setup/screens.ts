// Screens of this module folder, by flxapp_modules id (src/registry.ts).
import type { ModuleScreens } from '../registry';

export const screens: ModuleScreens = {
  'flxk-packages': () => import('./PackagesScreen').then((m) => ({ default: m.PackagesScreen })),
  'flxk-presets': () => import('./presets/PresetsScreen').then((m) => ({ default: m.PresetsScreen })),
  'flxk-settings': () => import('./SettingsScreen').then((m) => ({ default: m.SettingsScreen })),
  'flxk-wizard': () => import('./wizard/Wizard').then((m) => ({ default: m.WizardScreen })),
};
