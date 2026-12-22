// Interaction tones of a brand colour, the same rules as Flux Admin's tokens.css (docs/flx-admin/TEMA.md):
// hover and pressed stay next to the colour (never black; a near-black colour gets lighter), text and focus keep their contrast.
import { palette, type BrandColors, type ThemeMode } from './index';

export interface BrandTones {
  primary: string;
  onPrimary: string;
  /** Filled button under the pointer / pressed. */
  primaryHover: string;
  primaryActive: string;
  /** The brand colour as text, link or icon: 4.5:1 on every surface. */
  primaryText: string;
  linkHover: string;
  /** Keyboard focus ring, 3:1. */
  focus: string;
  /** Plate of a row, tab or quiet button: pointer on it / pressed / selected / selected with the pointer on it. */
  hover: string;
  press: string;
  selected: string;
  selectedHover: string;
  /** Filled danger button. `danger` is the text tone. */
  dangerSolid: string;
  dangerSolidHover: string;
  onDanger: string;
}

export function rgb(hex: string): [number, number, number] | null {
  let h = hex.replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.slice(0, 3).replace(/./g, (c) => c + c);
  if (h.length !== 6 && h.length !== 8) return null;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** WCAG relative luminance 0..1. */
export function luminance(color: string): number {
  const c = rgb(color);
  if (!c) return 0.5;
  const [r, g, b] = c.map((x) => {
    const s = x / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/** Text color on a background (same rule as Flux Admin flxa_on_color). */
export const onColor = (bg: string): string => (contrast(bg, '#FFFFFF') >= contrast(bg, '#14171C') ? '#FFFFFF' : '#14171C');

/** `amount` (0..1) of `b` in `a`. A colour that is not hex stays as it is. */
export function mix(a: string, b: string, amount: number): string {
  const x = rgb(a);
  const y = rgb(b);
  if (!x || !y) return a;
  return '#' + x.map((v, i) => Math.round(v + ((y[i] ?? v) - v) * amount).toString(16).padStart(2, '0')).join('');
}

/** Moves `color` towards `to` until it reaches `ratio` on `bg`. */
function reach(color: string, to: string, bg: string, ratio: number): string {
  let out = color;
  for (let i = 1; i <= 20 && contrast(out, bg) < ratio; i++) out = mix(color, to, i / 20);
  return out;
}

const WHITE = '#FFFFFF';
const BLACK = '#000000';
/** Below this a colour already looks black: its hover has to go up, not down. */
const NEAR_BLACK = 0.075;

/** How much of the accent's text tone goes into a plate. Same shares as `--flxa-hover` … in plugins/flx-admin/assets/css/tokens.css. */
export const PLATES = {
  light: { hover: 0.07, press: 0.13, selected: 0.11, selectedHover: 0.16 },
  dark: { hover: 0.08, press: 0.12, selected: 0.15, selectedHover: 0.2 },
} as const satisfies Record<ThemeMode, Partial<Record<keyof BrandTones, number>>>;

export function brandTones(mode: ThemeMode, brand: BrandColors, base: { surface: string; text: string } = palette[mode]): BrandTones {
  const dark = mode === 'dark';
  const share = PLATES[mode];
  const away = dark ? WHITE : BLACK;
  // A brand colour that disappears on dark surfaces (near-black, deep blue) is lifted.
  const primary = dark ? reach(brand.primary, WHITE, base.surface, 3) : brand.primary;
  const up = luminance(primary) < NEAR_BLACK;
  const text = reach(primary, away, dark ? mix(base.surface, WHITE, 0.12) : '#EEF0F4', 4.9);
  const danger = dark ? '#D63B2F' : palette.light.danger;
  return {
    primary,
    onPrimary: primary === brand.primary ? brand.primaryContrast : onColor(primary),
    primaryHover: mix(primary, up ? WHITE : BLACK, up ? 0.14 : 0.1),
    primaryActive: mix(primary, up ? WHITE : BLACK, up ? 0.22 : 0.2),
    primaryText: text,
    linkHover: mix(text, !dark && luminance(text) < NEAR_BLACK / 2 ? WHITE : away, 0.18),
    focus: reach(primary, away, dark ? base.surface : '#EEF0F4', 3.2),
    hover: mix(base.surface, text, share.hover),
    press: mix(base.surface, text, share.press),
    selected: mix(base.surface, text, share.selected),
    selectedHover: mix(base.surface, text, share.selectedHover),
    dangerSolid: danger,
    dangerSolidHover: mix(danger, BLACK, 0.12),
    onDanger: WHITE,
  };
}
