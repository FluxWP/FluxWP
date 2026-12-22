// What the setup wizard knows and decides, without any screen: the steps of this site, the selection rules and the
// list of work the choices turn into.
import type { FlxSetupPlanQuery, FlxSetupStepKind, FlxSetupWizardQuery, FlxSetupWizardStepKind } from '@fluxwp/graphql/types';
import type { Translate } from '../i18n';

export type WizardData = FlxSetupWizardQuery['flxSetupWizard'];
export type WizardPackage = WizardData['packages'][number];
export type WizardCard = WizardData['core'][number];
export type WizardStyle = WizardData['styles'][number];
export type WizardPreset = WizardData['presets'][number];
export type PlanStep = FlxSetupPlanQuery['flxSetupPlan'][number];

export type StepId = 'intro' | 'base' | 'appearance' | 'install' | 'done' | `group:${string}`;
export type LookTab = 'identity' | 'preset' | 'color' | 'pages';

export interface Logo {
  id: number;
  url: string;
}
export interface Choices {
  /** Selected packages. */
  picked: ReadonlySet<string>;
  preset: string;
  style: string;
  name: string;
  tagline: string;
  logo: Logo | null;
  pages: ReadonlySet<string>;
}

/** Cards that select at least one package the server offers. */
export const coreCards = (d: WizardData): WizardCard[] => d.core.filter((c) => c.slugs.some((s) => d.packages.some((p) => p.slug === s)));

/** Packages listed under a group (those of the first choice are not repeated). */
export const groupPackages = (d: WizardData, group: string): WizardPackage[] => d.packages.filter((p) => !p.core && p.group === group);

export function stepsOf(d: WizardData): StepId[] {
  const groups = d.groups.filter((g) => groupPackages(d, g.key).length).map((g): StepId => `group:${g.key}`);
  return ['intro', ...(coreCards(d).length ? (['base'] as const) : []), ...groups, 'appearance', 'install', 'done'];
}

export function tabsOf(d: WizardData): LookTab[] {
  return ['identity', 'preset', ...(d.styles.length && d.hasTheme ? (['color'] as const) : []), ...(d.pages.length ? (['pages'] as const) : [])];
}

export const cardOn = (d: WizardData, picked: ReadonlySet<string>, card: WizardCard): boolean => card.slugs.every((s) => picked.has(s) || !d.packages.some((p) => p.slug === s));

function withCard(d: WizardData, picked: ReadonlySet<string>, card: WizardCard, on: boolean): Set<string> {
  const next = new Set(picked);
  for (const s of card.slugs) if (d.packages.some((p) => p.slug === s)) next[on ? 'add' : 'delete'](s);
  return next;
}

/** A kind of site (store, nonprofit) takes the place of the other one; a card of its own only changes itself. */
export function toggleCard(d: WizardData, picked: ReadonlySet<string>, card: WizardCard): Set<string> {
  const on = !cardOn(d, picked, card);
  if (card.solo) return withCard(d, picked, card, on);
  return coreCards(d)
    .filter((c) => !c.solo)
    .reduce((set, c) => withCard(d, set, c, c.key === card.key && on), new Set(picked));
}

export function firstChoices(d: WizardData): Choices {
  let picked: Set<string> = new Set(d.packages.filter((p) => p.recommended || p.active).map((p) => p.slug));
  // One kind of site at a time: the installed one, else the first suggested one.
  const kinds = coreCards(d).filter((c) => !c.solo);
  const has = (c: WizardCard, test: (p: WizardPackage) => boolean) => d.packages.some((p) => c.slugs.includes(p.slug) && test(p));
  const kind = kinds.find((c) => has(c, (p) => p.active)) ?? kinds.find((c) => has(c, (p) => picked.has(p.slug)));
  for (const c of kinds) picked = withCard(d, picked, c, c === kind);
  return {
    picked,
    preset: shownPresets(d)[0]?.id ?? 'blank',
    style: d.styles[0]?.key ?? '',
    name: d.siteName,
    tagline: d.tagline,
    logo: null,
    pages: new Set(d.pages.map((p) => p.key).filter((k) => ['about', 'blog', 'contact'].includes(k))),
  };
}

