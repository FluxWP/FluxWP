// Tasarım token'ları. Web'de CSS değişkenine, RN'de tema objesine çevrilir.
// Marka renkleri (primary/accent) brand.json'dan gelir ve buradaki varsayılanı ezer.

import { PLATES, brandTones, type BrandTones } from './tones';

export type ThemeMode = 'light' | 'dark';

export interface BrandColors {
  primary: string;
  primaryContrast: string;
  accent: string;
}

export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;
// Flux Admin medium radius: card 14, control 10, small 8.
export const radius = { sm: 8, md: 10, lg: 14, xl: 20, full: 999 } as const;
const system = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
export const font = {
  family: `Figtree, ${system}`,
  heading: `Figtree, Nunito, ${system}`,
  mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  size: { xs: 12, sm: 13, md: 14, lg: 16, xl: 20, xxl: 28 },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
} as const;

// Antrasit + neutral gray (zinc) surfaces, matching Flux Admin defaults and themes/fluxwp theme.json
// (base, mint, line, ink). Brand indigo / amber override primary and accent.
export const palette = {
  light: {
    bg: '#F3F2EF',
    surface: '#FFFFFF',
    surface2: '#F6F6F7',
    border: '#E4E4E7',
    text: '#111827',
    textMuted: '#4B5563',
    sidebar: '#FFFFFF',
    sidebarText: '#1F2937',
    sidebarActive: '#EEF2FF',
    danger: '#B42318',
    warning: '#A04A06',
    success: '#1F7A4D',
    info: '#1D5FA8',
    surface3: '#EDEDEF',
    overlay: 'rgba(6,7,14,.5)',
  },
  dark: {
    bg: '#101114',
    surface: '#191B20',
    surface2: '#1D1D20',
    border: '#2E2E33',
    text: '#E8E9EF',
    textMuted: '#9A9EAE',
    sidebar: '#14161A',
    sidebarText: '#E8E9EF',
    sidebarActive: '#252833',
    danger: '#FF8A80',
    warning: '#F0A35E',
    success: '#3DDC97',
    info: '#8DBBF2',
    surface3: '#27272B',
    overlay: 'rgba(0,0,0,.6)',
  },
} as const;

export type ColorKey = keyof (typeof palette)['light'];
export type ThemeColors = Record<ColorKey, string> & BrandColors;

export function themeColors(mode: ThemeMode, brand: BrandColors): ThemeColors {
  return { ...palette[mode], ...brand };
}

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

type Plate = keyof (typeof PLATES)['light'];

/** Flux Admin's variable for each tone. Its light / dark accent and its interaction tones are one set for the whole panel. */
const ADMIN_TONES: Record<Exclude<keyof BrandTones, Plate>, string> = {
  primary: '--flxa-accent',
  onPrimary: '--flxa-on-accent',
  primaryHover: '--flxa-accent-hover',
  primaryActive: '--flxa-accent-active',
  primaryText: '--flxa-accent-strong',
  linkHover: '--flxa-link-hover',
  focus: '--flxa-focus',
  dangerSolid: '--flxa-danger',
  dangerSolidHover: '--flxa-danger-hover',
  onDanger: '--flxa-on-danger',
};

/** Flux Admin's variable for each surface and text colour, so a screen's cards and fields look like the rest of the panel. */
const ADMIN_SURFACES = {
  bg: '--flxa-bg',
  surface: '--flxa-card',
  surface2: '--flxa-surface-2',
  surface3: '--flxa-surface-3',
  border: '--flxa-border',
  text: '--flxa-text',
  textMuted: '--flxa-muted',
  sidebar: '--flxa-side',
  sidebarText: '--flxa-text',
  sidebarActive: '--flxa-sel',
} as const satisfies Partial<Record<ColorKey, string>>;

/**
 * Web: `--flux-*` CSS değişkenleri. Surfaces, text, the brand colour and its tones follow Flux Admin when it dresses
 * the page (`var(--flxa-…)`); without it (or on a public page) the values computed from `brand` apply. `panel: false`
 * keeps the computed values: a screen with its own light / dark switch that differs from the panel's.
 */
export function toCssVars(mode: ThemeMode, brand: BrandColors, panel = true): Record<string, string> {
  const vars: Record<string, string> = {};
  const put = (key: string, value: string, admin?: string) => {
    vars[`--flux-${kebab(key)}`] = admin && panel ? `var(${admin}, ${value})` : value;
  };
  const colors = themeColors(mode, brand);
  const surfaces: Partial<Record<string, string>> = ADMIN_SURFACES;
  for (const [k, v] of Object.entries(colors)) put(k, v, surfaces[k]);
  const tones = brandTones(mode, brand);
  for (const [k, v] of Object.entries(ADMIN_TONES) as [keyof typeof ADMIN_TONES, string][]) put(k, tones[k], v);
  for (const [k, share] of Object.entries(PLATES[mode])) vars[`--flux-${kebab(k)}`] = `color-mix(in srgb, var(--flux-primary-text) ${Math.round(share * 100)}%, var(--flux-surface))`;
  vars['--flux-primary-contrast'] = vars['--flux-on-primary'] ?? brand.primaryContrast;
  for (const [k, v] of Object.entries(space)) vars[`--flux-space-${k}`] = `${v}px`;
  for (const [k, v] of Object.entries(radius)) vars[`--flux-radius-${k}`] = `${v}px`;
  for (const [k, v] of Object.entries(font.size)) vars[`--flux-font-${k}`] = `${v}px`;
  vars['--flux-font-family'] = font.family;
  vars['--flux-font-heading'] = font.heading;
  vars['--flux-font-mono'] = font.mono;
  return vars;
}

/** React Native: düz tema objesi. */
export function nativeTheme(mode: ThemeMode, brand: BrandColors) {
  return { mode, colors: themeColors(mode, brand), space, radius, font };
}

export * from './tones';
export * from './theme';
