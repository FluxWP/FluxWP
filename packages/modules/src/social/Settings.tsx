// Settings: general, app keys (secrets are write-only), automatic sharing, activity log.
import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxSocialAppUpdate, FlxSocialLog, FlxSocialSettings, FlxSocialSettingsUpdate, FlxSocialTickKeyReveal } from '@fluxwp/graphql/operations';
import type { FlxSocialSettingsQuery } from '@fluxwp/graphql/types';
import { Check as Tick, ChevronDown, Copy, ExternalLink, Eye, Globe, KeyRound, ListTree, Plus, RefreshCw, Settings, type LucideIcon } from 'lucide-react';
import { Check, Loading } from '@fluxwp/ui';
import { Badge, Button, Field, Input, Segmented, SelectField, SelectOption, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@fluxwp/ui/reui';
import { NetDot, errorText, payloadError, useSocial } from './common';
import { AccountPick } from './Composer';
import { Box, Note } from './parts';

type Data = FlxSocialSettingsQuery;
type AppRow = Data['flxSocialApps'][number];
const TABS = ['general', 'apps', 'networks', 'auto', 'log'] as const;
type Tab = (typeof TABS)[number];
const TAB_ICONS: Record<Tab, LucideIcon> = { general: Settings, apps: KeyRound, networks: Globe, auto: RefreshCw, log: ListTree };

export function SettingsPage({ tab }: { tab?: string | undefined }) {
  const s = useSocial();
  const { t } = s;
  const cur: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : 'general';
  const q = useFlxQuery(FlxSocialSettings, {});
  const labels: Record<Tab, string> = { general: t('General'), apps: t('Apps'), networks: t('Network settings'), auto: t('Automatic sharing'), log: t('Log') };
  return (
    <Tabs value={cur} onValueChange={(x) => s.go('settings', { tab: x })} className="flxsm-settings">
      <TabsList variant="line" className="flxsm-tabs" aria-label={t('Settings')}>
        {TABS.map((x) => {
          const Mark = TAB_ICONS[x];
          return (
            <TabsTrigger key={x} value={x}>
              <Mark aria-hidden="true" />
              {labels[x]}
            </TabsTrigger>
          );
        })}
      </TabsList>
      <TabsContent value={cur} className="flxsm-sbody">
        {q.isLoading ? (
          <Loading />
        ) : q.isError || !q.data ? (
          <Note kind="error">{errorText(q.error, t('Something went wrong.'))}</Note>
        ) : cur === 'general' ? (
          <General data={q.data} />
        ) : cur === 'apps' ? (
          <Apps apps={q.data.flxSocialApps} />
        ) : cur === 'networks' ? (
          <Networks data={q.data} />
        ) : cur === 'auto' ? (
          <Auto data={q.data} />
        ) : (
          <LogTab />
        )}
      </TabsContent>
    </Tabs>
  );
}

function useSaveSettings() {
  const s = useSocial();
  const { t } = s;
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  return useFlxMutation(FlxSocialSettingsUpdate, {
    onSuccess: (r) => {
      const err = payloadError(r.flxSocialSettingsUpdate?.errors);
      if (err) s.toast(err, 'error');
      else {
        s.toast(t('Settings saved.'));
        void qc.invalidateQueries({ queryKey: [scope, 'gql', 'FlxSocialSettings'] });
        s.reloadBoot();
      }
    },
    onError: (e) => s.toast(errorText(e, t('Something went wrong.')), 'error'),
  });
}

/** Card title with the marks of its networks. */
function NetTitle({ nets, children }: { nets: string[]; children: ReactNode }) {
  return (
    <span className="flxsm-nettitle">
      {nets.map((n) => (
        <NetDot key={n} provider={n} size={20} plain />
      ))}
      {children}
    </span>
  );
}

/** General: approval and signature (each change saves at once, like the classic screen) and the scheduler address. */
function General({ data }: { data: Data }) {
  const s = useSocial();
  const { t } = s;
  const d = data.flxSocialSettings;
  const [sig, setSig] = useState(d.signature);
  const save = useSaveSettings();
  return (
    <>
      <Box title={t('Approval and signature')}>
        <Check checked={d.approval} onChange={(v) => save.mutate({ input: { approval: v } })} note={t('Permissions come from Flux Roles: Social media: prepare / publish / manage posts.')}>
          {t('Posts of people who cannot publish wait for approval')}
        </Check>
        <Check checked={d.utm} onChange={(v) => save.mutate({ input: { utm: v } })} note={t('See how many visits each network brings in Analytics.')}>
          {t('Add UTM tags to site links (utm_source=network)')}
        </Check>
        <Field label={t('Ready signature (added with one click in the composer)')}>
          <Textarea rows={2} value={sig} onChange={(e) => setSig(e.target.value)} />
        </Field>
        <Button type="button" variant="outline" disabled={save.isPending} onClick={() => save.mutate({ input: { signature: sig } })}>
          <Tick /> {t('Save signature')}
        </Button>
      </Box>
      <TickBox maskedUrl={d.tickUrl} last={d.lastTick?.timestamp ?? 0} />
    </>
  );
}

/** Network settings: one card per network; each change saves at once. */
function Networks({ data }: { data: Data }) {
  const s = useSocial();
  const { t } = s;
  const d = data.flxSocialSettings;
  const save = useSaveSettings();
  const [lim, setLim] = useState(String(d.xMonthLimit));
  const [mv, setMv] = useState(d.metaVersion);
  return (
    <>
      <Box title={<NetTitle nets={['x']}>X (Twitter)</NetTitle>}>
        <Field label={t('API tier')} help={t('The free tier allows few posts a month and reads no metrics. Paid tiers (Basic/Pro or pay per use) bring metrics too.')}>
          <SelectField value={d.xTier} onValueChange={(v) => save.mutate({ input: { xTier: v } })}>
            {d.xTiers.map((x) => (
              <SelectOption key={x.id} value={x.id}>
                {x.name}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        <Check checked={d.xPremium} onChange={(v) => save.mutate({ input: { xPremium: v } })}>
          {t('X Premium account (long posts, 25,000 characters)')}
        </Check>
        <Field group label={t('Monthly post limit (0 = no limit)')} help={t('Sent this month: {n}. At the limit new X posts are refused (to stay within the tier quota).', { n: d.xMonth })}>
          <div className="flxsm-inline is-short">
            <Input type="number" min={0} value={lim} aria-label={t('Monthly post limit (0 = no limit)')} onChange={(e) => setLim(e.target.value)} />
            <Button type="button" variant="outline" onClick={() => save.mutate({ input: { xMonthLimit: Math.max(0, Number(lim) || 0) } })}>
              <Tick /> {t('Save')}
            </Button>
          </div>
        </Field>
      </Box>
      <Box title={<NetTitle nets={['tiktok']}>TikTok</NetTitle>}>
        <Field group label={t('Sharing mode')} help={t('Direct publishing needs your TikTok app to pass the audit; until then videos are visible only to you. Draft mode needs no audit.')}>
          <Segmented
            aria-label={t('Sharing mode')}
            className="flxsm-wrap"
            value={d.tiktokMode}
            onValueChange={(v) => save.mutate({ input: { tiktokMode: v } })}
            options={[
              { value: 'inbox', label: t('Draft (lands in the TikTok app inbox)') },
              { value: 'direct', label: t('Direct publish') },
            ]}
          />
        </Field>
      </Box>
      <Box title={<NetTitle nets={['pinterest']}>Pinterest</NetTitle>}>
        <Check checked={d.pinSandbox} onChange={(v) => save.mutate({ input: { pinSandbox: v } })} note={t('Turn on while your Pinterest app has no Standard access yet; pins are created only in the sandbox.')}>
          {t('Sandbox (trial access)')}
        </Check>
      </Box>
      <Box title={<NetTitle nets={['linkedin']}>LinkedIn</NetTitle>}>
        <Check checked={d.liOrg} onChange={(v) => save.mutate({ input: { liOrg: v } })} note={t('Needs Community Management API approval. Without it turn this off; only the personal profile connects.')}>
          {t('Also list the company pages I manage')}
        </Check>
      </Box>
      <Box title={<NetTitle nets={['facebook', 'instagram']}>Meta</NetTitle>}>
        <Field group label={t('Graph API version')} help={t('Meta retires old versions after two years; upgrade here when needed (e.g. v25.0).')}>
          <div className="flxsm-inline is-short">
            <Input type="text" value={mv} aria-label={t('Graph API version')} onChange={(e) => setMv(e.target.value)} />
            <Button type="button" variant="outline" onClick={() => save.mutate({ input: { metaVersion: mv.trim() } })}>
              <Tick /> {t('Save')}
            </Button>
          </div>
        </Field>
      </Box>
      <Box title={<NetTitle nets={['whatsapp']}>WhatsApp</NetTitle>}>
        {d.waChoices.length ? (
          <Field label={t('Evolution connection (Flux Mail)')}>
            <SelectField value={d.waConn} onValueChange={(v) => save.mutate({ input: { waConn: Number(v) } })}>
              <SelectOption value={0}>{t('Default connection')}</SelectOption>
              {d.waChoices.map((x) => (
                <SelectOption key={x.id} value={x.id}>
                  {x.name}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
        ) : (
          <p className="flxsm-muted">{t('No WhatsApp (Evolution) connection in Flux Mail; Flux Chat settings are used.')}</p>
        )}
      </Box>
    </>
  );
}

/** External scheduler address. The server only sends it masked; "Show" fetches it once, "New key" replaces it. */
function TickBox({ maskedUrl, last }: { maskedUrl: string; last: number }) {
  const s = useSocial();
  const { t } = s;
  const [url, setUrl] = useState('');
  const reveal = useFlxMutation(FlxSocialTickKeyReveal, {
    onSuccess: (r) => {
      const err = payloadError(r.flxSocialTickKeyReveal?.errors);
      if (err) s.toast(err, 'error');
      else setUrl(r.flxSocialTickKeyReveal?.url ?? '');
    },
    onError: (e) => s.toast(errorText(e, t('Something went wrong.')), 'error'),
  });
  return (
    <Box title={t('Scheduled posts')}>
      <p>
        {t(
          'Where WP-Cron is unreliable, scheduled posts need an outside trigger every minute. Create a job at cron-job.org (free) that calls this address every minute. The panel also triggers it while open and when a post is saved.',
        )}
      </p>
      <Field group label={t('Trigger address (keep it secret)')}>
        <div className="flxsm-inline">
          <Input type="text" readOnly value={url || maskedUrl} className="flxsm-mono" aria-label={t('Trigger address (keep it secret)')} onFocus={() => !url && !reveal.isPending && reveal.mutate({ input: {} })} />
          <Button
            type="button"
            variant="outline"
            disabled={reveal.isPending}
            onClick={() => {
              if (url) void navigator.clipboard?.writeText(url).then(() => s.toast(t('Copied.')));
              else reveal.mutate({ input: {} });
            }}
          >
            {url ? <Copy /> : <Eye />} {url ? t('Copy') : t('Show address')}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              s.confirm({
                title: t('Make a new key'),
                text: t('The old address stops working. Update your cron service afterwards.'),
                action: t('Make a new key'),
                danger: true,
                run: () => reveal.mutate({ input: { regenerate: true } }),
              })
            }
          >
            <RefreshCw /> {t('New key')}
          </Button>
        </div>
      </Field>
      <p className="flxsm-beat">
        <span>{t('External trigger')}</span>
        <Badge variant={last && last > Date.now() / 1000 - 600 ? 'success-light' : 'warning-light'} size="lg">
          {last ? s.fmt(last) : t('never')}
        </Badge>
      </p>
    </Box>
  );
}

function Apps({ apps }: { apps: AppRow[] }) {
  const { t } = useSocial();
  return (
    <div className="flxsm-apps">
      <p className="flxsm-lead">{t('Open your own developer app for each network and enter its keys here. Secret keys are stored encrypted and never shown again; type a new one to change it.')}</p>
      {apps.map((a) => (
        <AppCard key={a.id} app={a} />
      ))}
    </div>
  );
}

function AppCard({ app }: { app: AppRow }) {
  const s = useSocial();
  const { t } = s;
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const [vals, setVals] = useState<Record<string, string>>({});
  const save = useFlxMutation(FlxSocialAppUpdate, {
    onSuccess: (r) => {
      const err = payloadError(r.flxSocialAppUpdate?.errors);
      if (err) s.toast(err, 'error');
      else {
        s.toast(t('{name} keys saved.', { name: app.label }));
        setVals({});
        void qc.invalidateQueries({ queryKey: [scope, 'gql', 'FlxSocialSettings'] });
      }
    },
    onError: (e) => s.toast(errorText(e, t('Something went wrong.')), 'error'),
  });
  const dirty = Object.keys(vals).length > 0;
  return (
    <details className="flxsm-appd" id={'app-' + app.id}>
      <summary>
        <span className="flxsm-app-nets">
          {app.connect.map((c) => (
            <NetDot key={c.provider + c.for} provider={c.provider} size={22} plain />
          ))}
        </span>
        <strong>{app.label}</strong>
        <span className="flxsm-grow" />
        <Badge radius="full" variant={app.ready ? 'success-light' : 'secondary'}>
          {app.ready ? t('Ready') : app.fields.length ? t('No key') : t('Not connected')}
        </Badge>
        <ChevronDown size={16} className="flxsm-chev" aria-hidden="true" />
      </summary>
      <form
        className="flxsm-app-b"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ input: { id: app.id, values: Object.entries(vals).map(([key, value]) => ({ key, value })) } });
        }}
      >
        {app.help && <p className="flxsm-app-help">{app.help}</p>}
        {app.console && (
          <p>
            <a href={app.console} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={13} aria-hidden="true" /> {t('Open the developer console')}
            </a>
          </p>
        )}
        {app.redirect && (
          <Field group label={t('Redirect (callback) address')}>
            <div className="flxsm-inline">
              <Input type="text" readOnly value={app.redirect} className="flxsm-mono" aria-label={t('Redirect (callback) address')} />
              <Button type="button" variant="outline" onClick={() => void navigator.clipboard?.writeText(app.redirect).then(() => s.toast(t('Copied.')))}>
                <Copy /> {t('Copy')}
              </Button>
            </div>
          </Field>
        )}
        {app.fields.length > 0 && (
          <div className="flxsm-copts-g">
            {app.fields.map((f) => (
              <Field key={f.key} label={f.label + (f.optional && !f.label.includes('(') ? ' (' + t('optional') + ')' : '')}>
                <Input
                  type={f.secret ? 'password' : 'text'}
                  autoComplete={f.secret ? 'new-password' : 'off'}
                  value={vals[f.key] ?? (f.secret ? '' : f.value)}
                  placeholder={f.secret ? (f.isSet ? t('Saved. Type to replace.') : t('Not set')) : f.placeholder}
                  onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.value }))}
                />
              </Field>
            ))}
          </div>
        )}
        <div className="flxsm-row">
          {app.fields.length > 0 && (
            <Button type="submit" disabled={!dirty || save.isPending}>
              <Tick /> {t('Save')}
            </Button>
          )}
          {app.ready && (
            <Button type="button" variant="outline" onClick={() => s.go('accounts')}>
              <Plus /> {t('Connect account')}
            </Button>
          )}
        </div>
      </form>
    </details>
  );
}

