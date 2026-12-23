// Settings: tracking platforms (Meta, TikTok, GA4), suggestion rules and privacy. Secrets are write-only:
// the screen only learns whether one is set and its last characters.
import { useState, type FormEvent, type ReactNode } from 'react';
import { Lightbulb, Plug, ShieldCheck } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAdsConnectionTest, FlxAdsContext, FlxAdsSettings, FlxAdsSettingsSave } from '@fluxwp/graphql/operations';
import type { FlxAdsPlatform, FlxAdsSettingsFragment, FlxAdsSettingsInput } from '@fluxwp/graphql/types';
import { Check, Loading } from '@fluxwp/ui';
import { Button, Field, Input, SaveBar } from '@fluxwp/ui/reui';
import { FieldGroup, Note, Section, useLeaveGuard } from '../parts';
import { Channel, Failed, useAct, useEnv } from './common';

type Secret = FlxAdsSettingsFragment['metaToken'];
type SecretKey = 'metaToken' | 'metaAdsToken' | 'tiktokToken' | 'ga4Secret';
const CLEAR = '__clear__';

interface Form {
  metaOn: boolean;
  metaPixel: string;
  metaTest: string;
  metaAccount: string;
  metaPage: string;
  tiktokOn: boolean;
  tiktokPixel: string;
  tiktokTest: string;
  ga4On: boolean;
  ga4Id: string;
  consent: string;
  pii: string;
  browser: boolean;
  windowDays: string;
  optRoas: string;
  optMinSpend: string;
}
type Secrets = Record<SecretKey, string>;
const NO_SECRETS: Secrets = { metaToken: '', metaAdsToken: '', tiktokToken: '', ga4Secret: '' };

const formOf = (s: FlxAdsSettingsFragment): Form => ({
  metaOn: s.metaOn,
  metaPixel: s.metaPixel,
  metaTest: s.metaTest,
  metaAccount: s.metaAccount,
  metaPage: s.metaPage,
  tiktokOn: s.tiktokOn,
  tiktokPixel: s.tiktokPixel,
  tiktokTest: s.tiktokTest,
  ga4On: s.ga4On,
  ga4Id: s.ga4Id,
  consent: s.consent,
  pii: s.pii,
  browser: s.browser,
  windowDays: String(s.windowDays),
  optRoas: String(s.optRoas),
  optMinSpend: String(s.optMinSpend),
});

const inputOf = (f: Form, sec: Secrets): FlxAdsSettingsInput => ({
  ...f,
  windowDays: Number(f.windowDays) || 90,
  optRoas: Number(f.optRoas) || 2,
  optMinSpend: Number(f.optMinSpend) || 0,
  // An empty secret is left out so the stored one stays.
  ...Object.fromEntries(Object.entries(sec).filter(([, v]) => v !== '')),
});

type KeysOf<V> = { [K in keyof Form]: Form[K] extends V ? K : never }[keyof Form];

/** Flux Ads › Settings: ad platforms with their keys, the rules of the suggestions and privacy. */
export function SettingsTab() {
  const { t, ctx } = useEnv();
  const q = useFlxQuery(FlxAdsSettings, {});
  if (!ctx.canManage) return <Note kind="bad">{t('You are not allowed to do this.')}</Note>;
  if (q.isLoading) return <Loading />;
  const s = q.data?.flxAdsSettings;
  if (!s) return <Failed q={q} t={t} />;
  return <SettingsForm s={s} />;
}

