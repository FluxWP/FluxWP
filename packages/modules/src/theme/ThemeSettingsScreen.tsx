// FluxWP theme › Theme Settings. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and
// write goes through the theme's GraphQL operations (themes/fluxwp/graphql/operations).
// Site visibility (coming soon, synced with WooCommerce),
// appearance, cookie banner, Google Analytics and consent scripts, bank account, payment logos and the
// "migrate from the previous theme" action. With FluxWP Panel (1.10.0+) its presets are further tabs of the same
// screen (themes.php?page=flx-ayarlar&bolum=onayarlar): what is typed here stays when the tab changes.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxThemeMigrate, FlxThemeMigrationSources, FlxThemePayLogosSave, FlxThemeSettings, FlxThemeSettingsSave } from '@fluxwp/graphql/operations';
import type { FlxThemeSettingsQuery, FlxThemeSettingsSaveInput } from '@fluxwp/graphql/types';
import { Loading, Screen, useWpGlobal } from '@fluxwp/ui';
import { X } from 'lucide-react';
import { Alert, AlertAction, AlertDescription, Button, SaveBar } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { guardNavigation } from '../leaveGuard';
import { PresetsBody, usePresetsLead, usePresetSections } from '../setup/presets/PresetsScreen';
import { parsePresetsHash, tabHash, useScreenAddress, type PresetsTab } from '../setup/presets/route';
import { AnalyticsCard, AppearanceCard, BankCard, CookieCard, LoadError, MigrateCard, PayLogosCard, SignInCard, VisibilityCard } from './cards';
import { translator } from './i18n';
import { draftOf, EDITABLE, type Draft, type EditKey, type Logo, type LogoDraft, type Settings } from './model';
import './theme.css';

type Notice = { kind: 'success' | 'error'; text: string };

/** Server field names of mutation errors → the draft key they belong to. */
const ERROR_KEYS: Record<string, EditKey> = {
  visibility: 'visibility',
  bank_iban: 'bankIban',
  ga4_id: 'ga4Id',
  table_head: 'tableHead',
  contact_email: 'contactEmail',
  consent_scripts: 'consentScripts',
};

interface WpMedia {
  (opts: unknown): { on: (e: string, cb: () => void) => unknown; off: (e: string) => unknown; open: () => void; state: () => { get: (k: string) => { each: (cb: (a: { toJSON: () => Record<string, unknown> }) => void) => void } } };
}
declare global {
  interface Window {
    wp?: { media?: WpMedia };
  }
}

const PAGE = 'flx-ayarlar';
/** ?bolum=… of the presets tabs. */
const PRESETS = 'onayarlar';
const OWN = ['page', 'bolum'];

/** The address of the settings themselves: the one of the presets without its tab. */
function generalUrl(presets: string): string {
  if (!presets) return '';
  const url = new URL(presets, window.location.href);
  url.searchParams.delete('bolum');
  return url.href;
}

export function ThemeSettingsScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <ThemeSettings />
    </FlxGraphQLProvider>
  );
}

