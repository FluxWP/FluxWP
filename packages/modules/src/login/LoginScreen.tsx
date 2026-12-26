// Flux Login settings: Google, Apple, e-mail code and new accounts. Same screen in wp-admin (wp-embed) and the FluxWP
// app; reads and writes go through plugins/flx-login/graphql/operations. The Google client secret and the Apple .p8 key
// are write-only. The provider is contacted only when "Test" is pressed.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Check as CheckIcon, CircleX, Copy, KeyRound, Mail, Play, Smartphone, UserPlus } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxLoginScreen, FlxLoginSettingsUpdate, FlxLoginTest } from '@fluxwp/graphql/operations';
import type { FlxLoginRegister, FlxLoginScreenQuery, FlxLoginSettingsUpdateInput } from '@fluxwp/graphql/types';
import { Check, Loading, Screen } from '@fluxwp/ui';
import { Badge, Button, Field, Input, SaveBar, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Callout, NoticeBar, Section, useLeaveGuard, type PanelNotice } from '../panelParts';
import { translator, type Translate } from './i18n';
import './login.css';

type Settings = FlxLoginScreenQuery['flxLoginSettings'];
type Provider = Settings['google'];

interface Draft {
  googleOn: boolean;
  googleClientId: string;
  googleSecret: string;
  googleAudiences: string;
  appleOn: boolean;
  appleClientId: string;
  appleTeamId: string;
  appleKeyId: string;
  appleP8: string;
  appleAudiences: string;
  codeOn: boolean;
  codeStaff: boolean;
  register: FlxLoginRegister;
  consent: boolean;
  onWpLogin: boolean;
  onWoocommerce: boolean;
  deleteData: boolean;
}

/** Sent instead of a secret to remove the saved one. */
const CLEAR = '__clear__';

const draftOf = (s: Settings): Draft => ({
  googleOn: s.google.on,
  googleClientId: s.google.clientId,
  googleSecret: '',
  googleAudiences: s.google.audiences.join('\n'),
  appleOn: s.apple.on,
  appleClientId: s.apple.clientId,
  appleTeamId: s.appleTeamId,
  appleKeyId: s.appleKeyId,
  appleP8: '',
  appleAudiences: s.apple.audiences.join('\n'),
  codeOn: s.codeOn,
  codeStaff: s.codeStaff,
  register: s.register,
  consent: s.consent,
  onWpLogin: s.onWpLogin,
  onWoocommerce: s.onWoocommerce,
  deleteData: s.deleteData,
});

const lines = (v: string) => v.split(/[\s,]+/).filter(Boolean);

export function LoginScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Login />
    </FlxGraphQLProvider>
  );
}

