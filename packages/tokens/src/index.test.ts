import { describe, expect, it } from 'vitest';
import { toCssVars, nativeTheme } from './index';

const brand = { primary: '#111111', primaryContrast: '#ffffff', accent: '#222222' };

describe('tokens', () => {
  it('marka rengi paleti ezer', () => {
    const v = toCssVars('light', brand);
    expect(v['--flux-primary']).toBe('var(--flxa-accent, #111111)');
    expect(v['--flux-text-muted']).toBeDefined();
    expect(v['--flux-space-4']).toBe('16px');
  });
  it('surfaces follow the panel, also in dark', () => {
    expect(toCssVars('light', brand)['--flux-surface']).toBe('var(--flxa-card, #FFFFFF)');
    expect(toCssVars('dark', brand)['--flux-bg']).toBe('var(--flxa-bg, #101114)');
    expect(toCssVars('dark', brand)['--flux-text-muted']).toBe('var(--flxa-muted, #9A9EAE)');
  });
  it('a screen in another mode than the panel keeps its own colours', () => {
    const own = toCssVars('dark', brand, false);
    expect(own['--flux-surface']).toBe('#191B20');
    expect(Object.values(own).filter((v) => v.includes('--flxa-'))).toEqual([]);
  });
  it('native tema mod taşır', () => {
    expect(nativeTheme('dark', brand).colors.bg).toBe('#101114');
    expect(nativeTheme('light', brand).colors.bg).toBe('#F3F2EF');
    expect(nativeTheme('light', brand).colors.text).toBe('#111827');
  });
});
