// Application › Appearance: theme, mobile and desktop shell, screens, and the two-platform preview.
// The site layer is an open versioned document (flxapp_app option); the server sanitizes it exactly as for presets.
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAppAdminAppearance, FlxAppAdminAppearanceSave } from '@fluxwp/graphql/operations';
import type { FlxAppAdminAppearanceQuery } from '@fluxwp/graphql/types';
import { Check, Loading } from '@fluxwp/ui';
import { ColorField, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { SearchSelect, Section } from '../panelParts';
import { FormSave, Lead, LoadError, payloadError, useScreen } from './common';

type Ap = FlxAppAdminAppearanceQuery['flxAppAdminAppearance'];
type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

interface Tab {
  target: string;
  label: string;
  icon: string;
  badge: string;
}
interface Draft {
  mode: string;
  radius: string;
  density: string;
  fontBody: string;
  fontHeading: string;
  colors: Record<'light' | 'dark', Record<string, string>>;
  nav: string;
  mHome: string;
  tabs: Tab[];
  drawer: boolean;
  showLogo: boolean;
  mSwitcher: boolean;
  topStyle: string;
  dHome: string;
  dSwitcher: boolean;
  commands: string[];
  screens: Record<string, boolean>;
}

const COLOR_KEYS = ['primary', 'accent', 'bg', 'surface', 'text'];

function draftOf(a: Ap): Draft {
  const o = rec(a.option);
  const theme = rec(o.theme);
  const shell = rec(o.shell);
  const mob = rec(shell.mobile);
  const desk = rec(shell.desktop);
  const tabs = list(mob.tabs).map((t) => rec(t));
  const colors = { light: {} as Record<string, string>, dark: {} as Record<string, string> };
  for (const m of ['light', 'dark'] as const) for (const k of COLOR_KEYS) colors[m][k] = str(rec(theme[m])[k]);
  const on = (v: unknown, d: boolean) => (v === undefined ? d : !!v);
  return {
    mode: str(theme.mode) || 'system',
    radius: str(theme.radius),
    density: str(theme.density),
    fontBody: str(rec(theme.font).body),
    fontHeading: str(rec(theme.font).heading),
    colors,
    nav: str(mob.nav) || 'tabs+drawer',
    mHome: str(mob.home),
    tabs: Array.from({ length: 5 }, (_, i) => ({ target: str(tabs[i]?.target), label: str(tabs[i]?.label), icon: str(tabs[i]?.icon), badge: str(tabs[i]?.badge) })),
    drawer: on(rec(mob.drawer).enabled, true),
    showLogo: on(rec(mob.topbar).show_logo, true),
    mSwitcher: on(rec(mob.topbar).site_switcher, true),
    topStyle: str(rec(mob.topbar).style) || 'large',
    dHome: str(desk.home),
    dSwitcher: on(rec(desk.topbar).site_switcher, true),
    commands: Array.from({ length: 4 }, (_, i) => str(list(desk.commands)[i])),
    screens: Object.fromEntries(a.screens.map((s) => [s.key, s.on])),
  };
}

export function AppearanceTab() {
  const { t, told, fail } = useScreen();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAppAdminAppearance, {});
  const [draft, setDraft] = useState<Draft | null>(() => (q.data ? draftOf(q.data.flxAppAdminAppearance) : null));
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (q.data && !dirty) setDraft(draftOf(q.data.flxAppAdminAppearance));
  }, [q.data, dirty]);

  const save = useFlxMutation(FlxAppAdminAppearanceSave, {
    onSuccess: (r) => {
      const p = r.flxAppAdminAppearanceSave;
      const err = payloadError(p?.errors);
      if (!p?.appearance || err) return fail(err ? new Error(err) : null);
      qc.setQueryData(flxQueryKey(scope, FlxAppAdminAppearance, {}), { flxAppAdminAppearance: p.appearance });
      setDraft(draftOf(p.appearance));
      setDirty(false);
      told(t('Saved.'));
    },
    onError: fail,
  });

  if (q.isLoading || (!draft && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !draft) return <LoadError error={q.error} />;
  const a = q.data.flxAppAdminAppearance;
  const theme = rec(a.theme);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => d && { ...d, [k]: v });
    setDirty(true);
  };
  const modes: Record<string, string> = { system: t('Follow device'), light: t('On'), dark: t('Dark') };
  const label = (key: string) => a.targetLabels.find((x) => x.key === key)?.label ?? key;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const themeIn: Rec = { mode: draft.mode, radius: draft.radius, density: draft.density, font: { body: draft.fontBody, heading: draft.fontHeading }, light: draft.colors.light, dark: draft.colors.dark };
    save.mutate({
      input: {
        theme: themeIn,
        mobile: {
          nav: draft.nav,
          home: draft.mHome,
          tabs: draft.tabs.map((x) => ({ target: x.target, label: x.label, icon: x.icon, badge: x.badge })),
          drawer: { enabled: draft.drawer },
          topbar: { show_logo: draft.showLogo, site_switcher: draft.mSwitcher, style: draft.topStyle },
        },
        desktop: { home: draft.dHome, topbar: { site_switcher: draft.dSwitcher }, commands: draft.commands },
        screensOn: Object.entries(draft.screens).filter(([, on]) => on).map(([k]) => k),
      },
    });
  };

  const fromTheme = (k: 'body' | 'heading') => t('From theme (%s)', str(rec(theme.font)[k]));
  const targets = (value: string, empty: string) => {
    const items = a.targets.flatMap((g) => g.items.map((i) => ({ value: i.key, label: i.label, group: g.label })));
    return [{ value: '', label: empty }, ...items, ...(value && !items.some((i) => i.value === value) ? [{ value, label: label(value) }] : [])];
  };
  const patchTab = (i: number, p: Partial<Tab>) => set('tabs', draft.tabs.map((x, j) => (j === i ? { ...x, ...p } : x)));

  return (
    <div className="flxas-appearance">
      <form className="flxpp-stack" onSubmit={submit}>
        <Lead>
          {t("Appearance of the desktop and mobile app. Empty colours come from the theme (theme.json) and the Flux Admin colour. Menus are filtered by the user's role: an item they cannot see in the admin does not show in the app either.")}
        </Lead>
        <Section title={t('Theme')}>
          <div className="flxas-fields">
            <Field label={t('Mode')}>
              <SelectField value={draft.mode} onValueChange={(v) => set('mode', v)}>
                {Object.entries(modes).map(([k, l]) => (
                  <SelectOption key={k} value={k}>
                    {l}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
            <Field label={t('Corners')}>
              <SelectField value={draft.radius} onValueChange={(v) => set('radius', v)}>
                <SelectOption value="">{t('From theme')}</SelectOption>
                <SelectOption value="none">{t('Sharp')}</SelectOption>
                <SelectOption value="small">{t('Slight')}</SelectOption>
                <SelectOption value="medium">{t('Medium')}</SelectOption>
                <SelectOption value="large">{t('Round')}</SelectOption>
              </SelectField>
            </Field>
            <Field label={t('Density')}>
              <SelectField value={draft.density} onValueChange={(v) => set('density', v)}>
                <SelectOption value="">{t('From theme')}</SelectOption>
                <SelectOption value="comfortable">{t('Comfortable')}</SelectOption>
                <SelectOption value="compact">{t('Compact')}</SelectOption>
              </SelectField>
            </Field>
            {(['body', 'heading'] as const).map((k) => (
              <Field key={k} label={k === 'body' ? t('Font') : t('Heading font')}>
                <SelectField value={k === 'body' ? draft.fontBody : draft.fontHeading} onValueChange={(v) => set(k === 'body' ? 'fontBody' : 'fontHeading', v)}>
                  <SelectOption value="">{fromTheme(k)}</SelectOption>
                  {a.fonts.map((f) => (
                    <SelectOption key={f} value={f}>
                      {f}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
            ))}
          </div>
          <div className="flxas-colors">
            {(['light', 'dark'] as const).map((m) => {
              const mode = m === 'light' ? t('On') : t('Dark');
              return (
                <div key={m} role="group" aria-label={mode}>
                  <h3 className="flxpp-sub">{mode}</h3>
                  {a.colorKeys.map((c) => (
                    <Field key={c.key} label={c.label}>
                      <ColorField
                        aria-label={mode + ' ' + c.label}
                        pattern="#[0-9A-Fa-f]{6}"
                        fallback={str(rec(theme[m])[c.key])}
                        value={draft.colors[m][c.key] ?? ''}
                        onValueChange={(v) => {
                          setDraft((d) => d && { ...d, colors: { ...d.colors, [m]: { ...d.colors[m], [c.key]: v } } });
                          setDirty(true);
                        }}
                      />
                    </Field>
                  ))}
                </div>
              );
            })}
          </div>
        </Section>

        <Section title={t('Mobile')}>
          <div className="flxas-fields">
            <Field label={t('Navigation')}>
              <SelectField value={draft.nav} onValueChange={(v) => set('nav', v)}>
                <SelectOption value="tabs+drawer">{t('Tab bar + drawer')}</SelectOption>
                <SelectOption value="tabs">{t('Tab bar only')}</SelectOption>
                <SelectOption value="drawer">{t('Drawer only')}</SelectOption>
              </SelectField>
            </Field>
            <Field id="flxas-mhome" label={t('Home screen')}>
              <SearchSelect value={draft.mHome} onChange={(v) => set('mHome', v)} options={targets(draft.mHome, t('Home'))} />
            </Field>
            <Field label={t('Top bar')}>
              <SelectField value={draft.topStyle} onValueChange={(v) => set('topStyle', v)}>
                <SelectOption value="large">{t('Large title')}</SelectOption>
                <SelectOption value="compact">{t('Compact')}</SelectOption>
              </SelectField>
            </Field>
          </div>
          <div className="flxas-checks">
            <Check checked={draft.drawer} onChange={(v) => set('drawer', v)}>
              {t('Drawer (role menu groups)')}
            </Check>
            <Check checked={draft.showLogo} onChange={(v) => set('showLogo', v)}>
              {t('Logo in the top bar')}
            </Check>
            <Check checked={draft.mSwitcher} onChange={(v) => set('mSwitcher', v)}>
              {t('Site switcher')}
            </Check>
          </div>
          <Field label={t('Tab bar (up to 5)')} group help={t('If empty, the Flux Admin mobile bottom bar setting is used. Tabs the user cannot open are hidden; "Menu" always stays reachable.')}>
            <ol className="flxas-tabs">
              {draft.tabs.map((tab, i) => {
                const n = String(i + 1) + '. ';
                return (
                  <li key={i}>
                    <span className="flxpp-note">{i + 1}</span>
                    <SearchSelect aria-label={n + t('Menu')} value={tab.target} onChange={(v) => patchTab(i, { target: v })} options={targets(tab.target, '—')} />
                    <Input placeholder={t('Label')} aria-label={n + t('Label')} value={tab.label} onChange={(e) => patchTab(i, { label: e.currentTarget.value })} />
                    <Input placeholder={t('Icon (home, chat…)')} aria-label={n + t('Icon (home, chat…)')} value={tab.icon} onChange={(e) => patchTab(i, { icon: e.currentTarget.value })} />
                    <Input placeholder={t('Badge')} aria-label={n + t('Badge')} value={tab.badge} onChange={(e) => patchTab(i, { badge: e.currentTarget.value })} />
                  </li>
                );
              })}
            </ol>
          </Field>
        </Section>

        <Section title={t('Desktop')}>
          <div className="flxas-fields">
            <Field id="flxas-dhome" label={t('Home screen')}>
              <SearchSelect value={draft.dHome} onChange={(v) => set('dHome', v)} options={targets(draft.dHome, t('Home'))} />
            </Field>
          </div>
          <Check checked={draft.dSwitcher} onChange={(v) => set('dSwitcher', v)}>
            {t('Site switcher')}
          </Check>
          <p className="flxpp-note">{t("The sidebar follows the role's Flux Admin menu layout (pins and groups). Shortcuts always shown in the command palette (⌘K):")}</p>
          <div className="flxas-fields">
            {draft.commands.map((c, i) => (
              <SearchSelect key={i} aria-label={'⌘K ' + String(i + 1)} value={c} onChange={(v) => set('commands', draft.commands.map((x, j) => (j === i ? v : x)))} options={targets(c, '—')} />
            ))}
          </div>
        </Section>

        <Section title={t('Screens')}>
          <p className="flxpp-note">{t('A disabled screen does not open natively in the app; that page opens in the web view.')}</p>
          <div className="flxas-screens">
            {a.screens.map((s) => (
              <Check key={s.key} checked={draft.screens[s.key] ?? false} onChange={(v) => set('screens', { ...draft.screens, [s.key]: v })}>
                {s.label}
              </Check>
            ))}
          </div>
        </Section>
        <FormSave busy={save.isPending} dirty={dirty} />
      </form>

      <Section title={t('Preview')} className="flxas-preview">
        <Preview a={a} label={label} />
      </Section>
    </div>
  );
}

/** Two phones (light, dark) and a desktop window from the resolved configs of the signed-in administrator. */
function Preview({ a, label }: { a: Ap; label: (key: string) => string }) {
  const { t } = useScreen();
  const m = rec(a.previewMobile);
  const d = rec(a.previewDesktop);
  const mt = rec(m.theme);
  const style = (mode: 'light' | 'dark') => {
    const c = rec(mt[mode]);
    return { '--p': str(c.primary), '--op': str(c.onPrimary), '--bg': str(c.bg), '--sf': str(c.surface), '--tx': str(c.text), '--ac': str(c.accent) } as CSSProperties;
  };
  const brand = rec(m.brand);
  const logo = str(brand.icon) || str(brand.logo);
  const shell = rec(m.shell);
  const tabs = list(shell.tabs).map(rec);
  const sidebar = rec(rec(d.shell).sidebar);
  return (
    <>
      <div className="flxas-devices">
        {(['light', 'dark'] as const).map((mode) => (
          <div key={mode} className="flxas-phone" style={style(mode)}>
            <div className="flxas-phone-top">
              {logo && !!rec(shell.topbar).show_logo && <img src={logo} alt="" width={20} height={20} />}
              <strong>{str(brand.name)}</strong>
            </div>
            <div className="flxas-phone-body">
              <div className="flxas-ph-card" />
              <div className="flxas-ph-card is-half" />
              <div className="flxas-ph-card is-half" />
              <div className="flxas-ph-row" />
              <div className="flxas-ph-row" />
            </div>
            <div className="flxas-phone-tabs">
              {tabs.map((tab, i) => (
                <span key={i} className={i === 0 ? 'is-on' : ''}>
                  <i />
                  {str(tab.label) || label(str(tab.target))}
                </span>
              ))}
            </div>
          </div>
        ))}
        <div className="flxas-desk" style={style('light')}>
          <div className="flxas-desk-side">
            <strong>{str(rec(d.brand).name)}</strong>
            {list(sidebar.pins).slice(0, 3).map((p, i) => (
              <span key={'p' + i} className="is-pin">
                {label(str(p))}
              </span>
            ))}
            {list(sidebar.groups).slice(0, 3).map(rec).map((g, gi) => (
              <div key={gi} className="flxas-desk-group">
                {str(g.label) && <em>{str(g.label)}</em>}
                {list(g.items).slice(0, 4).map((it, i) => (
                  <span key={i}>{label(str(it))}</span>
                ))}
              </div>
            ))}
          </div>
          <div className="flxas-desk-main">
            <div className="flxas-desk-top">⌘K</div>
            <div className="flxas-ph-card" />
            <div className="flxas-ph-row" />
            <div className="flxas-ph-row" />
            <div className="flxas-ph-row" />
          </div>
        </div>
      </div>
      <p className="flxpp-note">{t('Preview uses your role; other roles see their own menus.')}</p>
    </>
  );
}
