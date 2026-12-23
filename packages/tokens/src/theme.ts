// Account theme = palette + brand colors + config.theme (site: WordPress theme.json + Flux Admin + preset,
// derived on the server, plan §8.2) + white-label overrides. Web: toCssVars(); RN: Unistyles themes.
import { font, palette, radius as baseRadius, space, type BrandColors } from './index';
import { brandTones, contrast, onColor, rgb, type BrandTones } from './tones';

export { contrast, luminance, onColor } from './tones';

/** Colors a site config may set (flx-app-config/1 `theme.light|dark`). */
export interface ThemeColorsInput {
  primary?: string;
  onPrimary?: string;
  accent?: string;
  bg?: string;
  surface?: string;
  surface2?: string;
  border?: string;
  text?: string;
  textMuted?: string;
  danger?: string;
  warning?: string;
  success?: string;
  info?: string;
}

export interface ThemeConfigInput {
  light?: ThemeColorsInput;
  dark?: ThemeColorsInput;
  radius?: 'small' | 'medium' | 'large';
  density?: 'compact' | 'comfortable';
  /** Site font from theme.json / Flux Admin. Only the allowlist is applied. */
  font?: { body?: string; heading?: string };
}

export type Mode = 'light' | 'dark';

export interface AppThemeColors extends Omit<BrandTones, 'primary' | 'onPrimary'> {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  textMuted: string;
  sidebar: string;
  sidebarText: string;
  sidebarActive: string;
  danger: string;
  warning: string;
  success: string;
  info: string;
  surface3: string;
  overlay: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  accent: string;
}

export interface AppTheme {
  mode: Mode;
  colors: AppThemeColors;
  space: typeof space;
  radius: { sm: number; md: number; lg: number; xl: number; full: number };
  font: Omit<typeof font, 'family' | 'heading'> & { family: string; heading: string };
  density: 'compact' | 'comfortable';
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = /^rgba?\([\d\s.,%]+\)$/i;
const isColor = (v: unknown): v is string => typeof v === 'string' && (HEX.test(v.trim()) || RGB.test(v.trim()));

const KEYS: (keyof ThemeColorsInput)[] = ['primary', 'onPrimary', 'accent', 'bg', 'surface', 'surface2', 'border', 'text', 'textMuted', 'danger', 'warning', 'success', 'info'];

/** Keeps only known keys with plain color values (server data is untrusted). */
export function cleanColors(input: unknown): ThemeColorsInput {
  const out: ThemeColorsInput = {};
  if (!input || typeof input !== 'object') return out;
  for (const k of KEYS) {
    const v = (input as Record<string, unknown>)[k];
    if (isColor(v)) out[k] = v.trim();
  }
  return out;
}

export function alpha(color: string, a: number): string {
  const c = rgb(color);
  return c ? `rgba(${c[0]},${c[1]},${c[2]},${a})` : color;
}

const RADIUS = { small: 0.6, medium: 1, large: 1.4 } as const;
const SYSTEM = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const FONT_FACES = new Set(['Inter', 'Figtree', 'Nunito', 'Nunito Sans']);

/** Quoted face plus the default stack. Unknown names are dropped (server data is untrusted). */
function fontStack(name: unknown, fallback: string): string {
  if (name === 'System') return SYSTEM;
  if (typeof name !== 'string' || !FONT_FACES.has(name)) return fallback;
  const face = name.includes(' ') ? `"${name}"` : name;
  return `${face}, ${fallback}`;
}

export interface ThemeInput {
  mode: Mode;
  brand: BrandColors;
  /** Site config theme (server). */
  config?: ThemeConfigInput;
  /** White-label brand overrides, applied last. */
  overrides?: { light?: ThemeColorsInput; dark?: ThemeColorsInput };
}

export function themeFromConfig({ mode, brand, config, overrides }: ThemeInput): AppTheme {
  const site = cleanColors(config?.[mode]);
  const over = cleanColors(overrides?.[mode]);
  const p = palette[mode];
  const pick = <K extends keyof ThemeColorsInput>(k: K, fallback: string) => over[k] ?? site[k] ?? fallback;

  let primary = pick('primary', brand.primary);
  // A dark brand primary disappears on dark surfaces when the site sends no dark tone.
  if (mode === 'dark' && !over.primary && !site.primary && contrast(primary, p.bg) < 3) primary = '#818CF8';
  const surface = pick('surface', p.surface);
  const onPrimary = over.onPrimary ?? site.onPrimary ?? (primary === brand.primary ? brand.primaryContrast : onColor(primary));
  const colors: AppThemeColors = {
    ...brandTones(mode, { primary, primaryContrast: onPrimary, accent: brand.accent }, { surface, text: pick('text', p.text) }),
    bg: pick('bg', p.bg),
    surface,
    surface2: pick('surface2', p.surface2),
    border: pick('border', p.border),
    text: pick('text', p.text),
    textMuted: pick('textMuted', p.textMuted),
    sidebar: site.surface ?? p.sidebar,
    sidebarText: site.text ?? p.sidebarText,
    sidebarActive: alpha(primary, mode === 'dark' ? 0.22 : 0.1),
    danger: pick('danger', p.danger),
    warning: pick('warning', p.warning),
    success: pick('success', p.success),
    info: pick('info', p.info),
    surface3: p.surface3,
    overlay: p.overlay,
    primary,
    onPrimary,
    primarySoft: alpha(primary, mode === 'dark' ? 0.22 : 0.1),
    accent: pick('accent', brand.accent),
  };
  const f = RADIUS[config?.radius ?? 'medium'];
  return {
    mode,
    colors,
    space,
    radius: { sm: Math.round(baseRadius.sm * f), md: Math.round(baseRadius.md * f), lg: Math.round(baseRadius.lg * f), xl: Math.round(baseRadius.xl * f), full: baseRadius.full },
    font: { ...font, family: fontStack(config?.font?.body, font.family), heading: fontStack(config?.font?.heading, font.heading) },
    density: config?.density ?? 'comfortable',
  };
}
