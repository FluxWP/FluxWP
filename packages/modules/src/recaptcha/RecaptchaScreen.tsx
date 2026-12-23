// Flux reCAPTCHA. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write goes
// through the Flux reCAPTCHA GraphQL operations (plugins/flx-recaptcha/graphql/operations).
// It is the only admin page (no classic page): state and last 30 days, keys with the Google test, the
// protected forms, options, IP allow list. The secret key is write-only: it is typed, sent once and
// never read back.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Bot, Check as CheckIcon, ExternalLink, KeyRound, ListChecks, Play, ShieldCheck, SlidersHorizontal, User } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRecaptchaKeysTest, FlxRecaptchaScreen, FlxRecaptchaSettingsUpdate } from '@fluxwp/graphql/operations';
import type { FlxRecaptchaDomain, FlxRecaptchaSettingsUpdateInput, FlxRecaptchaFormGroup, FlxRecaptchaScreenQuery, FlxRecaptchaSize, FlxRecaptchaTheme, FlxRecaptchaVersion } from '@fluxwp/graphql/types';
import { Check, Loading, Screen } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Button, Field, Input, SaveBar, Segmented, SelectField, SelectOption, Stat, StatGroup, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Callout, NoticeBar, Section, useLeaveGuard, type PanelNotice } from '../panelParts';
import { translator, type Translate } from './i18n';
import './recaptcha.css';

type Screen = FlxRecaptchaScreenQuery;
type Form = Screen['flxRecaptchaForms'][number];
type Say = { kind: 'ok' | 'bad' | 'busy' | ''; text: string };

interface Draft {
  version: FlxRecaptchaVersion;
  siteKey: string;
  secret: string;
  threshold: number;
  domain: FlxRecaptchaDomain;
  v2Theme: FlxRecaptchaTheme;
  v2Size: FlxRecaptchaSize;
  hideBadge: boolean;
  skipLoggedIn: boolean;
  failOpen: boolean;
  allowIps: string;
  forms: Record<string, boolean>;
}

const GROUPS: FlxRecaptchaFormGroup[] = ['WORDPRESS', 'WOOCOMMERCE', 'FLUXWP', 'OTHER'];
/** Set before the page reloads so a test that needs another Google script starts on its own. */
const AUTOTEST = 'flxrcAutotest';

const draftOf = (d: Screen): Draft => ({
  version: d.flxRecaptchaSettings.version,
  siteKey: d.flxRecaptchaSettings.siteKey,
  secret: '',
  threshold: d.flxRecaptchaSettings.threshold,
  domain: d.flxRecaptchaSettings.domain,
  v2Theme: d.flxRecaptchaSettings.v2Theme,
  v2Size: d.flxRecaptchaSettings.v2Size,
  hideBadge: d.flxRecaptchaSettings.hideBadge,
  skipLoggedIn: d.flxRecaptchaSettings.skipLoggedIn,
  failOpen: d.flxRecaptchaSettings.failOpen,
  allowIps: d.flxRecaptchaSettings.allowIps.join('\n'),
  forms: Object.fromEntries(d.flxRecaptchaForms.map((f) => [f.key, f.enabled])),
});

/** The minimal slice of Google's grecaptcha object this screen uses. */
interface Grecaptcha {
  ready(cb: () => void): void;
  execute(key: string, opts: { action: string }): Promise<string>;
  render(el: HTMLElement, opts: { sitekey: string; theme: 'light' | 'dark'; callback: (token: string) => void; 'error-callback': () => void }): number;
}
type GoogleWindow = Window & { grecaptcha?: Grecaptcha; flxrcAdminOnload?: () => void };

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function RecaptchaScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Recaptcha />
    </FlxGraphQLProvider>
  );
}

