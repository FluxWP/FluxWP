// Flux Headless. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write goes through
// the Flux Headless GraphQL operations (plugins/flx-headless/graphql/operations).
// Front ends (one WordPress, many headless sites), what WordPress does with its own pages, the connection
// details a developer needs, and the revalidate webhook log. Webhook secrets are write-only.
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Clock, Code, Globe, House, ListOrdered, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxHeadlessFrontendDelete,
  FlxHeadlessFrontendSave,
  FlxHeadlessLogClear,
  FlxHeadlessRevalidateAll,
  FlxHeadlessRevalidateTest,
  FlxHeadlessScreen,
  FlxHeadlessWpFrontSet,
} from '@fluxwp/graphql/operations';
import type { FlxHeadlessFrontendSaveInput, FlxHeadlessScreenQuery, FlxHeadlessWpFront } from '@fluxwp/graphql/types';
import { Check, Loading, Screen } from '@fluxwp/ui';
import { Badge, Button, DialogFooter, Field, Input, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Callout, ConfirmDialog, NoticeBar, PanelDialog, Section, type PanelNotice } from '../panelParts';
import { translator, type Translate } from './i18n';
import './headless.css';

type Settings = FlxHeadlessScreenQuery['flxHeadlessSettings'];
type Frontend = Settings['frontends'][number];
type Delivery = Settings['deliveries'][number];
type UserError = { field?: string | null; message: string };

interface Draft {
  id: string;
  name: string;
  url: string;
  languages: string[];
  enabled: boolean;
  isDefault: boolean;
  revalidateUrl: string;
  secret: string;
  clearSecret: boolean;
  previewPath: string;
  /** The webhook address follows the address until someone edits it. */
  autoHook: boolean;
}

/** 48 random hex characters from the browser's crypto (never sent anywhere until saved). */
const newSecret = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Default webhook address of a front end: <address>/api/revalidate (the demo's route; any framework can use it). */
const hookOf = (url: string) => {
  const u = url.trim().replace(/\/+$/, '');
  return /^https?:\/\/[^/]+/i.test(u) ? `${u}/api/revalidate` : '';
};

/**
 * A new front end needs only a name and an address: the webhook address follows the address,
 * the preview path is /api/preview and a secret is generated. All three can be changed under "Advanced".
 */
const draftOf = (f: Frontend | null, first: boolean): Draft => ({
  id: f?.id ?? '',
  name: f?.name ?? '',
  url: f?.url ?? '',
  languages: f?.languages ?? [],
  enabled: f?.enabled ?? true,
  isDefault: f?.isDefault ?? first,
  revalidateUrl: f?.revalidateUrl ?? '',
  secret: f ? '' : newSecret(),
  clearSecret: false,
  previewPath: f ? (f.previewPath ?? '') : '/api/preview',
  autoHook: !f || (f.revalidateUrl !== '' && f.revalidateUrl === hookOf(f.url)),
});

/** Environment of a front end: the WordPress address and the connection key (plus the endpoint when it is not /graphql). */
const envLines = (cmsUrl: string, graphqlUrl: string, key: string) =>
  [`FLUX_WP_URL=${cmsUrl}`, `FLUX_KEY=${key}`, ...(graphqlUrl === `${cmsUrl}/graphql` ? [] : [`FLUX_GRAPHQL_URL=${graphqlUrl}`])].join('\n');

const copy = (text: string) => {
  try {
    void navigator.clipboard?.writeText(text);
  } catch {
    /* clipboard blocked: the value stays selectable on screen */
  }
};

export function HeadlessScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Headless />
    </FlxGraphQLProvider>
  );
}