function SettingsForm({ s }: { s: FlxAdsSettingsFragment }) {
  const { t } = useEnv();
  const [edit, setEdit] = useState<Partial<Form>>({});
  const [sec, setSec] = useState<Secrets>(NO_SECRETS);
  const [result, setResult] = useState<{ key: string; ok: boolean; text: string } | null>(null);
  const saved = formOf(s);
  const form = { ...saved, ...edit };
  const dirty = JSON.stringify(form) !== JSON.stringify(saved) || Object.values(sec).some(Boolean);
  useLeaveGuard(dirty);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  // What the server stored is the new starting point; the secrets are typed again next time.
  const stored = (settings: FlxAdsSettingsFragment) => {
    qc.setQueryData(flxQueryKey(scope, FlxAdsSettings, {}), { flxAdsSettings: settings });
    reset();
  };
  const reset = () => {
    setEdit({});
    setSec(NO_SECRETS);
  };
  const refresh = [FlxAdsSettings, FlxAdsContext];
  const save = useAct(FlxAdsSettingsSave, (r) => r.flxAdsSettingsSave, t('Settings saved.'), refresh);
  const test = useAct(FlxAdsConnectionTest, (r) => r.flxAdsConnectionTest, (r) => r.flxAdsConnectionTest?.test?.message ?? t('Settings saved.'), refresh);
  const busy = save.isPending || test.isPending;
  const set = (p: Partial<Form>) => setEdit((e) => ({ ...e, ...p }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ input: { settings: inputOf(form, sec) } }, { onSuccess: ({ flxAdsSettingsSave: p }) => p?.settings && !p.errors.length && stored(p.settings) });
  };
  // The test saves the form first: the server asks the platform with what is typed here.
  const runTest = (key: FlxAdsPlatform) => {
    setResult(null);
    test.mutate(
      { input: { platform: key, settings: inputOf(form, sec) } },
      {
        onSuccess: (r) => {
          const p = r.flxAdsConnectionTest;
          if (p?.test) setResult({ key, ok: p.test.ok, text: p.test.message });
          if (p?.settings && !p.errors.length) stored(p.settings);
        },
      },
    );
  };

  const text = (key: KeysOf<string>, label: string, help: string, placeholder?: string) => (
    <Field layout="row" label={label} help={help}>
      <Input type="text" value={form[key]} placeholder={placeholder} onChange={(e) => set({ [key]: e.currentTarget.value })} />
    </Field>
  );
  const number = (key: KeysOf<string>, label: string, help: string, limits: { min: number; max?: number; step?: number }) => (
    <Field layout="row" label={label} help={help}>
      <Input type="number" className="flxads-number" {...limits} value={form[key]} onChange={(e) => set({ [key]: e.currentTarget.value })} />
    </Field>
  );
  const secret = (key: SecretKey, label: string, help: string) => <SecretField label={label} help={help} saved={s[key]} value={sec[key]} onChange={(v) => setSec((o) => ({ ...o, [key]: v }))} />;
  const choices = (key: 'consent' | 'pii', label: string, options: ReadonlyArray<readonly [string, string]>) => (
    <Field layout="row" group label={label}>
      <div className="flxpt-stack">
        {options.map(([value, note]) => (
          <Check key={value} radio name={'flxads-' + key} value={value} checked={form[key] === value} onChange={() => set({ [key]: value })}>
            {note}
          </Check>
        ))}
      </div>
    </Field>
  );
  const platform = (key: FlxAdsPlatform, on: KeysOf<boolean>, network: string, title: string, children: ReactNode) => {
    const p = s.platforms.find((x) => x.key === key.toLowerCase());
    const mine = result?.key === key ? result : null;
    const shown = mine ? { ok: mine.ok, text: mine.text, at: '' } : p?.test ? { ok: p.test.ok, text: p.test.message, at: p.test.at?.relative ?? '' } : null;
    return (
      <Section
        title={<Channel ch={network}>{title}</Channel>}
        actions={
          <Check switch checked={form[on]} onChange={(v) => set({ [on]: v })} aria-label={title}>
            {t('On')}
          </Check>
        }
      >
        {children}
        {shown && (
          <Note kind={shown.ok ? 'ok' : 'bad'}>
            {shown.text} {shown.at && <small>{shown.at}</small>}
          </Note>
        )}
        {p?.canTest && (
          <div>
            <Button type="button" variant="outline" disabled={busy} onClick={() => runTest(key)}>
              <Plug aria-hidden="true" />
              {t('Test the connection')}
            </Button>
          </div>
        )}
      </Section>
    );
  };

  return (
    <form className="flxpt-stack" onSubmit={submit}>
      {platform('META', 'metaOn', 'meta', 'Meta Pixel + Conversions API', (
        <>
          {text('metaPixel', t('Pixel (dataset) ID'), t('Events Manager › Data sources › your pixel › Settings.'), '123456789012345')}
          {secret('metaToken', t('Conversions API access token'), t('Events Manager › Settings › Conversions API › Generate access token. Needed for server events (bank transfers, ad blockers).'))}
          {text('metaTest', t('Test event code (optional)'), t('While testing only. Empty it after testing, or real donations are reported as test events.'), 'TEST12345')}
          <FieldGroup title={t('Ad spend (for ROAS)')}>
            {text('metaAccount', t('Ad account ID'), t('Ads Manager › account menu at the top left, the number under the account name (act_ is optional).'), '1234567890')}
            {text('metaPage', t('Facebook Page ID'), t('The page Studio ads are published as. Page › About › Page transparency › Page ID.'), '1029384756')}
            {secret('metaAdsToken', t('Marketing API token'), t('Business Settings › Users › System users › add the ad account › Generate token. ads_read is enough for spend; audiences, Campaigns changes and Studio drafts need ads_management. Empty = the Conversions API token is tried. Flux Ads changes your ad account only when you approve it: an audience, a pause or budget change, or a Studio draft (always created paused).'))}
          </FieldGroup>
        </>
      ))}
      {platform('TIKTOK', 'tiktokOn', 'tiktok', 'TikTok Pixel + Events API', (
        <>
          {text('tiktokPixel', t('Pixel ID'), t('TikTok Ads Manager › Tools › Events › Web events.'), 'C1A2B3C4D5E6F7G8H9I0')}
          {secret('tiktokToken', t('Events API access token'), t('Pixel › Settings › Events API › Generate access token.'))}
          {text('tiktokTest', t('Test event code (optional)'), t('While testing only.'), 'TEST12345')}
        </>
      ))}
      {platform('GA4', 'ga4On', 'google', 'Google Analytics 4', (
        <>
          {text(
            'ga4Id',
            t('Measurement ID'),
            s.ga4ThemeId !== '' ? t("Empty = the theme's ID (%s). The theme already loads the tag; Flux Ads only adds the donation events.", s.ga4ThemeId) : t('Admin › Data streams › Measurement ID.'),
            'G-XXXXXXXXXX',
          )}
          {secret('ga4Secret', t('Measurement Protocol API secret'), t('Data stream › Measurement Protocol API secrets › Create. Needed for bank-transfer donations approved later. To see donations in Google Ads, import the GA4 "purchase" conversion there.'))}
        </>
      ))}
      <Section icon={Lightbulb} title={t('Suggestions')}>
        {number('optRoas', t('Target ROAS'), t('Income on the site per 1 spent on ads. Under half of it: lower the budget; 1.5 times and more: raise it.'), { min: 0.1, step: 0.1 })}
        {number('optMinSpend', t('Spend before judging (7 days)'), t('In the ad account currency. 0 = automatic: twice your average cost per payment.'), { min: 0, step: 1 })}
      </Section>
      <Section icon={ShieldCheck} title={t('Privacy')}>
        {choices('consent', t('Cookie consent'), [
          ['auto', t('Wait for consent (recommended): pixels and the ad cookie start only after the visitor accepts the theme cookie banner. Donations of visitors who did not accept are counted in the report but not sent to ad platforms.')],
          ['always', t('Always: you collect consent another way.')],
        ])}
        {choices('pii', t('E-mail and phone (for better matching)'), [
          ['consent', t('Only for contacts with ad consent in Flux CRM (recommended). Sent as SHA-256 hashes, never in plain text.')],
          ['never', t('Never: only the browser ID, IP and browser type.')],
          ['always', t('Always (hashed). Your privacy notice must say so.')],
        ])}
        <Check checked={form.browser} onChange={(browser) => set({ browser })}>
          {t('Load the browser pixels too (page views, form and checkout steps). Off = server events only.')}
        </Check>
        {number('windowDays', t('Attribution window (days)'), t('How long a click counts for a later donation.'), { min: 1, max: 365 })}
      </Section>
      <SaveBar label={t('Save settings')} busyLabel={t('Saving…')} busy={busy} dirty={dirty} dirtyLabel={t('Unsaved changes')} resetLabel={t('Undo')} onReset={reset} />
    </form>
  );
}

/** A key that is only written: the stored one is never shown, just whether it is set and its last characters. */
function SecretField({ label, help, saved, value, onChange }: { label: string; help: string; saved: Secret; value: string; onChange: (v: string) => void }) {
  const { t } = useEnv();
  if (saved.fromConfig)
    return (
      <Field layout="row" group label={label} help={help}>
        <span className="flxpt-muted">{t('Set in wp-config.php')}</span>
      </Field>
    );
  const cleared = value === CLEAR;
  return (
    <Field layout="row" group label={label} help={help}>
      <div className="flxpt-row is-tight">
        <Input type="password" autoComplete="new-password" aria-label={label} value={cleared ? '' : value} disabled={cleared} placeholder={saved.set ? '••••' + saved.mask : ''} onChange={(e) => onChange(e.currentTarget.value)} />
        {(saved.set || cleared) && (
          <Button type="button" variant="outline" onClick={() => onChange(cleared ? '' : CLEAR)}>
            {cleared ? t('Undo') : t('Remove')}
          </Button>
        )}
      </div>
    </Field>
  );
}
