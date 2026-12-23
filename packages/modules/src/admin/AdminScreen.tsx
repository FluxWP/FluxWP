// Settings › Admin theme. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write
// goes through the Flux Admin GraphQL operations (plugins/flx-admin/graphql/operations).
// It is the only admin page (no classic page): General, Appearance, Menu and bottom bar, Permissions,
// Dashboard, App (PWA) and the System check link.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Gauge, ListTree, Palette, Settings2, ShieldCheck, Smartphone } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAdminSettingsScreen, FlxAdminSettingsUpdate } from '@fluxwp/graphql/operations';
import type {
  FlxAdminDashStat,
  FlxAdminDensity,
  FlxAdminFont,
  FlxAdminLogoStyle,
  FlxAdminMode,
  FlxAdminPageWidth,
  FlxAdminRadius,
  FlxAdminSettingsScreenQuery,
  FlxAdminSettingsUpdateInput,
} from '@fluxwp/graphql/types';
import { Check, Loading, Screen } from '@fluxwp/ui';
import { Button, ColorField, Field, Input, SaveBar, Segmented, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Callout, NoticeBar, Section, useLeaveGuard, type PanelNotice } from '../panelParts';
import { translator, type Translate } from './i18n';
import { MenuEditor, type PanelProps } from './MenuEditor';
import './admin.css';

type Settings = FlxAdminSettingsScreenQuery['flxAdminSettings'];
type Config = FlxAdminSettingsScreenQuery['flxAdminSettingsConfig'];
type Notice = PanelNotice;
type Tab = 'general' | 'look' | 'menu' | 'dashboard' | 'pwa' | 'system';
type Mode = 'light' | 'dark';
type ColorKey = 'bg' | 'side' | 'surface' | 'text';

const TABS: Tab[] = ['general', 'look', 'menu', 'dashboard', 'pwa', 'system'];
const ICONS = { general: Settings2, look: Palette, menu: ListTree, dashboard: Gauge, pwa: Smartphone, system: ShieldCheck };
/** The code of a colour the settings accept. */
const HEX = '#[0-9A-Fa-f]{6}';
/** The role × permission table moved to Users › Roles (1.20.0). */
const rolesUrl = (adminUrl?: string) => (adminUrl ?? '/wp-admin/') + 'users.php?page=flx-roles';
const SAVED_FLAG = 'flxad-saved';

/** Draft of the settings the four form tabs edit; the logo is a picked file or "removed". */
interface Draft {
  s: Settings;
  logoFile: File | null;
  logoPreview: string | null;
  logoRemoved: boolean;
}

const draftOf = (s: Settings): Draft => ({ s: structuredClone(s), logoFile: null, logoPreview: null, logoRemoved: false });

export function AdminScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Admin />
    </FlxGraphQLProvider>
  );
}

