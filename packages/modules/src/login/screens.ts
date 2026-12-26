// Screens of this module folder, by flxapp_modules id (src/registry.ts).
import type { ModuleScreens } from '../registry';

export const screens: ModuleScreens = {
  'flxlg-settings': () => import('./LoginScreen').then((m) => ({ default: m.LoginScreen })),
};