function Recaptcha() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxRecaptchaScreen, {});
  const [draft, setDraft] = useState<Draft | null>(() => (q.data ? draftOf(q.data) : null));
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<PanelNotice | null>(null);
  const [say, setSay] = useState<Say>({ kind: '', text: '' });
  const [testing, setTesting] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const loaded = useRef<{ key: string; version: FlxRecaptchaVersion } | null>(null);
  const run = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (q.data && !dirty) setDraft(draftOf(q.data));
  }, [q.data, dirty]);

  // After a reload for a new key the test starts on its own, once.
  const ready = draft !== null;
  useEffect(() => {
    if (!ready) return;
    let flag = false;
    try {
      flag = sessionStorage.getItem(AUTOTEST) === '1';
      if (flag) sessionStorage.removeItem(AUTOTEST);
    } catch {
      flag = false;
    }
    if (flag) run.current();
  }, [ready]);

  const put = (d: Screen['flxRecaptchaSettings'], forms: Screen['flxRecaptchaForms'], status: Screen['flxRecaptchaStatus']) =>
    qc.setQueryData<Screen>(flxQueryKey(scope, FlxRecaptchaScreen, {}), { flxRecaptchaSettings: d, flxRecaptchaForms: forms, flxRecaptchaStatus: status });
  const fail = (e: unknown) => setNotice({ kind: 'error', text: e instanceof Error && e.message ? e.message : t('The action could not be completed.') });
  const edit = (patch: Partial<Draft>) => {
    setDraft((o) => o && { ...o, ...patch });
    setDirty(true);
  };

  const wasOn = q.data?.flxRecaptchaStatus.state === 'ON';
  const save = useFlxMutation(FlxRecaptchaSettingsUpdate, {
    onSuccess: (r) => {
      const p = r.flxRecaptchaSettingsUpdate;
      if (!p) return fail(null);
      if (p.errors.length) return setNotice({ kind: 'error', text: p.errors.map((e) => e.message).join(' ') });
      put(p.settings, p.forms, p.status);
      setDirty(false);
      setDraft(null);
      setNotice(wasOn && p.status.state === 'AWAITING_TEST' ? { kind: 'warning', text: t('Saved. The keys changed, so protection stays off until they are tested.') } : { kind: 'success', text: t('Saved.') });
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
    },
    onError: fail,
  });
  const keysTest = useFlxMutation(FlxRecaptchaKeysTest);
  // The page reloads by itself for a test with another key: everything typed is saved by then.
  const reloading = useRef(false);
  useLeaveGuard(dirty, reloading);

  if (q.isLoading || (!draft && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !draft)
    return (
      <div className="flxrc-app flxpp-app flx-reui">
        <Callout kind="error">{q.error?.message || t('The action could not be completed.')}</Callout>
      </div>
    );

  const d = q.data;
  const s = d.flxRecaptchaSettings;
  const st = d.flxRecaptchaStatus;
  const apiHost = s.domain === 'RECAPTCHA' ? 'https://www.recaptcha.net' : 'https://www.google.com';
  const keyOf = () => (s.siteKeyLocked ? s.siteKey : draft.siteKey.trim());

  const payload = (): FlxRecaptchaSettingsUpdateInput => {
    const input: FlxRecaptchaSettingsUpdateInput = {
      version: draft.version,
      threshold: Math.round(draft.threshold * 10) / 10,
      domain: draft.domain,
      v2Theme: draft.v2Theme,
      v2Size: draft.v2Size,
      hideBadge: draft.hideBadge,
      skipLoggedIn: draft.skipLoggedIn,
      failOpen: draft.failOpen,
      allowIps: draft.allowIps.split(/[\s,]+/).filter(Boolean),
      forms: d.flxRecaptchaForms.filter((f) => f.available).map((f) => ({ key: f.key, enabled: draft.forms[f.key] ?? f.enabled })),
    };
    if (!s.siteKeyLocked) input.siteKey = draft.siteKey.trim();
    if (!s.secretLocked && draft.secret.trim()) input.secret = draft.secret.trim();
    return input;
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ input: payload() });
  };

  const load = (key: string, version: FlxRecaptchaVersion): Promise<Grecaptcha> =>
    new Promise((resolve, reject) => {
      const w = window as GoogleWindow;
      const ready = () => w.grecaptcha?.ready(() => resolve(w.grecaptcha as Grecaptcha));
      if (loaded.current) return loaded.current.key === key && loaded.current.version === version ? ready() : reject(new Error('reload'));
      loaded.current = { key, version };
      w.flxrcAdminOnload = ready;
      const el = document.createElement('script');
      el.src = `${apiHost}/recaptcha/api.js?render=${version === 'V3' ? encodeURIComponent(key) : 'explicit'}&onload=flxrcAdminOnload&hl=${encodeURIComponent(i18n.language.slice(0, 2))}`;
      el.async = true;
      el.onerror = () => {
        loaded.current = null;
        reject(new Error('load'));
      };
      document.head.appendChild(el);
      setTimeout(() => !w.grecaptcha && reject(new Error('load')), 15000);
    });

  const send = (token: string) => {
    setSay({ kind: 'busy', text: t('Verifying with Google…') });
    keysTest.mutate(
      { input: { version: draft.version, siteKey: keyOf(), secret: draft.secret.trim(), token } },
      {
        onSuccess: (r) => {
          const p = r.flxRecaptchaKeysTest;
          setTesting(false);
          if (!p || p.errors.length || !p.result) return setSay({ kind: 'bad', text: p?.errors[0]?.message ?? t('Something went wrong. Please try again.') });
          if (!p.result.ok) return setSay({ kind: 'bad', text: p.result.message });
          put(p.settings, p.forms, p.status);
          setDirty(false);
          setDraft(null);
          setSay({ kind: 'ok', text: `${p.result.message} ${t('Keys saved; protection is on.')}` });
        },
        onError: () => {
          setTesting(false);
          setSay({ kind: 'bad', text: t('Something went wrong. Please try again.') });
        },
      },
    );
  };

  const runTest = async () => {
    const key = keyOf();
    if (!key) return setSay({ kind: 'bad', text: t('Enter the site key first.') });
    if (!s.secretSaved && !draft.secret.trim()) return setSay({ kind: 'bad', text: t('Enter the secret key.') });
    setTesting(true);
    setSay({ kind: 'busy', text: t('Loading Google reCAPTCHA…') });
    try {
      const g = await load(key, draft.version);
      if (draft.version === 'V3') {
        await sleep(0);
        send(await g.execute(key, { action: 'flx_test' }));
        return;
      }
      const target = box.current;
      if (!target) throw new Error('load');
      target.innerHTML = '<div></div>';
      setSay({ kind: '', text: t('Tick the box; the test continues on its own once it is ticked.') });
      const dark = document.documentElement.classList.contains('flxa-dark') || document.querySelector('.flux-root')?.getAttribute('data-theme') === 'dark';
      g.render(target.firstElementChild as HTMLElement, {
        sitekey: key,
        theme: dark ? 'dark' : 'light',
        callback: send,
        'error-callback': () => {
          setTesting(false);
          setSay({ kind: 'bad', text: t('Google reCAPTCHA could not be loaded. Check the site key and the domain; if Google is unreachable, try the "recaptcha.net" option.') });
        },
      });
    } catch (e) {
      if (e instanceof Error && e.message === 'reload') {
        // Google's script was loaded with another key or type: save the settings, then reload; the test starts again by itself.
        setSay({ kind: 'busy', text: t('The site key changed; reloading the page to test with the new key…') });
        save.mutate(
          { input: payload() },
          {
            onSuccess: () => {
              try {
                sessionStorage.setItem(AUTOTEST, '1');
              } catch {
                /* the test just does not start by itself */
              }
              reloading.current = true;
              window.location.reload();
            },
          },
        );
        return;
      }
      setTesting(false);
      setSay({ kind: 'bad', text: t('Google reCAPTCHA could not be loaded. Check the site key and the domain; if Google is unreachable, try the "recaptcha.net" option.') });
    }
  };

  run.current = () => void runTest();

  const lastError = st.lastError;
  const n = (v: number) => v.toLocaleString(i18n.language);
  const state =
    st.state === 'OFF'
      ? { value: t('Off'), tone: 'danger' as const, note: 'FLXRC_DISABLE' }
      : st.state === 'ON'
        ? { value: t('On'), tone: 'success' as const, note: st.version === 'V3' ? t('v3 · invisible') : t('v2 · checkbox') }
        : { value: t('Awaiting test'), tone: 'warning' as const, note: t('Test your keys') };

  return (
    <Screen
      className="flxrc-app flxpp-app flx-reui"
      width="md"
      icon={host.appIcon}
      title={t('reCAPTCHA')}
      subtitle={t('Protects login, registration, comments, checkout, donations and form submissions from bots with Google reCAPTCHA. Choose below which forms to protect.')}
      notice={<NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />}
    >
      {st.state === 'OFF' ? (
        <Callout>
          <strong>{t('Protection is turned off by the recovery constant.')}</strong> {t('Remove the FLXRC_DISABLE line from wp-config.php to turn protection back on.')}
        </Callout>
      ) : (
        st.state === 'AWAITING_TEST' && (
          <Callout kind="info">
            <strong>{t('Protection is not running yet.')}</strong> {t('Enter your keys and press "Test". No form is checked until the test passes, so a wrong key can never lock you out of the login screen.')}
          </Callout>
        )
      )}
      {lastError && (
        <Callout>
          <strong>{lastError.kind === 'CONFIG' ? t('Google rejected the secret key') : t('Google could not be reached')}</strong> ({lastError.time.label}): <code className="flxpp-code">{lastError.reason}</code>{' '}
          {lastError.letPass ? t('Submissions were let through without a check at that time.') : t('Submissions were blocked at that time.')}
        </Callout>
      )}

      <StatGroup>
        <Stat icon={<ShieldCheck aria-hidden="true" />} label={t('Protection')} value={state.value} note={state.note} tone={state.tone} />
        <Stat icon={<ListChecks aria-hidden="true" />} label={t('Protected forms')} value={t('%1$s / %2$s', n(st.formsOn), n(st.formsAvailable))} note={t('forms of installed plugins')} />
        <Stat icon={<User aria-hidden="true" />} label={t('Passed')} value={n(st.passed)} note={t('last 30 days')} />
        <Stat icon={<Bot aria-hidden="true" />} label={t('Blocked')} value={n(st.blocked)} note={t('last 30 days')} tone={st.blocked ? 'warning' : 'default'} />
      </StatGroup>

      <form className="flxrc-grid" onSubmit={submit}>
        <Section
          id="flxrc-keys"
          icon={<KeyRound aria-hidden="true" />}
          title={t('Keys')}
          actions={
            <Badge variant={s.keysVerified ? 'success-light' : 'warning-light'} radius="full">
              {s.keysVerified && <CheckIcon aria-hidden="true" />}
              {s.keysVerified ? t('Tested') : t('Not tested')}
            </Badge>
          }
        >
          <p className="flxpp-note">
            <Linked
              text={t('Get your keys <a>from the Google reCAPTCHA console</a>: choose the reCAPTCHA type and add your domain. The site key and the secret key must belong to the same entry.')}
              href="https://www.google.com/recaptcha/admin/create"
            />
          </p>
          <Field label={t('reCAPTCHA type')} group>
            <Check radio name="version" value="V3" checked={draft.version === 'V3'} onChange={() => edit({ version: 'V3' })} note={t('Visitors are never asked anything; Google returns a score from 0 to 1. Recommended.')}>
              {t('v3 · Invisible')}
            </Check>
            <Check radio name="version" value="V2" checked={draft.version === 'V2'} onChange={() => edit({ version: 'V2' })} note={t('A checkbox appears on the form; suspicious visitors get an image challenge.')}>
              {t('v2 · "I\'m not a robot"')}
            </Check>
          </Field>
          <Field label={t('Site key')}>
            <Input
              className="flxpp-mono"
              value={s.siteKeyLocked ? '' : draft.siteKey}
              placeholder={s.siteKeyLocked ? 'FLXRC_SITE_KEY' : ''}
              disabled={s.siteKeyLocked}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => edit({ siteKey: e.target.value })}
            />
          </Field>
          <Field label={t('Secret key')} help={t('Entered once, stored encrypted and never shown again.')}>
            <Input
              type="password"
              value={draft.secret}
              disabled={s.secretLocked}
              autoComplete="new-password"
              spellCheck={false}
              placeholder={s.secretSaved ? t('Saved (%s). Type to replace it.', s.secretHint) : t('Paste the secret key')}
              onChange={(e) => edit({ secret: e.target.value })}
            />
          </Field>
          {(s.siteKeyLocked || s.secretLocked) && <p className="flxpp-note">{t('One of the keys comes from a wp-config.php constant (FLXRC_SITE_KEY / FLXRC_SECRET_KEY); the value in this panel is not used.')}</p>}
          <div className="flxrc-test">
            <Button type="button" variant="outline" disabled={testing || keysTest.isPending} onClick={() => void runTest()}>
              <Play aria-hidden="true" />
              {t('Test and save')}
            </Button>
            <p className="flxpp-note">{t('Runs a real check with Google; if it passes, the keys are saved and protection turns on.')}</p>
            <div className="flxrc-test__box" ref={box} hidden={draft.version !== 'V2' || !testing} />
            {say.text && (
              <Alert variant={say.kind === 'ok' ? 'success' : say.kind === 'bad' ? 'destructive' : 'default'} role="status">
                <AlertDescription>{say.text}</AlertDescription>
              </Alert>
            )}
          </div>
          {st.lastTest && <p className="flxpp-note">{t('Last test: %1$s · %2$s', st.lastTest.time.label, st.lastTest.message)}</p>}
        </Section>

        <Section id="flxrc-forms" icon={<ListChecks aria-hidden="true" />} title={t('Protected forms')} actions={<span className="flxpp-note">{t('Last 30 days: passed / blocked')}</span>}>
          {GROUPS.map((g) => {
            const rows = d.flxRecaptchaForms.filter((f) => f.group === g);
            if (!rows.length) return null;
            return (
              <div key={g} className="flxrc-group">
                <h3 className="flxpp-sub">{rows[0]?.groupLabel}</h3>
                <ul className="flxpp-list">
                  {rows.map((f) => (
                    <FormRow key={f.key} f={f} on={draft.forms[f.key] ?? f.enabled} t={t} lang={i18n.language} onToggle={(on) => edit({ forms: { ...draft.forms, [f.key]: on } })} />
                  ))}
                </ul>
              </div>
            );
          })}
          {s.formsOverlap && <p className="flxpp-note">{t('If a form has its own reCAPTCHA option turned on in Flux Forms, turn it off; two checks on one page conflict.')}</p>}
        </Section>

        <Section id="flxrc-settings" className="is-wide" icon={<SlidersHorizontal aria-hidden="true" />} title={t('Settings')}>
          {draft.version === 'V3' && (
            <Field
              layout="row"
              label={t('Bot threshold (v3)')}
              aside={<output className="flxrc-num">{draft.threshold.toLocaleString(i18n.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</output>}
              help={t('Submissions scoring below this are blocked. 0.5 suits most sites; lower it if real people get stuck.')}
            >
              <input type="range" className="flxrc-range" min={0.1} max={0.9} step={0.1} value={draft.threshold} onChange={(e) => edit({ threshold: Number(e.target.value) })} />
            </Field>
          )}
          {draft.version === 'V2' && (
            <>
              <Field layout="row" label={t('Checkbox theme (v2)')}>
                <SelectField className="flxpp-medium" value={draft.v2Theme} onValueChange={(v) => edit({ v2Theme: v as FlxRecaptchaTheme })}>
                  <SelectOption value="AUTO">{t("Automatic (follows the site's dark mode)")}</SelectOption>
                  <SelectOption value="LIGHT">{t('Light')}</SelectOption>
                  <SelectOption value="DARK">{t('Dark')}</SelectOption>
                </SelectField>
              </Field>
              <Field layout="row" label={t('Checkbox size (v2)')} group>
                <Segmented
                  aria-label={t('Checkbox size (v2)')}
                  value={draft.v2Size}
                  onValueChange={(v) => edit({ v2Size: v })}
                  options={[
                    { value: 'NORMAL', label: t('Normal') },
                    { value: 'COMPACT', label: t('Compact') },
                  ]}
                />
              </Field>
            </>
          )}
          <Field layout="row" label={t('Google host')} group help={t('Use recaptcha.net on networks where google.com is blocked.')}>
            <Segmented
              aria-label={t('Google host')}
              value={draft.domain}
              onValueChange={(v) => edit({ domain: v })}
              options={[
                { value: 'GOOGLE', label: 'www.google.com' },
                { value: 'RECAPTCHA', label: 'www.recaptcha.net' },
              ]}
            />
          </Field>
          <Field layout="row" label={t('Protection')} group>
            <Check
              checked={draft.skipLoggedIn}
              onChange={(v) => edit({ skipLoggedIn: v })}
              note={t('Members are not checked on comments, checkout, donations and forms. Login and registration forms are always protected.')}
            >
              {t('Skip signed-in users')}
            </Check>
            <Check checked={draft.failOpen} onChange={(v) => edit({ failOpen: v })} note={t('Recommended. When off, no protected form can be sent during a Google outage (admin login included).')}>
              {t('Let submissions through if Google is unreachable')}
            </Check>
            {draft.version === 'V3' && (
              <Check checked={draft.hideBadge} onChange={(v) => edit({ hideBadge: v })} note={t('The reCAPTCHA badge in the bottom corner is hidden; the notice Google requires is added under protected forms.')}>
                {t('Hide the v3 badge')}
              </Check>
            )}
          </Field>
          <Field
            layout="row"
            label={t('IP addresses that skip the check')}
            help={t('One IP or range (CIDR) per line. For your office, tests and monitoring services. Your current IP address: %s', s.currentIp ?? '?')}
          >
            <Textarea className="flxpp-mono" rows={3} placeholder={'203.0.113.7\n198.51.100.0/24'} value={draft.allowIps} onChange={(e) => edit({ allowIps: e.target.value })} />
          </Field>
          <p className="flxpp-note">{t("If you get locked out of the login screen, add define( 'FLXRC_DISABLE', true ); to wp-config.php; protection turns off completely.")}</p>
        </Section>
        <SaveBar className="is-wide" label={t('Save settings')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
      </form>
    </Screen>
  );
}

function FormRow({ f, on, t, lang, onToggle }: { f: Form; on: boolean; t: Translate; lang: string; onToggle: (on: boolean) => void }) {
  return (
    <li>
      <div className="is-main">
        <span className="flxpp-row">
          <strong>{f.label}</strong>
          {!f.available && <Badge variant="secondary">{t('not installed')}</Badge>}
        </span>
        <span className="flxpp-note">{f.description}</span>
      </div>
      <span className="flxrc-num" title={t('Last 30 days: passed / blocked')}>
        <span className="is-ok">{f.passed.toLocaleString(lang)}</span> / <span className={f.blocked ? 'is-bad' : undefined}>{f.blocked.toLocaleString(lang)}</span>
      </span>
      <Check switch aria-label={f.label} checked={on} disabled={!f.available} onChange={onToggle} />
    </li>
  );
}

/** A translated sentence with one <a>…</a> link to another site. */
function Linked({ text, href }: { text: string; href: string }) {
  const m = /^(.*)<a>(.*)<\/a>(.*)$/s.exec(text);
  // A translation without the link markup is shown as text; React escapes it, nothing is parsed as HTML.
  if (!m) return <>{text.split('<a>').join('').split('</a>').join('')}</>;
  return (
    <>
      {m[1]}
      <a href={href} target="_blank" rel="noopener">
        {m[2]} <ExternalLink size={12} aria-hidden="true" />
      </a>
      {m[3]}
    </>
  );
}