function Headless() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t, tn } = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxHeadlessScreen, {});
  const [notice, setNotice] = useState<PanelNotice | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<UserError[]>([]);
  const [removing, setRemoving] = useState<Frontend | null>(null);
  const [testing, setTesting] = useState('');
  // Shown once after a save with a new secret: the two lines the front end needs.
  const [connect, setConnect] = useState<{ name: string; key: string } | null>(null);

  const put = (s: Settings) => qc.setQueryData<FlxHeadlessScreenQuery>(flxQueryKey(scope, FlxHeadlessScreen, {}), { flxHeadlessSettings: s });
  const fail = (e: unknown) => setNotice({ kind: 'error', text: e instanceof Error && e.message ? e.message : t('The action could not be completed.') });
  const done = (p: { settings: Settings; errors: UserError[] } | null | undefined, ok: string) => {
    if (!p) return fail(null);
    if (p.errors.length) {
      setNotice({ kind: 'error', text: p.errors.map((e) => e.message).join(' ') });
      return false;
    }
    put(p.settings);
    setNotice({ kind: 'success', text: ok });
    return true;
  };

  const save = useFlxMutation(FlxHeadlessFrontendSave, {
    onSuccess: (r, vars) => {
      const p = r.flxHeadlessFrontendSave;
      if (!p) return fail(null);
      if (p.errors.length) return setErrors(p.errors);
      put(p.settings);
      setEditing(null);
      setErrors([]);
      setNotice({ kind: 'success', text: t('Saved.') });
      const secret = vars.input.secret;
      if (p.frontend && secret && secret !== '__clear__') setConnect({ name: p.frontend.name, key: `${p.frontend.id}.${secret}` });
    },
    onError: fail,
  });
  const remove = useFlxMutation(FlxHeadlessFrontendDelete, {
    onSuccess: (r) => {
      setRemoving(null);
      done(r.flxHeadlessFrontendDelete, t('Front end removed.'));
    },
    onError: fail,
  });
  const mode = useFlxMutation(FlxHeadlessWpFrontSet, { onSuccess: (r) => done(r.flxHeadlessWpFrontSet, t('Saved.')), onError: fail });
  const test = useFlxMutation(FlxHeadlessRevalidateTest, {
    onSuccess: (r) => {
      setTesting('');
      const p = r.flxHeadlessRevalidateTest;
      if (!p) return fail(null);
      if (p.errors.length) return setNotice({ kind: 'error', text: p.errors.map((e) => e.message).join(' ') });
      put(p.settings);
      setNotice(p.delivery?.ok ? { kind: 'success', text: t('Webhook works: %s', p.delivery.message) } : { kind: 'error', text: p.delivery?.message ?? t('The action could not be completed.') });
    },
    onError: (e) => {
      setTesting('');
      fail(e);
    },
  });
  const all = useFlxMutation(FlxHeadlessRevalidateAll, { onSuccess: (r) => done(r.flxHeadlessRevalidateAll, t('Every front end was asked to refresh all pages.')), onError: fail });
  const clear = useFlxMutation(FlxHeadlessLogClear, { onSuccess: (r) => done(r.flxHeadlessLogClear, t('Log cleared.')), onError: fail });

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <div className="flxhl-app flxpp-app flx-reui"><Callout kind="error">{q.error?.message || t('The action could not be completed.')}</Callout></div>;

  const s = q.data.flxHeadlessSettings;
  const active = s.frontends.filter((f) => f.enabled);
  const hooked = active.filter((f) => f.revalidateUrl && f.secretSet);
  const last = s.deliveries[0];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const input: FlxHeadlessFrontendSaveInput = {
      name: editing.name.trim(),
      url: editing.url.trim(),
      languages: editing.languages,
      enabled: editing.enabled,
      isDefault: editing.isDefault,
      revalidateUrl: editing.revalidateUrl.trim(),
      previewPath: editing.previewPath.trim(),
    };
    if (editing.id) input.id = editing.id;
    if (editing.clearSecret) input.secret = '__clear__';
    else if (editing.secret.trim()) input.secret = editing.secret.trim();
    save.mutate({ input });
  };

  const openForm = (d: Draft) => {
    setErrors([]);
    setEditing(d);
  };

  return (
    <Screen
      className="flxhl-app flxpp-app flx-reui"
      icon={host.appIcon}
      title={t('Headless')}
      subtitle={t('Serve this site to one or more headless front ends (Next.js, Nuxt, Astro or any framework) over GraphQL. Each front end gets its own address, languages and revalidate webhook; content changes reach them within seconds.')}
      actions={
        <Button type="button" onClick={() => openForm(draftOf(null, s.frontends.length === 0))}>
          <Plus aria-hidden="true" />
          {t('Add front end')}
        </Button>
      }
      notice={<NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />}
    >
      <StatGroup>
        <Stat icon={<Globe aria-hidden="true" />} label={t('Front ends')} value={String(active.length)} note={tn('%d added', '%d added', s.frontends.length, s.frontends.length)} tone={active.length ? 'default' : 'warning'} />
        <Stat
          icon={<RefreshCw aria-hidden="true" />}
          label={t('Webhooks')}
          value={`${hooked.length} / ${active.length}`}
          note={t('front ends refresh on change')}
          tone={hooked.length < active.length ? 'warning' : 'default'}
        />
        <Stat
          icon={<Clock aria-hidden="true" />}
          label={t('Last call')}
          value={last ? (last.ok ? t('Delivered') : t('Failed')) : t('None yet')}
          note={last ? `${last.frontendName} · ${last.time.label}` : t('sent when content changes')}
          tone={last ? (last.ok ? 'success' : 'danger') : 'default'}
        />
        <Stat icon={<ShieldCheck aria-hidden="true" />} label={t('Queries')} value={s.persistedOnly ? t('Registered only') : t('Open')} note={t('Flux GraphQL query mode')} />
      </StatGroup>

      {!active.length && (
        <Callout kind="info">
          <strong>{t('No front end yet.')}</strong> {t('Add the address of your headless site. Its origin is allowed to call GraphQL from the browser, links and canonical addresses point at it, and it can receive a signed webhook when content changes.')}
        </Callout>
      )}

      <div className="flxhl-grid">
        <Section
          icon={<Globe aria-hidden="true" />}
          title={t('Front ends')}
          actions={
            active.length > 0 && (
              <Button type="button" variant="outline" size="sm" disabled={all.isPending || !hooked.length} onClick={() => all.mutate({})}>
                <RefreshCw aria-hidden="true" />
                {t('Refresh all front ends')}
              </Button>
            )
          }
        >
          {s.frontends.length === 0 ? (
            <p className="flxpp-note">{t('Front ends you add are listed here.')}</p>
          ) : (
            <ul className="flxpp-list">
              {s.frontends.map((f) => (
                <FrontendRow key={f.id} f={f} t={t} testing={testing} onTest={() => { setTesting(f.id); test.mutate({ id: f.id }); }} onEdit={() => openForm(draftOf(f, false))} onRemove={() => setRemoving(f)} />
              ))}
            </ul>
          )}
        </Section>

        <Section icon={<House aria-hidden="true" />} title={t('WordPress pages')}>
          <p className="flxpp-note">{t('What visitors and search engines get when they open this WordPress address directly.')}</p>
          <div className="flxhl-choice" role="radiogroup" aria-label={t('WordPress pages')}>
            {(
              [
                ['KEEP', t('Keep showing them'), t('Both sites stay open. Good while the front end is being built.')],
                ['NOINDEX', t('Show, but hide from search'), t('Pages stay open with noindex and a canonical link to the front end, so search engines index only the front end.')],
                ['REDIRECT', t('Send visitors to the front end'), t('301 to the same address on the default front end. Cart, checkout, account, previews and editors stay on WordPress.')],
              ] as const
            ).map(([v, label, help]) => (
              <Check key={v} radio name="flxhl-wpfront" value={v} checked={s.wpFront === v} disabled={mode.isPending || (v !== 'KEEP' && !active.length)} note={help} onChange={() => mode.mutate({ mode: v as FlxHeadlessWpFront })}>
                {label}
              </Check>
            ))}
          </div>
        </Section>
      </div>

      <Section
        icon={<Code aria-hidden="true" />}
        title={t('Connection details')}
        actions={
          <Button asChild variant="outline" size="sm">
            <a href={s.graphqlSettingsUrl}>{t('Flux GraphQL settings')}</a>
          </Button>
        }
      >
        <Field layout="row" label={t('GraphQL address')} group>
          <Copyable value={s.graphqlUrl} t={t} />
        </Field>
        <Field layout="row" label={t('Allowed browser origins (CORS)')} group help={t('This site, the Flux GraphQL list and every enabled front end. Add other origins in Flux GraphQL settings.')}>
          <ul className="flxpp-row flxhl-chips">
            {s.corsOrigins.map((o) => (
              <li key={o}>
                <code className="flxpp-code">{o}</code>
              </li>
            ))}
          </ul>
        </Field>
        {active[0] && (
          <Field
            layout="row"
            label={t('Environment of the front end')}
            group
            help={t('The connection key is the front end id and its secret. It signs webhook calls, preview links and draft requests, so previews need no application password. To get a new key, generate a secret and save. The integration guide is in docs/flx-headless/.')}
          >
            <pre className="flxpp-code">{envLines(s.cmsUrl, s.graphqlUrl, `${(active.find((f) => f.isDefault) ?? active[0]).id}.${t('<the secret you saved>')}`)}</pre>
          </Field>
        )}
      </Section>

      <Section
        icon={<ListOrdered aria-hidden="true" />}
        title={t('Webhook calls')}
        actions={
          s.deliveries.length > 0 && (
            <Button type="button" variant="outline" size="sm" disabled={clear.isPending} onClick={() => clear.mutate({})}>
              {t('Clear log')}
            </Button>
          )
        }
      >
        {s.deliveries.length === 0 ? (
          <p className="flxpp-note">{t('Calls are listed here once content changes or you test a webhook.')}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Time')}</TableHead>
                <TableHead>{t('Front end')}</TableHead>
                <TableHead>{t('Event')}</TableHead>
                <TableHead>{t('Tags')}</TableHead>
                <TableHead>{t('Result')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {s.deliveries.map((d, i) => (
                <DeliveryRow key={i} d={d} t={t} />
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      {editing && (
        <PanelDialog title={editing.id ? t('Edit front end') : t('Add front end')} wide onClose={() => setEditing(null)}>
          <FrontendForm draft={editing} errors={errors} langs={s.languagesActive ? s.languages : []} busy={save.isPending} saved={s.frontends.find((f) => f.id === editing.id) ?? null} t={t} onChange={(p) => setEditing((o) => (o ? { ...o, ...p } : o))} onSubmit={submit} onCancel={() => setEditing(null)} />
        </PanelDialog>
      )}
      {connect && (
        <PanelDialog
          title={t('Connect "%s"', connect.name)}
          text={t('Put these two lines in the environment variables of the front end (for example .env.local, or the host\'s settings). The key holds the secret, so it is shown only now.')}
          onClose={() => setConnect(null)}
        >
          <pre className="flxpp-code">{envLines(s.cmsUrl, s.graphqlUrl, connect.key)}</pre>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => copy(envLines(s.cmsUrl, s.graphqlUrl, connect.key))}>
              {t('Copy')}
            </Button>
            <Button type="button" onClick={() => setConnect(null)}>
              {t('Done')}
            </Button>
          </DialogFooter>
        </PanelDialog>
      )}
      {removing && (
        <ConfirmDialog
          confirm={{
            title: t('Remove front end?'),
            text: t('"%s" stops receiving webhook calls and its origin can no longer call GraphQL from the browser. Its secret is deleted.', removing.name),
            action: t('Remove'),
            run: () => remove.mutate({ id: removing.id }),
          }}
          busy={remove.isPending}
          onClose={() => setRemoving(null)}
          cancelLabel={t('Cancel')}
        />
      )}
    </Screen>
  );
}

function FrontendRow({ f, testing, t, onTest, onEdit, onRemove }: { f: Frontend; testing: string; t: Translate; onTest: () => void; onEdit: () => void; onRemove: () => void }) {
  const hook = !!f.revalidateUrl && f.secretSet;
  return (
    <li>
      <div className="is-main">
        <span className="flxpp-row">
          <strong>{f.name}</strong>
          {f.isDefault && <Badge variant="success-light">{t('Default')}</Badge>}
          {!f.enabled && <Badge variant="secondary">{t('Off')}</Badge>}
          <Badge variant="outline" className="flxpp-mono">
            {f.id}
          </Badge>
        </span>
        <a href={f.url} target="_blank" rel="noreferrer">
          {f.url}
        </a>
        <span className="flxpp-note">
          {[f.languages.length ? t('Languages: %s', f.languages.join(', ')) : t('Every language'), hook ? t('Webhook on') : t('No webhook'), ...(f.previewPath ? [t('Previews on the front end')] : [])].join(' · ')}
        </span>
      </div>
      <div className="flxpp-row">
        {hook && (
          <Button type="button" variant="outline" size="sm" disabled={testing !== ''} onClick={onTest}>
            {testing === f.id ? t('Testing…') : t('Test webhook')}
          </Button>
        )}
        <Button type="button" variant="outline" size="sm" onClick={onEdit}>
          {t('Edit')}
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Remove %s', f.name)} title={t('Remove %s', f.name)} onClick={onRemove}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

function FrontendForm({ draft, errors, langs, busy, saved, t, onChange, onSubmit, onCancel }: {
  draft: Draft;
  errors: UserError[];
  langs: Settings['languages'];
  busy: boolean;
  saved: Frontend | null;
  t: Translate;
  onChange: (p: Partial<Draft>) => void;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
}) {
  const err = (field: string) => errors.find((e) => e.field === field)?.message;
  const general = errors.filter((e) => !e.field || !['name', 'url', 'languages', 'revalidateUrl', 'secret', 'previewPath'].includes(e.field));
  const advErr = ['revalidateUrl', 'secret', 'previewPath'].some((f) => err(f));
  return (
    <form className="flxpp-stack" onSubmit={onSubmit}>
      {general.map((e, i) => (
        <Callout key={i} kind="error">
          {e.message}
        </Callout>
      ))}
      <div className="flxhl-two">
        <Field label={t('Name')} error={err('name')}>
          <Input value={draft.name} onChange={(e) => onChange({ name: e.target.value })} placeholder={t('Main site')} required />
        </Field>
        <Field label={t('Address')} error={err('url')} help={t('Where visitors open the front end. WordPress usually moves to another address, e.g. cms.example.com.')}>
          <Input
            type="url"
            value={draft.url}
            onChange={(e) => {
              const url = e.target.value;
              onChange(draft.autoHook ? { url, revalidateUrl: hookOf(url) } : { url });
            }}
            placeholder="https://www.example.com"
            required
          />
        </Field>
      </div>
      {langs.length > 0 && (
        <Field label={t('Languages')} group error={err('languages')} help={t('None selected: the front end serves every language.')}>
          <div className="flxpp-row flxhl-langs">
            {langs.map((l) => (
              <Check key={l.code} checked={draft.languages.includes(l.code)} onChange={(on) => onChange({ languages: on ? [...draft.languages, l.code] : draft.languages.filter((c) => c !== l.code) })}>
                {l.name} <code className="flxpp-code">{l.code}</code>
              </Check>
            ))}
          </div>
        </Field>
      )}
      <div className="flxhl-two">
        <Check switch checked={draft.enabled} onChange={(v) => onChange({ enabled: v })} note={t('Off: no CORS, links or webhook for it.')}>
          {t('In use')}
        </Check>
        <Check switch checked={draft.isDefault} onChange={(v) => onChange({ isDefault: v })} note={t('Answers requests that name no front end; previews and redirects go here.')}>
          {t('Default front end')}
        </Check>
      </div>
      <details className="flxhl-adv" open={advErr}>
        <summary>{t('Advanced')}</summary>
        <div className="flxpp-stack">
          <p className="flxpp-note">{t('Filled in for you. Change them only if your front end uses other routes.')}</p>
          <Field label={t('Webhook address')} error={err('revalidateUrl')} help={t('Receives a signed POST with the cache tags when content changes. Empty: no webhook.')}>
            <Input type="url" value={draft.revalidateUrl} onChange={(e) => onChange({ revalidateUrl: e.target.value, autoHook: false })} placeholder="https://www.example.com/api/revalidate" />
          </Field>
          <Field
            label={t('Secret')}
            group
            error={err('secret')}
            help={draft.secret ? t('After saving you get the connection key for the front end; the secret is stored encrypted and never shown again.') : t('Signs every call (HMAC-SHA256) and preview links.')}
          >
            <div className="flxpp-row">
              <Input
                className="is-grow flxpp-mono"
                value={draft.clearSecret ? '' : draft.secret}
                disabled={draft.clearSecret}
                aria-label={t('Secret')}
                aria-invalid={err('secret') ? true : undefined}
                autoComplete="off"
                spellCheck={false}
                placeholder={saved?.secretSet ? t('Saved (%s). Type to replace it.', saved.secretHint) : t('At least 24 characters')}
                onChange={(e) => onChange({ secret: e.target.value })}
              />
              <Button type="button" variant="outline" onClick={() => onChange({ secret: newSecret(), clearSecret: false })}>
                {t('Generate')}
              </Button>
              {draft.secret && (
                <Button type="button" variant="outline" onClick={() => copy(draft.secret)}>
                  {t('Copy')}
                </Button>
              )}
            </div>
            {saved?.secretSet && (
              <Check checked={draft.clearSecret} onChange={(v) => onChange({ clearSecret: v, secret: '' })}>
                {t('Remove the saved secret')}
              </Check>
            )}
          </Field>
          <Field label={t('Preview path')} error={err('previewPath')} help={t('The editor\'s Preview button opens this path on the default front end with a signed link. Empty: previews stay on WordPress.')}>
            <Input value={draft.previewPath} onChange={(e) => onChange({ previewPath: e.target.value })} placeholder="/api/preview" />
          </Field>
        </div>
      </details>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('Cancel')}
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? t('Saving…') : t('Save')}
        </Button>
      </DialogFooter>
    </form>
  );
}

function DeliveryRow({ d, t }: { d: Delivery; t: Translate }) {
  const event = d.event === 'test' ? t('Test') : d.event === 'all' ? t('Refresh all') : t('Content changed');
  return (
    <TableRow>
      <TableCell className="flxhl-nowrap" title={d.time.iso}>
        {d.time.label}
      </TableCell>
      <TableCell>{d.frontendName}</TableCell>
      <TableCell className="flxhl-nowrap">{event}</TableCell>
      <TableCell className="flxhl-tags" title={[...d.tags, ...d.paths].join('\n')}>
        {d.tags.slice(0, 3).join(', ')}
        {d.tags.length > 3 ? ` +${d.tags.length - 3}` : ''}
      </TableCell>
      <TableCell className="flxhl-result">
        <Badge variant={d.ok ? 'success-light' : 'destructive-light'}>{d.status ? `HTTP ${d.status}` : d.ok ? t('Sent') : t('Failed')}</Badge>{' '}
        <span className="flxpp-note">
          {d.message} · {d.ms} ms
        </span>
      </TableCell>
    </TableRow>
  );
}

function Copyable({ value, t }: { value: string; t: Translate }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flxpp-row">
      <code className="flxpp-code">{value}</code>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          copy(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }}
      >
        {done ? t('Copied') : t('Copy')}
      </Button>
    </div>
  );
}