export const shownPresets = (d: WizardData): WizardPreset[] => d.presets.filter((p) => d.hasTheme || !p.needsTheme);
export const presetOf = (d: WizardData, id: string): WizardPreset | undefined => shownPresets(d).find((p) => p.id === id) ?? shownPresets(d)[0];
export const styleOf = (d: WizardData, key: string): WizardStyle | undefined => d.styles.find((s) => s.key === key);
export const iconOf = (d: WizardData, slug: string): string => (slug === 'fluxwp' ? d.themeIcon : (d.packages.find((p) => p.slug === slug)?.icon ?? '')) || d.setupIcon;

/* ---------- work ---------- */

export type Job = { type: 'package'; kind: FlxSetupStepKind; slug: string } | { type: 'wizard'; kind: FlxSetupWizardStepKind; value: string };
export type RowStatus = 'waiting' | 'working' | 'done' | 'failed';
export interface WorkRow {
  key: string;
  icon: string;
  name: string;
  detail: string;
  jobs: Job[];
  /** Counts as an installed plugin in the summary. */
  plugin: boolean;
  status: RowStatus;
}

/** Packages to ask a plan for: the theme first, then the chosen ones, then the package of the preset. */
export function packagesToInstall(d: WizardData, c: Choices): string[] {
  const preset = presetOf(d, c.preset);
  return [...(d.hasTheme ? ['fluxwp'] : []), ...d.packages.filter((p) => c.picked.has(p.slug)).map((p) => p.slug), ...(preset?.package ? [preset.package] : [])];
}

export function packageRows(d: WizardData, plan: readonly PlanStep[], t: Translate): WorkRow[] {
  const rows: WorkRow[] = [];
  for (const s of plan) {
    let row = rows.find((r) => r.key === s.slug);
    if (!row) {
      row = { key: s.slug, icon: iconOf(d, s.slug), name: s.slug === 'fluxwp' ? t('FluxWP theme') : s.name, detail: s.why, jobs: [], plugin: false, status: 'waiting' };
      rows.push(row);
    }
    row.jobs.push({ type: 'package', kind: s.kind, slug: s.slug });
    row.plugin ||= s.slug !== 'fluxwp' && (s.kind === 'INSTALL' || s.kind === 'WPORG');
  }
  return rows;
}

/** Everything after the packages. The logo follows the theme (each theme keeps its own), the preset follows both. */
export function siteRows(d: WizardData, c: Choices, t: Translate): WorkRow[] {
  const rows: WorkRow[] = [];
  const add = (kind: FlxSetupWizardStepKind, value: string, name: string, detail = '', icon = d.setupIcon) =>
    rows.push({ key: kind, icon, name, detail, jobs: [{ type: 'wizard', kind, value }], plugin: false, status: 'waiting' });
  const style = styleOf(d, c.style);
  const preset = presetOf(d, c.preset);
  const pages = d.pages.filter((p) => c.pages.has(p.key));
  if (d.hasTheme) add('THEME', '', t('Activating the theme'), '', iconOf(d, 'fluxwp'));
  if (d.hasTheme && style) add('STYLE', style.key, t('Colour'), style.name, iconOf(d, 'fluxwp'));
  if (c.logo) add('LOGO', String(c.logo.id), t('Logo'), '', c.logo.url);
  if (preset && preset.id !== 'blank') add('PRESET', preset.id, t('Preset'), preset.name);
  if (pages.length) add('PAGES', pages.map((p) => p.key).join(','), t('Pages'), pages.map((p) => p.title).join(', '));
  add('NAME', c.name, t('Site name'), c.name);
  if (c.tagline !== d.tagline) add('TAGLINE', c.tagline, t('Tagline'), c.tagline);
  return rows;
}

/** A busy or slow server (429, 5xx): the same step is worth another try after a while. */
export const isBusyAnswer = (texts: readonly string[]): boolean => texts.some((x) => /HTTP (408|425|429|5\d\d)/.test(x));