function Admin() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  const q = useFlxQuery(FlxAdminSettingsScreen, {});
  const [tab, setTabState] = useState<Tab>(() => {
    const v = new URLSearchParams(location.search).get('tab') ?? host.startPage;
    return TABS.includes(v as Tab) ? (v as Tab) : 'general';
  });
  const [seen, setSeen] = useState<ReadonlySet<Tab>>(() => new Set([tab]));
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const anyDirty = Object.values(dirty).some(Boolean);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SAVED_FLAG)) {
        sessionStorage.removeItem(SAVED_FLAG);
        setNotice({ kind: 'success', text: t('Saved.') });
      }
    } catch {
      /* private mode: no notice */
    }
  }, [t]);
  // Saving in wp-admin reloads the page by itself: everything typed is stored by then.
  const leaving = useRef(false);
  useLeaveGuard(anyDirty, leaving);

  const setTab = (next: Tab) => {
    setTabState(next);
    setSeen((s) => new Set(s).add(next));
    setNotice(null);
    try {
      const u = new URL(location.href);
      u.searchParams.set('tab', next);
      history.replaceState(null, '', u);
    } catch {
      /* the address stays */
    }
  };
  const markDirty = useCallback((key: string) => (v: boolean) => setDirty((d) => (d[key] === v ? d : { ...d, [key]: v })), []);
  const dirtyForm = useMemo(() => markDirty('form'), [markDirty]);
  const dirtyMenu = useMemo(() => markDirty('menu'), [markDirty]);

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) {
    return (
      <div className="flxad-app flxpp-app flx-reui">
        <Callout kind="error">{q.error?.message || t('The action could not be completed.')}</Callout>
      </div>
    );
  }
  const { flxAdminSettings: settings, flxAdminSettingsConfig: config } = q.data;
  const labels: Record<Tab, string> = {
    general: t('General'),
    look: t('Appearance'),
    menu: t('Menu and bottom bar'),
    dashboard: t('Dashboard'),
    pwa: t('App (PWA)'),
    system: t('System check'),
  };
  // The system check lives in Flux Speed (Performance › System check); without it there is no tab.
  const tabs = TABS.filter((k) => k !== 'system' || config.systemUrl);
  const panel: Omit<PanelProps, 'onDirty' | 'onOpenCaps'> = { t, active: true, onNotice: setNotice };

  return (
    <Screen<Tab>
      className="flxad-app flxpp-app flx-reui"
      icon={host.appIcon}
      title={t('Admin theme')}
      notice={<NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />}
      sections={{
        label: t('Admin theme'),
        items: tabs.map((id) => {
          const Icon = ICONS[id];
          return { id, label: labels[id], icon: <Icon aria-hidden="true" /> };
        }),
        current: tab,
        onChange: setTab,
      }}
    >
      <SettingsForm settings={settings} config={config} tab={tab} t={t} leaving={leaving} onDirty={dirtyForm} onNotice={setNotice} />
      {seen.has('menu') && (
        <div hidden={tab !== 'menu'}>
          <div className="flxpp-stack">
            <p className="flxad-lead">{t('Each role sees its own side menu and mobile bottom bar. Drag to reorder, rename, hide, group. Hiding does not change permissions; it only removes the item from the menu.')}</p>
            <MenuEditor {...panel} active={tab === 'menu'} onDirty={dirtyMenu} onOpenCaps={() => location.assign(rolesUrl(host.adminUrl))} />
            <p className="flxpp-note">{t('"Block access" really closes that menu for this role: it isn\'t shown, and opening it by URL shows a "no permission" page. Detailed permissions are on Users › Roles.')}</p>
          </div>
        </div>
      )}
      {tab === 'system' && (
        <Section title={t('System check')}>
          <div className="flxpp-row">
            <Button asChild variant="outline">
              <a href={config.systemUrl || '#'}>{t('Open the system check')}</a>
            </Button>
          </div>
        </Section>
      )}
    </Screen>
  );
}

const clean = (v: string) => v.trim();