function Login() {
  const host = useHost();
  const { i18n } = useTranslation();
  const t = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxLoginScreen, {});
  const [draft, setDraft] = useState<Draft | null>(() => (q.data ? draftOf(q.data.flxLoginSettings) : null));
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<PanelNotice | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useLeaveGuard(dirty);

  useEffect(() => {
    if (q.data && !dirty) setDraft(draftOf(q.data.flxLoginSettings));
  }, [q.data, dirty]);

  const put = (s: Settings) => qc.setQueryData<FlxLoginScreenQuery>(flxQueryKey(scope, FlxLoginScreen, {}), { flxLoginSettings: s });
  const fail = (e: unknown) => setNotice({ kind: 'error', text: e instanceof Error && e.message ? e.message : t('The action could not be completed.') });
  const edit = (patch: Partial<Draft>) => {
    setDraft((o) => o && { ...o, ...patch });
    setErrors((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !(k in patch))));
    setDirty(true);
  };

  const save = useFlxMutation(FlxLoginSettingsUpdate, {
    onSuccess: (r) => {
      const p = r.flxLoginSettingsUpdate;
      if (!p) return fail(null);
      if (p.errors.length) {
        setErrors(Object.fromEntries(p.errors.flatMap((e) => (e.field ? [[e.field, e.message]] : []))));
        return setNotice({ kind: 'error', text: p.errors.map((e) => e.message).join(' ') });
      }
      setErrors({});
      setDirty(false);
      put(p.settings);
      setDraft(draftOf(p.settings));
      setNotice({ kind: 'success', text: t('Saved.') });
    },
    onError: fail,
  });
  const test = useFlxMutation(FlxLoginTest, {
    onSuccess: (r) => {
      const p = r.flxLoginTest;
      if (!p) return fail(null);
      if (p.errors.length) return setNotice({ kind: 'error', text: p.errors.map((e) => e.message).join(' ') });
      put(p.settings);
    },
    onError: fail,
  });

  if (q.isLoading || (!draft && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !draft)
    return (
      <div className="flxpp-app flx-reui">
        <Callout kind="error">{q.error?.message || t('The action could not be completed.')}</Callout>
      </div>
    );

  const s = q.data.flxLoginSettings;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { googleSecret, appleP8, googleAudiences, appleAudiences, ...rest } = draft;
    const input: FlxLoginSettingsUpdateInput = { ...rest, googleAudiences: lines(googleAudiences), appleAudiences: lines(appleAudiences) };
    if (googleSecret.trim()) input.googleSecret = googleSecret.trim();
    if (appleP8.trim()) input.appleP8 = appleP8.trim();
    save.mutate({ input });
  };
  const tester = (p: Provider) => (
    <Tester provider={p} dirty={dirty} busy={test.isPending && test.variables?.input.provider === p.id} disabled={test.isPending} t={t} onTest={() => test.mutate({ input: { provider: p.id } })} />
  );
  const secretHelp = (locked: boolean, name: string, help: string) => (locked ? t('Comes from the %s constant in wp-config.php; the value here is not used.', name) : help);

  return (
    <Screen
      className="flxpp-app flx-reui"
      width="md"
      icon={host.appIcon}
      title={t('Sign-in')}
      subtitle={t('Let people sign in with Google, Apple or a code sent to their e-mail. Existing accounts keep their password.')}
      notice={<NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />}
    >
      {s.siteKitGoogle && s.google.on && (
        <Callout kind="info">{t('Site Kit already shows a Google button on the sign-in forms, so this one stays hidden there. To use Flux Login instead, turn off "Sign in with Google" in Site Kit.')}</Callout>
      )}
      <form className="flxlgs-grid" onSubmit={submit}>
        <Section id="flxlg-google" icon={<KeyRound aria-hidden="true" />} title="Google" actions={<State provider={s.google} t={t} />}>
          <Check switch checked={draft.googleOn} onChange={(v) => edit({ googleOn: v })}>
            {t('Sign in with Google')}
          </Check>
          <Steps>
            <li>
              <Linked text={t('In the <a>Google Cloud console</a>, create an OAuth client of type "Web application".')} href="https://console.cloud.google.com/apis/credentials" />
            </li>
            <li>{t('Add the address below under "Authorized redirect URIs".')}</li>
            <li>{t('Copy the client ID here.')}</li>
          </Steps>
          <CopyField label={t('Redirect address')} value={s.google.redirectUri} t={t} />
          <Field label={t('Client ID')} error={errors.googleClientId}>
            <Input className="flxpp-mono" value={draft.googleClientId} placeholder="…apps.googleusercontent.com" autoComplete="off" spellCheck={false} onChange={(e) => edit({ googleClientId: e.target.value })} />
          </Field>
          <Field
            label={t('Client secret (optional)')}
            error={errors.googleSecret}
            help={secretHelp(s.google.secretLocked, 'FLXLG_GOOGLE_SECRET', t('With it, sign-in runs through the more private server-side flow. Stored encrypted and never shown again.'))}
            aside={<ClearSecret show={s.google.secretSet && !s.google.secretLocked} cleared={draft.googleSecret === CLEAR} t={t} onChange={(v) => edit({ googleSecret: v })} />}
          >
            <Input
              type="password"
              value={draft.googleSecret === CLEAR ? '' : draft.googleSecret}
              disabled={s.google.secretLocked || draft.googleSecret === CLEAR}
              autoComplete="new-password"
              spellCheck={false}
              placeholder={secretHint(s.google.secretSet, draft.googleSecret, t)}
              onChange={(e) => edit({ googleSecret: e.target.value })}
            />
          </Field>
          <AppIds label={t('Client IDs of your apps')} help={t('One per line. Only needed when a mobile app signs in with Google too.')} error={errors.googleAudiences} value={draft.googleAudiences} onChange={(v) => edit({ googleAudiences: v })} t={t} />
          {tester(s.google)}
        </Section>

        <Section id="flxlg-apple" icon={<KeyRound aria-hidden="true" />} title="Apple" actions={<State provider={s.apple} t={t} />}>
          <Check switch checked={draft.appleOn} onChange={(v) => edit({ appleOn: v })}>
            {t('Sign in with Apple')}
          </Check>
          <Steps>
            <li>
              <Linked text={t('In the <a>Apple Developer</a> account, create a "Services ID" and turn on "Sign in with Apple".')} href="https://developer.apple.com/account/resources/identifiers/list/serviceId" />
            </li>
            <li>{t('Enter the domain and the return address below there.')}</li>
            <li>{t('Copy the Services ID here.')}</li>
          </Steps>
          <CopyField label={t('Domain')} value={hostOf(s.apple.redirectUri)} t={t} />
          <CopyField label={t('Return address')} value={s.apple.redirectUri} t={t} />
          <Field label={t('Services ID')} error={errors.appleClientId}>
            <Input className="flxpp-mono" value={draft.appleClientId} placeholder="com.example.web" autoComplete="off" spellCheck={false} onChange={(e) => edit({ appleClientId: e.target.value })} />
          </Field>
          <details className="flxlgs-more" open={s.apple.secretSet || !!errors.appleP8 || !!errors.appleTeamId || !!errors.appleKeyId || undefined}>
            <summary>{t('Key for deleting accounts (optional)')}</summary>
            <div className="flxpp-stack">
              <p className="flxpp-note">{t('With a "Sign in with Apple" key, the permission at Apple is also withdrawn when somebody deletes their account. Apple asks for this in apps.')}</p>
              <Field label={t('Team ID')} error={errors.appleTeamId}>
                <Input className="flxpp-mono" value={draft.appleTeamId} placeholder="ABCDE12345" autoComplete="off" spellCheck={false} onChange={(e) => edit({ appleTeamId: e.target.value })} />
              </Field>
              <Field label={t('Key ID')} error={errors.appleKeyId}>
                <Input className="flxpp-mono" value={draft.appleKeyId} placeholder="ABC123DEFG" autoComplete="off" spellCheck={false} onChange={(e) => edit({ appleKeyId: e.target.value })} />
              </Field>
              <Field
                label={t('Content of the .p8 file')}
                error={errors.appleP8}
                help={secretHelp(s.apple.secretLocked, 'FLXLG_APPLE_P8', t('Stored encrypted and never shown again.'))}
                aside={<ClearSecret show={s.apple.secretSet && !s.apple.secretLocked} cleared={draft.appleP8 === CLEAR} t={t} onChange={(v) => edit({ appleP8: v })} />}
              >
                <Textarea
                  className="flxpp-mono"
                  rows={3}
                  value={draft.appleP8 === CLEAR ? '' : draft.appleP8}
                  disabled={s.apple.secretLocked || draft.appleP8 === CLEAR}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={s.apple.secretSet || draft.appleP8 === CLEAR ? secretHint(s.apple.secretSet, draft.appleP8, t) : '-----BEGIN PRIVATE KEY-----'}
                  onChange={(e) => edit({ appleP8: e.target.value })}
                />
              </Field>
            </div>
          </details>
          <AppIds label={t('Bundle IDs of your apps')} help={t('One per line. Only needed when an iPhone app signs in with Apple too.')} error={errors.appleAudiences} value={draft.appleAudiences} onChange={(v) => edit({ appleAudiences: v })} t={t} />
          {tester(s.apple)}
        </Section>

        <Section id="flxlg-code" icon={<Mail aria-hidden="true" />} title={t('Code by e-mail')}>
          <Check switch checked={draft.codeOn} onChange={(v) => edit({ codeOn: v })} note={t('Six digits, valid for 10 minutes, five tries.')}>
            {t('Sign in with a code sent by e-mail')}
          </Check>
          <Check checked={draft.codeStaff} disabled={!draft.codeOn} onChange={(v) => edit({ codeStaff: v })} note={t('Off: accounts with management rights use their password.')}>
            {t('Staff can use the code too')}
          </Check>
        </Section>

        <Section id="flxlg-accounts" icon={<UserPlus aria-hidden="true" />} title={t('New accounts')}>
          <Field label={t('When somebody without an account signs in')} error={errors.register} help={draft.register === 'SITE' ? (s.siteRegisters ? t('Registration is open on this site.') : t('Registration is closed on this site, so no account is opened.')) : undefined}>
            <SelectField value={draft.register} onValueChange={(v) => edit({ register: v as FlxLoginRegister })}>
              <SelectOption value="SITE">{t('Follow the registration setting of the site')}</SelectOption>
              <SelectOption value="ALWAYS">{t('Open an account')}</SelectOption>
              <SelectOption value="NEVER">{t('Do not open an account')}</SelectOption>
            </SelectField>
          </Field>
          <Check checked={draft.consent} onChange={(v) => edit({ consent: v })} note={t('The account is opened after the terms and the privacy policy are accepted.')}>
            {t('Ask for consent first')}
          </Check>
        </Section>

        <Section id="flxlg-places" className="is-wide" title={t('Where the buttons appear')}>
          <Check checked={draft.onWpLogin} onChange={(v) => edit({ onWpLogin: v })}>
            {t('WordPress sign-in page')}
          </Check>
          <Check checked={draft.onWoocommerce} disabled={!s.woocommerce} onChange={(v) => edit({ onWoocommerce: v })} note={s.woocommerce ? undefined : t('WooCommerce is not active.')}>
            {t('WooCommerce sign-in and sign-up forms')}
          </Check>
          <p className="flxpp-note">
            {t('Anywhere else: the "Sign-in buttons" block or these short codes.')} <code className="flxpp-code">[flx_login]</code> <code className="flxpp-code">[flx_linked_accounts]</code>
          </p>
          <Check checked={draft.deleteData} onChange={(v) => edit({ deleteData: v })} note={t('Off: the links stay in the database, so they work again after a reinstall.')}>
            {t('Delete linked accounts when the plugin is deleted')}
          </Check>
        </Section>
        <SaveBar className="is-wide" label={t('Save settings')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
      </form>
    </Screen>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function secretHint(saved: boolean, value: string, t: Translate): string {
  if (value === CLEAR) return t('Removed when you save.');
  return saved ? t('Saved. Type to replace it.') : '';
}

function State({ provider: p, t }: { provider: Provider; t: Translate }) {
  if (!p.on) return <Badge variant="secondary">{t('Off')}</Badge>;
  if (p.problem) return <Badge variant="warning-light">{t('Check it')}</Badge>;
  return (
    <Badge variant="success-light">
      <CheckIcon aria-hidden="true" />
      {p.links ? t('On · %s linked', p.links) : t('On')}
    </Badge>
  );
}

const Steps = ({ children }: { children: ReactNode }) => <ol className="flxlgs-steps flxpp-note">{children}</ol>;

/** An address to paste into the provider's console. */
function CopyField({ label, value, t }: { label: string; value: string; t: Translate }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);
  return (
    <Field label={label} group>
      <div className="flxlgs-copy">
        <Input className="flxpp-mono" readOnly value={value} aria-label={label} onFocus={(e) => e.target.select()} />
        <Button type="button" variant="outline" aria-label={t('Copy: %s', label)} onClick={() => void navigator.clipboard?.writeText(value).then(() => setCopied(true))}>
          {copied ? <CheckIcon aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span aria-live="polite">{copied ? t('Copied') : t('Copy')}</span>
        </Button>
      </div>
    </Field>
  );
}

function ClearSecret({ show, cleared, t, onChange }: { show: boolean; cleared: boolean; t: Translate; onChange: (v: string) => void }) {
  if (!show) return null;
  return (
    <Button type="button" variant="ghost" size="xs" onClick={() => onChange(cleared ? '' : CLEAR)}>
      {cleared ? t('Keep it') : t('Remove')}
    </Button>
  );
}

function AppIds({ label, help, error, value, onChange, t }: { label: string; help: string; error?: string; value: string; onChange: (v: string) => void; t: Translate }) {
  return (
    <details className="flxlgs-more" open={!!value || !!error || undefined}>
      <summary>
        <span className="flxpp-row" style={{ display: 'inline-flex' }}>
          <Smartphone size={15} aria-hidden="true" />
          {t('Mobile apps')}
        </span>
      </summary>
      <Field label={label} help={help} error={error}>
        <Textarea className="flxpp-mono" rows={2} value={value} autoComplete="off" spellCheck={false} onChange={(e) => onChange(e.target.value)} />
      </Field>
    </details>
  );
}

function Tester({ provider: p, dirty, busy, disabled, t, onTest }: { provider: Provider; dirty: boolean; busy: boolean; disabled: boolean; t: Translate; onTest: () => void }) {
  return (
    <div className="flxpp-stack">
      {p.problem && (
        <Callout>
          <strong>{t('Last problem')}</strong> ({p.problem.time.label}): {p.problem.message}
        </Callout>
      )}
      <div className="flxpp-row">
        <Button type="button" variant="outline" disabled={disabled || dirty || !p.clientId} onClick={onTest}>
          <Play aria-hidden="true" />
          {busy ? t('Testing…') : t('Test')}
        </Button>
        <span className="flxpp-note">{dirty ? t('Save first, then test.') : p.lastTest ? t('Last test: %s', p.lastTest.time.label) : t('Asks the provider whether these details work.')}</span>
      </div>
      {p.lastTest && !dirty && (
        <ul className="flxlgs-rows" role="status">
          {p.lastTest.rows.map((r) => (
            <li key={r.message} className={r.ok ? undefined : 'is-bad'}>
              {r.ok ? <CheckIcon aria-hidden="true" /> : <CircleX aria-hidden="true" />}
              <span>{r.message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A translated sentence with one <a>…</a> link to another site; React escapes the text. */
function Linked({ text, href }: { text: string; href: string }) {
  const m = /^(.*)<a>(.*)<\/a>(.*)$/s.exec(text);
  if (!m) return <>{text}</>;
  return (
    <>
      {m[1]}
      <a href={href} target="_blank" rel="noopener">
        {m[2]}
      </a>
      {m[3]}
    </>
  );
}
