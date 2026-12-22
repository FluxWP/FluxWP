import { describe, expect, it } from 'vitest';
import { brandTones, contrast, luminance, palette, themeFromConfig, toCssVars } from './index';

const ACCENTS = ['#1F2937', '#1B7F4B', '#2563EB', '#EA580C', '#FDE047', '#000000', '#FFFFFF'];
const brand = (primary: string) => ({ primary, primaryContrast: '#FFFFFF', accent: '#222222' });

describe('brandTones', () => {
  for (const mode of ['light', 'dark'] as const) {
    for (const accent of ACCENTS) {
      it(`${accent} ${mode}: readable text and focus, hover next to the colour`, () => {
        const t = brandTones(mode, brand(accent));
        const surface = palette[mode].surface;
        for (const plate of [surface, t.hover, t.selected]) expect(contrast(t.primaryText, plate)).toBeGreaterThanOrEqual(4.5);
        for (const plate of [t.hover, t.press, t.selected, t.selectedHover]) expect(contrast(palette[mode].text, plate)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.focus, surface)).toBeGreaterThanOrEqual(3);
        if (mode === 'dark') expect(contrast(t.primary, surface)).toBeGreaterThanOrEqual(3);
        expect(t.primaryHover).not.toBe(t.primary);
        expect(contrast(t.primaryHover, t.primary)).toBeLessThan(1.7);
        expect(contrast(t.onDanger, t.dangerSolidHover)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
  it('a near-black colour gets lighter under the pointer, the others darker', () => {
    const near = brandTones('light', brand('#1F2937'));
    expect(luminance(near.primaryHover)).toBeGreaterThan(luminance(near.primary));
    const blue = brandTones('light', brand('#2563EB'));
    expect(luminance(blue.primaryHover)).toBeLessThan(luminance(blue.primary));
  });
  it('web variables follow Flux Admin and fall back to the computed tone', () => {
    const v = toCssVars('dark', brand('#1F2937'));
    const t = brandTones('dark', brand('#1F2937'));
    expect(v['--flux-primary']).toBe(`var(--flxa-accent, ${t.primary})`);
    expect(v['--flux-primary-contrast']).toBe(`var(--flxa-on-accent, ${t.onPrimary})`);
    expect(v['--flux-primary-text']).toBe(`var(--flxa-accent-strong, ${t.primaryText})`);
  });
  it('the app theme carries the same tones', () => {
    const { colors } = themeFromConfig({ mode: 'light', brand: brand('#2563EB') });
    expect(colors.primaryHover).toBe(brandTones('light', brand('#2563EB')).primaryHover);
  });
});
