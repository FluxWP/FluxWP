// What a WhatsApp or SMS text becomes on the phone: length, SMS parts, characters SMS cannot carry, WhatsApp marks.

/** GSM 03.38 basic alphabet; characters of the extension table count as two. */
const GSM = '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM_EXT = '^{}\\[~]|€';
const TR_SHIFT = 'çğışĞİŞ';
const TR_ASCII: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ş: 's', Ğ: 'G', İ: 'I', Ş: 'S', Ç: 'C', ö: 'o', Ö: 'O', ü: 'u', Ü: 'U' };

export interface SmsInfo {
  /** The text as it arrives. */
  text: string;
  length: number;
  parts: number;
  /** Characters of a single SMS. */
  single: number;
  /** Characters of the parts in use. */
  capacity: number;
  unsupported: string[];
}

export function smsInfo(source: string, turkish: boolean): SmsInfo {
  let length = 0;
  let text = '';
  const unsupported: string[] = [];
  for (const c of Array.from(source)) {
    const ch = turkish ? c : TR_ASCII[c] ?? c;
    text += ch;
    if (GSM.includes(ch)) length += 1;
    else if (GSM_EXT.includes(ch) || (turkish && TR_SHIFT.includes(ch))) length += 2;
    else {
      length += 1;
      if (ch !== '\uFE0F' && ch !== '\u200D' && !unsupported.includes(ch)) unsupported.push(ch);
    }
  }
  const single = turkish ? 155 : 160;
  const part = turkish ? 146 : 153;
  const parts = length <= single ? (length ? 1 : 0) : Math.ceil(length / part);
  return { text, length, parts, single, capacity: parts <= 1 ? single : parts * part, unsupported };
}

export interface Person {
  to: string;
  name: string;
}

/** The text one person gets: first variation, opt-out line, variables filled in. */
export function fillMessage(source: string, person: Person, footer: string, channel: 'WHATSAPP' | 'SMS'): string {
  let raw = source.replace(/\{([^{}]*\|[^{}]*)\}/g, (_m, options: string) => options.split('|')[0] ?? '');
  if (footer && raw.trim() && !raw.includes(footer)) raw = raw.trimEnd() + (channel === 'WHATSAPP' ? '\n\n_' + footer + '_' : '\n' + footer);
  return raw
    .replaceAll('{ad_soyad}', () => person.name)
    .replaceAll('{ad}', () => person.name.split(/\s+/)[0] ?? '')
    .replaceAll('{telefon}', () => person.to);
}

export type Mark = 'code' | 'strong' | 'em' | 's' | 'link';
export interface Piece {
  text: string;
  mark?: Mark;
  children?: Piece[];
}
const MARKS: [Mark, RegExp][] = [
  ['code', /```([\s\S]+?)```/],
  ['strong', /(?<![^\s.,;:!?(])\*(\S(?:[^*\n]*\S)?)\*(?![^\s.,;:!?)])/],
  ['em', /(?<![^\s.,;:!?(])_(\S(?:[^_\n]*\S)?)_(?![^\s.,;:!?)])/],
  ['s', /(?<![^\s.,;:!?(])~(\S(?:[^~\n]*\S)?)~(?![^\s.,;:!?)])/],
  ['link', /(https?:\/\/[^\s<]+)/],
];

/** WhatsApp formatting (*bold*, _italic_, ~strike~, ```mono```, links) as a tree. */
export function whatsappPieces(text: string): Piece[] {
  let first: { mark: Mark; at: number; all: string; inner: string } | null = null;
  for (const [mark, re] of MARKS) {
    const m = re.exec(text);
    if (m && (first === null || m.index < first.at)) first = { mark, at: m.index, all: m[0], inner: m[1] ?? '' };
  }
  if (!first) return text ? [{ text }] : [];
  const { mark, at, all, inner } = first;
  const plain = mark === 'code' || mark === 'link';
  return [...(at ? [{ text: text.slice(0, at) }] : []), plain ? { text: inner, mark } : { text: '', mark, children: whatsappPieces(inner) }, ...whatsappPieces(text.slice(at + all.length))];
}