function SettingsForm({ settings, config, tab, t, leaving, onDirty, onNotice }: { settings: Settings; config: Config; tab: Tab; t: Translate; leaving: RefObject<boolean>; onDirty: (v: boolean) => void; onNotice: (n: Notice) => void }) {
  const host = useHost();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const [d, setD] = useState(() => draftOf(settings));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const s = d.s;

  useEffect(() => {
    if (!dirty) setD(draftOf(settings));
  }, [settings, dirty]);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  useEffect(() => () => void (d.logoPreview && URL.revokeObjectURL(d.logoPreview)), [d.logoPreview]);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    setD((o) => ({ ...o, s: { ...o.s, [k]: v } }));
    setDirty(true);
  };
  const setTheme = (part: Partial<Settings['theme']>) => {
    setD((o) => ({ ...o, s: { ...o.s, theme: { ...o.s.theme, ...part } } }));
    setDirty(true);
  };
  const setColor = (m: Mode, k: ColorKey, v: string) => {
    setD((o) => ({ ...o, s: { ...o.s, theme: { ...o.s.theme, [m]: { ...o.s.theme[m], [k]: v } } } }));
    setDirty(true);
  };
  const pickLogo = (f: File | null) => {
    if (!f) return;
    setD((o) => ({ ...o, logoFile: f, logoPreview: URL.createObjectURL(f), logoRemoved: false }));
    setDirty(true);
  };

  const update = useFlxMutation(FlxAdminSettingsUpdate);
  const submit = async () => {
    setBusy(true);
    try {
      const input: FlxAdminSettingsUpdateInput = {
        enabled: s.enabled,
        brand: clean(s.brand),
        subtitle: clean(s.subtitle),
        accent: s.accent,
        mode: s.mode,
        darkExclude: s.darkExclude,
        lineIcons: s.lineIcons,
        logoStyle: s.logoStyle,
        bottomBar: s.bottomBar,
        appRail: s.appRail,
        appSwitcher: s.appSwitcher,
        fastNav: s.fastNav,
        palette: s.palette,
        login: s.login,
        heartbeat: s.heartbeat,
        dashHeader: s.dashHeader,
        dashStats: s.dashStats,
        quickLinks: s.quickLinks,
        pwa: s.pwa,
        pwaName: clean(s.pwaName),
        pwaShort: clean(s.pwaShort),
        theme: {
          radius: s.theme.radius,
          font: s.theme.font,
          fontCustom: clean(s.theme.fontCustom),
          fontSize: s.theme.fontSize,
          density: s.theme.density,
          pageWidth: s.theme.pageWidth,
          light: s.theme.light,
          dark: s.theme.dark,
        },
      };
      if (d.logoFile) {
        const form = new FormData();
        form.append('file', d.logoFile);
        const up = await host.client<{ uploadId?: string }>('flx/v1/upload?context=flx-admin/logo', { method: 'POST', formData: form });
        if (!up?.uploadId) throw new Error(t('The action could not be completed.'));
        input.logoUploadId = up.uploadId;
      } else if (d.logoRemoved) {
        input.logoId = 0;
      }
      const r = (await update.mutateAsync({ input })).flxAdminSettingsUpdate;
      if (!r || r.errors.length || !r.settings || !r.config) {
        onNotice({ kind: 'error', text: r?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
        return;
      }
      qc.setQueryData<FlxAdminSettingsScreenQuery>(flxQueryKey(scope, FlxAdminSettingsScreen, {}), { flxAdminSettings: r.settings, flxAdminSettingsConfig: r.config });
      setDirty(false);
      onDirty(false);
      if (host.mode === 'wp') {
        // The side menu, colors and fonts are drawn by the page itself: reload so the new look shows.
        try {
          sessionStorage.setItem(SAVED_FLAG, '1');
        } catch {
          /* no flag, no notice */
        }
        leaving.current = true;
        location.reload();
        return;
      }
      onNotice({ kind: 'success', text: t('Saved.') });
    } catch (e) {
      onNotice({ kind: 'error', text: e instanceof Error && e.message ? e.message : t('The action could not be completed.') });
    } finally {
      setBusy(false);
    }
  };

  if (tab === 'menu' || tab === 'system') return null;
  const c = s.theme;
  const cd = config.colorDefaults;
  const logoSrc = d.logoRemoved ? '' : d.logoPreview || s.logoUrl;

  return (
    <form
      className="flxpp-stack"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {tab === 'general' && (
        <>
          <Section title={t('Brand')}>
            <Field layout="row" label={t('Admin theme')} group>
              <Check switch checked={s.enabled} onChange={(v) => set('enabled', v)}>
                {t('On (turning it off restores the standard WordPress dashboard)')}
              </Check>
            </Field>
            <Field layout="row" id="flxad-brand" label={t('Name')}>
              <Input value={s.brand} placeholder={config.siteName} onChange={(e) => set('brand', e.currentTarget.value)} />
            </Field>
            <Field layout="row" id="flxad-subtitle" label={t('Subtitle')}>
              <Input value={s.subtitle} placeholder={t('Admin')} onChange={(e) => set('subtitle', e.currentTarget.value)} />
            </Field>
            <Field layout="row" label={t('Logo')} group help={t('If empty, the site icon is used; if there is none, the Flux Admin icon.')}>
              <div className="flxpp-row flxad-logo">
                {logoSrc ? <img src={logoSrc} alt="" width={48} height={48} /> : <span className="flxad-nologo" />}
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => pickLogo(e.currentTarget.files?.[0] ?? null)} />
                <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
                  {t('Choose logo')}
                </Button>
                {(s.logo || d.logoFile) && !d.logoRemoved && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setD((o) => ({ ...o, logoFile: null, logoPreview: null, logoRemoved: true }));
                      setDirty(true);
                    }}
                  >
                    {t('Remove')}
                  </Button>
                )}
              </div>
            </Field>
          </Section>
          <Section title={t('Options')}>
            <Field layout="row" label={t('Features')} group>
              {(
                [
                  ['bottomBar', t('Bottom bar on mobile')],
                  ['appRail', t('Open WhatsApp and Tasks right next to the side menu (menu shrinks to icons)')],
                  ['appSwitcher', t('Show the app switcher on WhatsApp and Tasks screens on phones')],
                  ['fastNav', t('Fast navigation: the clicked menu page is prepared in advance, transitions are smooth')],
                  ['palette', t('Command palette (Ctrl+K / ⌘K)')],
                  ['login', t('Style the login screen too')],
                ] as const
              ).map(([k, l]) => (
                <Check key={k} checked={s[k]} onChange={(v) => set(k, v)}>
                  {l}
                </Check>
              ))}
            </Field>
            <Field layout="row" id="flxad-hb" label={t('Live counter interval')} help={t('Badges (WhatsApp, tasks, pending donations, updates) ride on the WordPress Heartbeat request; no extra requests. 60 s is recommended for Hostinger.')}>
              <SelectField className="flxpp-short" value={s.heartbeat} onValueChange={(v) => set('heartbeat', Number(v))}>
                {[30, 60, 120].map((n) => (
                  <SelectOption key={n} value={n}>
                    {t('%d s', n)}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
          </Section>
        </>
      )}

      {tab === 'look' && (
        <Section title={t('Theme')}>
          <Field layout="row" label={t('Default theme')} group help={t('Everyone can change their own preference with the moon/sun button at the bottom left.')}>
            {(
              [
                ['AUTO', t('Automatic (device setting)')],
                ['LIGHT', t('Light')],
                ['DARK', t('Dark')],
              ] as [FlxAdminMode, string][]
            ).map(([k, l]) => (
              <Check key={k} radio name="flxad-mode" checked={s.mode === k} onChange={() => set('mode', k)}>
                {l}
              </Check>
            ))}
          </Field>
          <Field layout="row" id="flxad-accent" label={t('Accent color')}>
            <ColorField pattern={HEX} value={s.accent} fallback={config.defaultAccent} onValueChange={(v) => set('accent', v)} />
          </Field>
          <Field layout="row" label={t('Colors')} group>
            <div className="flxad-colors">
              {(['light', 'dark'] as Mode[]).map((m) => {
                const mode = m === 'light' ? t('Light') : t('Dark');
                return (
                  <div key={m} role="group" aria-label={mode}>
                    <strong>{mode}</strong>
                    {(
                      [
                        ['bg', t('Background')],
                        ['side', t('Side menu')],
                        ['surface', t('Cards')],
                        ['text', t('Text')],
                      ] as [ColorKey, string][]
                    ).map(([k, l]) => (
                      <Field key={k} label={l}>
                        <ColorField pattern={HEX} aria-label={l + ' · ' + mode} value={c[m][k]} fallback={cd[m][k]} onValueChange={(v) => setColor(m, k, v)} />
                      </Field>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="flxpp-row">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const blank = { bg: '', side: '', surface: '', text: '' };
                  setTheme({ light: blank, dark: blank });
                }}
              >
                {t('Reset colors to default')}
              </Button>
            </div>
          </Field>
          <Field layout="row" label={t('Font')} group help={t('Custom: the name of a font installed on the computer or loaded on the site.')}>
            <span className="flxad-font">
              <SelectField aria-label={t('Font')} value={c.font} onValueChange={(v) => setTheme({ font: v as FlxAdminFont })}>
                <SelectOption value="FIGTREE">Figtree</SelectOption>
                <SelectOption value="SYSTEM">{t('System font')}</SelectOption>
                <SelectOption value="CUSTOM">{t('Custom…')}</SelectOption>
              </SelectField>
              <Input aria-label={t('Custom…')} value={c.fontCustom} placeholder={'Inter, "Open Sans"'} onChange={(e) => setTheme({ fontCustom: e.currentTarget.value })} />
            </span>
          </Field>
          <Field layout="row" label={t('Font size')} group>
            <Segmented
              aria-label={t('Font size')}
              value={String(c.fontSize)}
              onValueChange={(v) => setTheme({ fontSize: Number(v) })}
              options={(
                [
                  [13, t('Normal')],
                  [14, t('Large')],
                  [15, t('Larger')],
                ] as [number, string][]
              ).map(([n, l]) => ({ value: String(n), label: l, title: l + ' (' + n + 'px)' }))}
            />
          </Field>
          <Field layout="row" label={t('Corners')} group>
            {(
              [
                ['NONE', 'none', t('Sharp')],
                ['SMALL', 'small', t('Slightly rounded')],
                ['MEDIUM', 'medium', t('Rounded')],
                ['LARGE', 'large', t('Very rounded')],
              ] as [FlxAdminRadius, string, string][]
            ).map(([k, css, l]) => (
              <Check key={k} radio name="flxad-radius" checked={c.radius === k} onChange={() => setTheme({ radius: k })}>
                <span className="flxpp-row">
                  <i className={'flxad-rp is-' + css} />
                  {l}
                </span>
              </Check>
            ))}
          </Field>
          <Field layout="row" label={t('Density')} group>
            {(
              [
                ['COMFORTABLE', t('Comfortable')],
                ['COMPACT', t('Compact (more rows in the menu)')],
              ] as [FlxAdminDensity, string][]
            ).map(([k, l]) => (
              <Check key={k} radio name="flxad-density" checked={c.density === k} onChange={() => setTheme({ density: k })}>
                {l}
              </Check>
            ))}
          </Field>
          <Field layout="row" label={t('Screen width')} group help={t('Largest width of the main panel of all FluxWP screens. The panel stays centered; on smaller windows the side space shrinks first, then the panel.')}>
            {(
              [
                ['NARROW', t('Narrow (1440 px)')],
                ['NORMAL', t('Normal (1680 px)')],
                ['WIDE', t('Wide (1920 px)')],
                ['FULL', t('Full width')],
              ] as [FlxAdminPageWidth, string][]
            ).map(([k, l]) => (
              <Check key={k} radio name="flxad-pagewidth" checked={c.pageWidth === k} onChange={() => setTheme({ pageWidth: k })}>
                {l}
              </Check>
            ))}
          </Field>
          <Field layout="row" label={t('Icons')} group>
            <Check checked={s.lineIcons} onChange={(v) => set('lineIcons', v)}>
              {t('Line icons in WordPress menus (FluxWP logos stay in color)')}
            </Check>
          </Field>
          <Field layout="row" label={t('Package logos')} group help={t('Used in the side menu, the FluxWP Panel package list and FluxWP App. Colours show the package group: platform, maintenance, communication, content, commerce.')}>
            {(
              [
                ['GRADIENT', t('Gradient (default)')],
                ['PASTEL', t('Pastel')],
              ] as [FlxAdminLogoStyle, string][]
            ).map(([k, l]) => (
              <Check key={k} radio name="flxad-logostyle" checked={s.logoStyle === k} onChange={() => set('logoStyle', k)}>
                {l}
              </Check>
            ))}
          </Field>
          <Field layout="row" id="flxad-dark-ex" label={t('Screens without dark theme')} help={t('One screen ID or body class per line (may end with *). Complex screens without their own dark theme stay light here.')}>
            <Textarea rows={3} className="flxpp-mono" value={s.darkExclude} onChange={(e) => set('darkExclude', e.currentTarget.value)} />
          </Field>
        </Section>
      )}

      {tab === 'dashboard' && (
        <Section title={t('Welcome and summary')}>
          <Field layout="row" label={t('Top section')} group>
            <Check checked={s.dashHeader} onChange={(v) => set('dashHeader', v)}>
              {t('Greeting, date and summary tiles')}
            </Check>
          </Field>
          <Field layout="row" label={t('Summary tiles')} group help={t('People only see tiles they have permission for. Plugins can add tiles with the `flxa_dashboard_stats` filter.')}>
            {config.dashStatChoices.map((ch) => (
              <Check key={ch.key} checked={s.dashStats.includes(ch.key)} onChange={(v) => set('dashStats', v ? [...s.dashStats, ch.key] : s.dashStats.filter((x: FlxAdminDashStat) => x !== ch.key))}>
                {ch.label}
              </Check>
            ))}
          </Field>
          <Field layout="row" id="flxad-ql" label={t('Extra quick actions')} help={t('One "Label|Address" per line. The address can be relative to wp-admin or a full https:// URL.')}>
            <Textarea rows={4} className="flxpp-mono" value={s.quickLinks} placeholder={t("Events|edit.php?post_type=etkinlik\nLive site|https://")} onChange={(e) => set('quickLinks', e.currentTarget.value)} />
          </Field>
          <p className="flxpp-note">{t('Module order and visibility are personal: open "Edit modules" on the dashboard and drag the boxes.')}</p>
        </Section>
      )}

      {tab === 'pwa' && (
        <Section title={t('Install as an app')}>
          {!config.pwaPossible && <Callout>{t('The site is not HTTPS; browsers will not allow installing.')}</Callout>}
          <Field layout="row" label={t('PWA')} group help={t('Opens full screen, shows the unread count on the app icon, and shows an offline screen when the connection drops. Admin pages are never cached.')}>
            <Check checked={s.pwa} onChange={(v) => set('pwa', v)}>
              {t('Allow installing the dashboard as an app on phones and computers')}
            </Check>
          </Field>
          <Field layout="row" id="flxad-pn" label={t('App name')}>
            <Input value={s.pwaName} placeholder={config.pwaDefaultName} onChange={(e) => set('pwaName', e.currentTarget.value)} />
          </Field>
          <Field layout="row" id="flxad-ps" label={t('Short name (under the icon)')}>
            <Input maxLength={20} value={s.pwaShort} placeholder={config.pwaDefaultShort} onChange={(e) => set('pwaShort', e.currentTarget.value)} />
          </Field>
          <Field layout="row" label={t('Icon')} group help={t('The site icon (Appearance › Customize › Site Identity) is used if set.')}>
            {config.pwaIconUrl && <img className="flxad-pwa-icon" src={config.pwaIconUrl} alt="" width={64} height={64} />}
          </Field>
          <h3 className="flxpp-sub">{t('How to install?')}</h3>
          <ul className="flxad-howto">
            <li>
              <strong>Android / Chrome:</strong> {t('The "Install" button on the dashboard, or menu › Install the app.')}
            </li>
            <li>
              <strong>iPhone / Safari:</strong> {t('Share › Add to Home Screen.')}
            </li>
            <li>
              <strong>{t('Computer')}:</strong> {t('The install icon in the address bar.')}
            </li>
          </ul>
        </Section>
      )}

      <SaveBar label={t('Save')} busy={busy} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
    </form>
  );
}