function Auto({ data }: { data: Data }) {
  const s = useSocial();
  const { t } = s;
  const d = data.flxSocialSettings;
  const [a, setA] = useState({ ...d.auto });
  const save = useSaveSettings();
  const toggle = <T,>(list: T[], v: T, on: boolean) => (on ? [...list, v] : list.filter((x) => x !== v));
  return (
    <>
      <Box title={t('Share when a post is published on the site')}>
        <Check checked={a.enabled} onChange={(v) => setA({ ...a, enabled: v })}>
          {t('On')}
        </Check>
        <Field group label={t('Which content types')}>
          <div className="flxsm-row">
            {d.postTypes.map((p) => (
              <Check key={p.id} checked={a.postTypes.includes(p.id)} onChange={(on) => setA({ ...a, postTypes: toggle(a.postTypes, p.id, on) })}>
                {p.name}
              </Check>
            ))}
          </div>
        </Field>
        <Field group label={t('Which accounts')}>
          {s.accounts.length ? (
            <AccountPick accounts={s.accounts} value={a.accounts} onChange={(ids) => setA({ ...a, accounts: ids })} />
          ) : (
            <p className="flxsm-muted">{t('Connect an account first.')}</p>
          )}
        </Field>
        <Field label={t('Text template')} help={t('Available: {title} {excerpt} {link} {site} {author} {category} {tags}. The link builds the network preview card.')}>
          <Textarea rows={5} value={a.template} onChange={(e) => setA({ ...a, template: e.target.value })} />
        </Field>
        <Check checked={a.image} onChange={(v) => setA({ ...a, image: v })}>
          {t('Add the featured image')}
        </Check>
        <Field label={t('What to do')} className="is-short">
          <SelectField value={a.mode} onValueChange={(v) => setA({ ...a, mode: v })}>
            <SelectOption value="draft">{t('Make a draft (I review and send it)')}</SelectOption>
            <SelectOption value="schedule">{t('Schedule it automatically')}</SelectOption>
          </SelectField>
        </Field>
        <Field label={t('Minutes until it is shared (when scheduling)')} className="is-short">
          <Input type="number" min={0} max={1440} value={a.delay} onChange={(e) => setA({ ...a, delay: Math.max(0, Number(e.target.value) || 0) })} />
        </Field>
        <Button type="button" disabled={save.isPending} onClick={() => save.mutate({ input: { auto: a } })}>
          <Tick /> {t('Save')}
        </Button>
      </Box>
      <p className="flxsm-muted flxsm-small">{t('Runs once per post. Accounts that do not fit a network rule (e.g. Instagram without an image) stay in the draft.')}</p>
    </>
  );
}

