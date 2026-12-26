// Sign-in settings screen texts. Keys are the English texts; Turkish comes from plugins/flx-login/tools/screen-tr.json
// (plugins/flx-login/tools/i18n.py writes i18n/tr.json). Other languages show English.
import { normalizeLocale } from '@fluxwp/core';
import tr from './i18n/tr.json';

const dicts: Record<string, Record<string, string>> = { tr };

export type Translate = (source: string, ...args: (string | number)[]) => string;

export function translator(locale: string): Translate {
  const d = dicts[normalizeLocale(locale)] ?? {};
  return (source, ...args) => {
    let i = 0;
    return (d[source] ?? source).replace(/%(?:(\d+)\$)?[sd]/g, (_m, pos: string | undefined) => String(args[pos ? Number(pos) - 1 : i++] ?? ''));
  };
}