function ThemeSettings() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  const presetTabs = usePresetSections();
  const presetsHint = usePresetsLead();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxThemeSettings, {});
  const sources = useFlxQuery(FlxThemeMigrationSources, {}, { retry: false });
  const [draft, setDraft] = useState<Draft | null>(() => (q.data ? draftOf(q.data.flxThemeSettings) : null));
  const [logos, setLogos] = useState<LogoDraft | null>(() => (q.data ? { automatic: q.data.flxThemePayLogos.automatic, list: q.data.flxThemePayLogos.current } : null));
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<EditKey, string>>>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [authPreview, setAuthPreview] = useState<string | null>(null);
  const media = useWpGlobal<WpMedia>('wp.media');
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const presetsUrl = q.data?.flxThemeSettings.presetsUrl ?? '';
  const [address, go] = useScreenAddress(root, { own: OWN, start: host.startPage, url: (start) => (start === PRESETS ? presetsUrl : generalUrl(presetsUrl)) || undefined });
  const route = presetsUrl && address.start === PRESETS ? (parsePresetsHash(address.hash) ?? { tab: 'presets', preview: null }) : null;

  // A move inside this screen keeps what is typed, so only leaving it asks. Back has already changed the address then.
  const moving = useRef(false);
  const shown = useRef('');
  useEffect(() => {
    shown.current = window.location.href;
  }, [address]);
  useEffect(() => {
    if (!dirty) return;
    return guardNavigation(() => !moving.current && !(window.location.href !== shown.current && new URL(window.location.href).searchParams.get('page') === PAGE));
  }, [dirty]);
  const move = (hash: string, start: string) => {
    moving.current = true;
    go(hash, start);
    moving.current = false;
  };

  // A preset may have changed these settings. With unsaved changes the old copy stays, so only what was typed is saved.
  const inPresets = !!route;
  const before = useRef(inPresets);
  const { refetch } = q;
  useEffect(() => {
    if (before.current && !inPresets && !dirty) void refetch();
    before.current = inPresets;
  }, [inPresets, dirty, refetch]);

  // Links to one card (themes.php?page=flx-ayarlar#flx-visibility): it is there only once the settings have arrived.
  const ready = !!draft && !!root;
  useEffect(() => {
    if (ready && /^#flx-[a-z-]+$/.test(window.location.hash)) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  useEffect(() => {
    if (q.data && !dirty) {
      setDraft(draftOf(q.data.flxThemeSettings));
      setLogos({ automatic: q.data.flxThemePayLogos.automatic, list: q.data.flxThemePayLogos.current });
    }
  }, [q.data, dirty]);

  const fail = (e: unknown) => setNotice({ kind: 'error', text: e instanceof Error && e.message ? e.message : t('The action could not be completed.') });
  const told = (text: string) => {
    setNotice({ kind: 'success', text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const saveLogos = useFlxMutation(FlxThemePayLogosSave, { onError: fail });
  const save = useFlxMutation(FlxThemeSettingsSave, { onError: fail });
  const migrate = useFlxMutation(FlxThemeMigrate, {
    onSuccess: (r) => {
      const p = r.flxThemeMigrate;
      if (!p || p.errors.length) return fail(new Error(p?.errors[0]?.message));
      told(t('Migrated from the previous theme.') + ' ' + p.log.join(' '));
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxThemeMigrationSources) });
    },
    onError: fail,
  });

  if (q.isLoading || (!draft && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !draft || !logos) return <LoadError text={q.error?.message || t('The action could not be completed.')} />;

  const s = q.data.flxThemeSettings;
  const busy = save.isPending || saveLogos.isPending;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((old) => old && { ...old, [key]: value });
    setDirty(true);
  };
  const changeLogos = (next: LogoDraft) => {
    setLogos(next);
    setDirty(true);
  };
  const logosChanged = logos.automatic !== q.data.flxThemePayLogos.automatic || logos.list.map((l) => l.key).join() !== q.data.flxThemePayLogos.current.map((l) => l.key).join();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setNotice(null);
    const input: Record<string, unknown> = {};
    for (const k of EDITABLE) if (draft[k] !== s[k] && !(k === 'consentScripts' && s.consentScripts === null)) input[k] = draft[k];
    if (draft.cookieReset) input.cookieReset = true;
    try {
      if (Object.keys(input).length) {
        const r = (await save.mutateAsync({ input: input as FlxThemeSettingsSaveInput })).flxThemeSettingsSave;
        if (!r) return fail(null);
        if (r.errors.length) {
          const byKey: Partial<Record<EditKey, string>> = {};
          for (const x of r.errors) {
            const key = x.field ? ERROR_KEYS[x.field] : undefined;
            if (key) byKey[key] = x.message;
          }
          setErrors(byKey);
          return setNotice({ kind: 'error', text: r.errors.map((x) => x.message).join(' ') });
        }
        if (r.settings) qc.setQueryData<FlxThemeSettingsQuery>(flxQueryKey(scope, FlxThemeSettings, {}), (old) => old && { ...old, flxThemeSettings: r.settings as Settings });
      }
      if (logosChanged) {
        const r = (await saveLogos.mutateAsync({ input: logos.automatic ? { automatic: true } : { keys: logos.list.map((l) => l.key) } })).flxThemePayLogosSave;
        if (!r || r.errors.length || !r.logos) return fail(new Error(r?.errors[0]?.message));
        const next = r.logos;
        qc.setQueryData<FlxThemeSettingsQuery>(flxQueryKey(scope, FlxThemeSettings, {}), (old) => old && { ...old, flxThemePayLogos: next });
        setLogos({ automatic: next.automatic, list: next.current });
      }
      setDirty(false);
      told(t('Settings saved.'));
    } catch (x) {
      fail(x);
    }
  };

  const pick = async () => {
    const open = await media.load();
    if (!open) return;
    const frame = open({ title: t('Payment logos'), button: { text: t('Add logos') }, library: { type: 'image' }, multiple: true });
    frame.off('select');
    frame.on('select', () => {
      const add: Logo[] = [];
      frame.state().get('selection').each((a) => {
        const o = a.toJSON() as { id: number; alt?: string; title?: string; url: string; sizes?: { medium?: { url: string } } };
        add.push({ key: 'a:' + o.id, label: o.alt || o.title || '', url: o.sizes?.medium?.url ?? o.url, chip: true });
      });
      setLogos((old) => {
        if (!old) return old;
        const have = new Set(old.list.map((l) => l.key));
        return { automatic: false, list: [...old.list, ...add.filter((l) => !have.has(l.key))] };
      });
      setDirty(true);
    });
    frame.open();
  };

  const pickAuthImage = async () => {
    const open = await media.load();
    if (!open || !draft) return;
    const frame = open({ title: t('Sign-in window picture'), button: { text: t('Use this picture') }, library: { type: 'image' }, multiple: false });
    frame.off('select');
    frame.on('select', () => {
      frame.state().get('selection').each((a) => {
        const o = a.toJSON() as { id: number; url: string; sizes?: { medium_large?: { url: string }; large?: { url: string } } };
        set('authImage', o.id);
        setAuthPreview(o.sizes?.medium_large?.url ?? o.sizes?.large?.url ?? o.url);
      });
    });
    frame.open();
  };
  const authImageSrc = draft.authImage ? (authPreview ?? (draft.authImage === s.authImage ? s.authImageUrl : null)) : null;

  const card = { s, draft, set, errors, t };

  return (
    <div ref={setRoot}>
      <Screen<'general' | PresetsTab>
        className={route ? 'flxk-app flxkp-app flx-reui' : 'flxt-app flx-reui'}
        width={presetsUrl ? 'wide' : 'md'}
        icon={host.appIcon}
        title={t('Theme Settings')}
        subtitle={route?.tab === 'presets' && !route.preview ? presetsHint : ''}
        sections={
          presetsUrl
            ? {
                label: t('Theme Settings'),
                items: [{ id: 'general', label: t('General') }, ...presetTabs],
                current: route ? route.tab : 'general',
                onChange: (id) => (id === 'general' ? move('', '') : move(id === 'presets' ? '' : tabHash(id), PRESETS)),
                onReselect: (id) => route?.preview && id !== 'general' && move(tabHash(id), PRESETS),
              }
            : undefined
        }
      >
        {route ? (
          <PresetsBody route={route} go={(hash) => move(hash, PRESETS)} />
        ) : (
          <div className="flxt-stack">
            {notice && (
              <Alert variant={notice.kind === 'error' ? 'destructive' : 'success'} role={notice.kind === 'error' ? 'alert' : 'status'}>
                <AlertDescription>{notice.text}</AlertDescription>
                <AlertAction>
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Close')} onClick={() => setNotice(null)}>
                    <X aria-hidden="true" />
                  </Button>
                </AlertAction>
              </Alert>
            )}
            <form className="flxt-stack" onSubmit={(e) => void submit(e)}>
              <VisibilityCard {...card} />
              <AppearanceCard {...card} />
              <SignInCard
                {...card}
                image={authImageSrc}
                canPick={media.can}
                onPick={() => void pickAuthImage()}
                onRemove={() => {
                  set('authImage', 0);
                  setAuthPreview(null);
                }}
              />
              <CookieCard {...card} pages={q.data.pages?.nodes ?? []} />
              <AnalyticsCard {...card} />
              <BankCard {...card} />
              <PayLogosCard logos={logos} builtin={q.data.flxThemePayLogos.builtin} automatic={q.data.flxThemePayLogos.automaticList} onChange={changeLogos} onUpload={host.mode === 'wp' && media.can ? () => void pick() : undefined} t={t} />
              <SaveBar label={t('Save settings')} busy={busy} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
            </form>
            <MigrateCard sources={sources.data?.flxThemeMigrationSources ?? []} busy={migrate.isPending} onMigrate={(source) => migrate.mutate({ input: { source } })} t={t} />
          </div>
        )}
      </Screen>
    </div>
  );
}
