// Transfers screen texts. Keys are the English source strings of Flux Migrate; English and Turkish ship with the
// screen, other languages show the English source.
import { normalizeLocale } from '@fluxwp/core';
import en from './i18n/en.json';
import tr from './i18n/tr.json';

const dicts: Record<string, Record<string, string>> = { en, tr };

export type Translate = (source: string, ...args: (string | number)[]) => string;

/** printf-style %s / %d / %1$s placeholders. */
function fill(text: string, args: (string | number)[]): string {
  let i = 0;
  return text.replace(/%%|%(?:(\d+)\$)?[sd]/g, (m, pos: string | undefined) => (m === '%%' ? '%' : String(args[pos ? Number(pos) - 1 : i++] ?? '')));
}

export function translator(locale: string): Translate {
  const d = dicts[normalizeLocale(locale)] ?? {};
  return (source, ...args) => fill(d[source] ?? source, args);
}
