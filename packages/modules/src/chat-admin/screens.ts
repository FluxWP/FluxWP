// Screens of this module folder, by flxapp_modules id (src/registry.ts).
import type { ModuleScreens } from '../registry';
import { loadTexts } from './i18n';

/** The page's language comes with the screen, so the first paint is translated. */
const texts = () => loadTexts(document.documentElement.lang || 'en');

export const screens: ModuleScreens = {
  'flxc-settings': () => Promise.all([import('./settings/SettingsScreen'), texts()]).then(([m]) => ({ default: m.SettingsScreen })),
  'flxc-reports': () => Promise.all([import('./reports/ReportsScreen'), texts()]).then(([m]) => ({ default: m.ReportsScreen })),
  'flxc-assistant': () => Promise.all([import('./assistant/AssistantScreen'), texts()]).then(([m]) => ({ default: m.AssistantScreen })),
};