function LogTab() {
  const s = useSocial();
  const { t } = s;
  const q = useFlxQuery(FlxSocialLog, {});
  const rows = q.data?.flxSocialLog ?? [];
  const acc = (id: number) => s.accounts.find((a) => a.databaseId === id);
  return (
    <>
      <div className="flxsm-row">
        <p className="flxsm-muted">{t('Last 200 entries (kept for 45 days).')}</p>
        <span className="flxsm-grow" />
        <Button type="button" variant="outline" size="sm" disabled={q.isFetching} onClick={() => void q.refetch()}>
          <RefreshCw className={q.isFetching ? 'spin' : undefined} /> {t('Refresh')}
        </Button>
      </div>
      <div className="flxsm-log">
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <p className="flxsm-bad">{errorText(q.error, t('Something went wrong.'))}</p>
        ) : !rows.length ? (
          <p className="flxsm-muted">{t('No log entries.')}</p>
        ) : (
          rows.map((r) => {
            const a = r.accountId ? acc(r.accountId) : undefined;
            return (
              <div key={r.databaseId} className={'flxsm-logrow is-' + r.level}>
                <time>{r.time ? s.fmt(r.time.timestamp) : ''}</time>
                <span className="flxsm-loglv">{r.level}</span>
                {a && (
                  <span className="flxsm-logacc">
                    <NetDot provider={a.provider} size={14} plain />
                    {a.name}
                  </span>
                )}
                <span className="flxsm-logmsg">{r.message}</span>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
