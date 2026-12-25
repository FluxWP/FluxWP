// Screens of this module folder, by flxapp_modules id (src/registry.ts).
import type { ModuleScreens } from '../registry';

export const screens: ModuleScreens = {
  'flxr-users': () => import('./UsersScreen').then((m) => ({ default: m.UsersScreen })),
  'flxr-roles': () => import('./RolesScreen').then((m) => ({ default: m.RolesScreen })),
  'flxr-security': () => import('./SecurityScreen').then((m) => ({ default: m.SecurityScreen })),
};
