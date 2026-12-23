// Flux Analytics › Settings: counting, exclusions, events, funnels (visual editor), display and retention,
// telemetry hub and the data actions. Same screen in wp-admin and the FluxWP app; saved with the
// FlxAnalyticsSettingsSave mutation (fields you do not send stay as they are).
import { ArrowDown, ArrowUp, Bot, Database, Download, Eye, FileText, GripVertical, LogIn, MousePointerClick, Pencil, Plus, RadioTower, RefreshCw, RotateCcw, Route, Trash2, UserX, Users, X, Zap, type LucideIcon } from 'lucide-react';
import { Button, Card, Field, Input, SaveBar, Segmented, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAnalyticsAggregate, FlxAnalyticsFastTest, FlxAnalyticsKokoImport, FlxAnalyticsReset, FlxAnalyticsSettings, FlxAnalyticsSettingsSave } from '@fluxwp/graphql/operations';
import type { FlxAnalyticsCollectMethod, FlxAnalyticsSettingsQuery, FlxAnalyticsStepType } from '@fluxwp/graphql/types';
import { Check, Loading } from '@fluxwp/ui';
import { ConfirmDialog, PromptDialog, Shell, useConfig, useFmt, withAnalytics } from './lib';
import { Note, NoticeBar, Section, StatusBadge, useLeaveGuard, type NoticeText } from '../parts';

type S = FlxAnalyticsSettingsQuery['flxAnalyticsSettings'];
type Step = { label: string; type: FlxAnalyticsStepType; value: string; auto?: boolean };
type Funnel = { name: string; steps: Step[] };

const MAX_FUNNELS = 5;
const MAX_STEPS = 10;
const stripF = (f: S['funnels']): Funnel[] => f.map((x) => ({ name: x.name, steps: x.steps.map((s) => ({ label: s.label, type: s.type, value: s.value })) }));
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

interface Draft {
  on: boolean;
  method: FlxAnalyticsCollectMethod;
  dnt: boolean;
  excludeRoles: string[];
  excludeIps: string;
  evOutbound: boolean;
  evDownload: boolean;
  evContact: boolean;
  evSearch: boolean;
  evDonation: boolean;
  postsColumn: boolean;
  adminbar: boolean;
  keepMonths: number;
  tmHub: boolean;
  funnels: Funnel[];
}

const draftOf = (s: S): Draft => ({
  on: s.on,
  method: s.method,
  dnt: s.dnt,
  excludeRoles: [...s.excludeRoles],
  excludeIps: s.excludeIps,
  evOutbound: s.evOutbound,
  evDownload: s.evDownload,
  evContact: s.evContact,
  evSearch: s.evSearch,
  evDonation: s.evDonation,
  postsColumn: s.postsColumn,
  adminbar: s.adminbar,
  keepMonths: s.keepMonths,
  tmHub: s.tmHub,
  funnels: stripF(s.funnels),
});

function Settings() {
  const { t, n } = useFmt();
  const cfg = useConfig();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAnalyticsSettings, {});
  const [draft, setDraft] = useState<Draft | null>(() => (q.data ? draftOf(q.data.flxAnalyticsSettings) : null));
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<NoticeText | null>(null);
  const [confirm, setConfirm] = useState<'reset' | null>(null);
  const [fast, setFast] = useState<'ok' | 'err' | null>(null);
  const tested = useRef(false);
  useLeaveGuard(dirty);

  useEffect(() => {
    if (q.data && !dirty) setDraft(draftOf(q.data.flxAnalyticsSettings));
  }, [q.data, dirty]);

  const told = (kind: NoticeText['kind'], text: string) => {
    setNotice({ kind, text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  const fail = (e: unknown) => told('bad', e instanceof Error && e.message ? e.message : t('The action could not be completed.'));
  const put = (s: S) => qc.setQueryData<FlxAnalyticsSettingsQuery>(flxQueryKey(scope, FlxAnalyticsSettings, {}), { flxAnalyticsSettings: s });
  const stale = () => {
    void qc.invalidateQueries({ queryKey: [scope, 'gql', 'FlxAnalyticsReport'] });
    void qc.invalidateQueries({ queryKey: [scope, 'gql', 'FlxAnalyticsConfig'] });
  };

  const save = useFlxMutation(FlxAnalyticsSettingsSave, {
    onSuccess: (r) => {
      const p = r.flxAnalyticsSettingsSave;
      if (p?.errors.length) return told('bad', p.errors.map((e) => e.message).join(' '));
      if (p?.settings) put(p.settings);
      setDirty(false);
      stale();
      told('ok', t('Settings saved.'));
    },
    onError: fail,
  });
  const aggregate = useFlxMutation(FlxAnalyticsAggregate, {
    onSuccess: (r) => {
      const p = r.flxAnalyticsAggregate;
      if (p?.settings) put(p.settings);
      stale();
      told('ok', t('%s visit rows processed.', n(p?.processed ?? 0)));
    },
    onError: fail,
  });
  const reset = useFlxMutation(FlxAnalyticsReset, {
    onSuccess: (r) => {
      if (r.flxAnalyticsReset?.settings) put(r.flxAnalyticsReset.settings);
      stale();
      told('ok', t('All statistics were deleted.'));
    },
    onError: fail,
  });
  const koko = useFlxMutation(FlxAnalyticsKokoImport, {
    onSuccess: (r) => {
      const p = r.flxAnalyticsKokoImport;
      if (p?.settings) put(p.settings);
      stale();
      told('ok', t('Koko Analytics data imported: %s rows.', n(p?.rows ?? 0)));
    },
    onError: fail,
  });
  const fastMut = useFlxMutation(FlxAnalyticsFastTest);

  // The fast endpoint is tested every time Settings opens; the result is remembered on the server.
  useEffect(() => {
    if (!cfg.fastEndpoint || tested.current || !q.data) return;
    tested.current = true;
    fetch(cfg.fastEndpoint + '?test=1&_t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
      .then((r) => (r.ok ? r.text() : ''))
      .catch(() => '')
      .then((txt) => {
        const ok = txt.trim() === 'ok';
        setFast(ok ? 'ok' : 'err');
        fastMut.mutate({ input: { ok } });
      });
  }, [cfg.fastEndpoint, q.data, fastMut]);

  if (q.isLoading || (!draft && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !draft) return <Shell title={t('Site Analytics settings')}><Note kind="bad">{q.error?.message || t('The action could not be completed.')}</Note></Shell>;

  const s = q.data.flxAnalyticsSettings;
  const up = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft({ ...draft, [k]: v });
    setDirty(true);
  };
  const check = (k: 'dnt' | 'evOutbound' | 'evDownload' | 'evContact' | 'evSearch' | 'evDonation' | 'postsColumn' | 'adminbar', label: string) => (
    <Check checked={draft[k]} onChange={(on) => up(k, on)}>
      {label}
    </Check>
  );
  const submit = () =>
    save.mutate({
      input: {
        on: draft.on,
        method: draft.method,
        dnt: draft.dnt,
        excludeRoles: draft.excludeRoles,
        excludeIps: draft.excludeIps,
        evOutbound: draft.evOutbound,
        evDownload: draft.evDownload,
        evContact: draft.evContact,
        evSearch: draft.evSearch,
        evDonation: draft.evDonation,
        postsColumn: draft.postsColumn,
        adminbar: draft.adminbar,
        keepMonths: Math.max(0, Math.min(120, Math.round(draft.keepMonths) || 0)),
        tmHub: draft.tmHub,
        funnels: draft.funnels.map((f) => ({ name: f.name, steps: f.steps.map((x) => ({ label: x.label, type: x.type, value: x.value })) })),
      },
    });
  const csv = (type: string) => cfg.exportUrl + (cfg.exportUrl.includes('?') ? '&' : '?') + 'type=' + type + '&range=all';

  return (
    <Shell title={t('Site Analytics settings')} notice={<NoticeBar notice={notice} close={t('Close')} onClose={() => setNotice(null)} />}>
      <div className="flxan-settings">
        <Section title={t('Counting')} icon={Eye}>
          <Field layout="row" group label={t('Count visits')} help={t('No IP address or browser data is stored. A visitor is recognised only within the same day by a random key that is deleted the next day. A cookie is set only for visitors who arrive via a referral link (?r=code); it holds only the code (30 days). Mention in your privacy policy that statistics are collected.')}>
            <Check switch checked={draft.on} onChange={(on) => up('on', on)}>
              {t('On')}
            </Check>
          </Field>
          <Field layout="row" group label={t('Collection method')} help={t('Automatic: the fast endpoint is tested when this page opens; if it fails, REST is used.')}>
            <div className="flxpt-row">
              <SelectField className="flxan-pick" aria-label={t('Collection method')} value={draft.method} onValueChange={(next) => up('method', next as FlxAnalyticsCollectMethod)}>
                <SelectOption value="AUTO">{t('Automatic (recommended)')}</SelectOption>
                <SelectOption value="FAST">{t('Fast endpoint (WordPress is not loaded)')}</SelectOption>
                <SelectOption value="REST">{t('WordPress REST')}</SelectOption>
              </SelectField>
              <StatusBadge tone={s.methodNow === 'FAST' ? 'ok' : 'info'}>{s.methodNow === 'FAST' ? t('Now: fast endpoint') : t('Now: REST')}</StatusBadge>
              {fast && <StatusBadge tone={fast === 'ok' ? 'ok' : 'bad'}>{fast === 'ok' ? t('Fast endpoint works') : t('Fast endpoint is unreachable, REST will be used')}</StatusBadge>}
            </div>
          </Field>
          <Field layout="row" group label={t('"Do Not Track"')}>
            {check('dnt', t('Do not count visitors whose browser sends "Do Not Track" or GPC'))}
          </Field>
        </Section>

        <Section title={t('Exclusions')} icon={UserX}>
          <Field layout="row" group label={t('Roles')} help={t('Logged-in people with these roles are not counted. The browser you open this screen in is not counted either (even after logging out).')}>
            <div className="flxan-checks">
              {s.roles.map((r) => (
                <Check key={r.value} checked={draft.excludeRoles.includes(r.value)} onChange={(on) => up('excludeRoles', on ? [...draft.excludeRoles, r.value] : draft.excludeRoles.filter((x) => x !== r.value))}>
                  {r.label}
                </Check>
              ))}
            </div>
          </Field>
          <Field layout="row" label={t('IP addresses')} help={t('One address per line, "*" or CIDR (e.g. office network).')}>
            <Textarea id="flxan-ips" rows={3} className="flxan-code" placeholder={'85.105.1.2\n10.0.0.0/8\n192.168.1.*'} value={draft.excludeIps} onChange={(e) => up('excludeIps', e.target.value)} />
          </Field>
        </Section>

        <Section title={t('Events')} icon={MousePointerClick}>
          <Field layout="row" group label={t('Tracked automatically')} help={t('Your own event: add data-flxan-event="name" (and optional data-flxan-param) to a link, or call flxan.track("name", "detail") in JavaScript. PHP: flxan_track_event( "name", "detail", amount ).')}>
            {check('evOutbound', t('Outbound link clicks'))}
            {check('evDownload', t('File downloads (PDF, ZIP, DOCX…)'))}
            {check('evContact', t('Phone, email and WhatsApp clicks'))}
            {check('evSearch', t('Site searches (search term)'))}
            {check('evDonation', t('Paid donations and orders (WooCommerce; type and amount)'))}
          </Field>
        </Section>

        <Section
          title={t('Funnels')}
          icon={Route}
          id="flxan-funnels"
          description={t('Shows how far visitors get. Each step can be a page (all pages starting with that path), an event (e.g. the "Pay" click) or the site entry. Up to 5 funnels with 10 steps each. Changes apply to new visits; funnel steps can also be picked as goals on the Journeys screen.')}
        >
          <FunnelEditor value={draft.funnels} onChange={(f) => up('funnels', f)} s={s} />
        </Section>

        <Section title={t('Display and retention')} icon={Users}>
          <Field layout="row" group label={t('Admin screens')}>
            {check('postsColumn', t('"Views" column in the post and page lists'))}
            {check('adminbar', t('Page views in the admin bar while browsing the site'))}
          </Field>
          <Field layout="row" label={t('Retention')} aside={<span className="flxpt-muted">{t('months (0 = unlimited)')}</span>} help={t('Daily summaries take little space; keeping them forever is usually fine.')}>
            <Input id="flxan-keep" type="number" min={0} max={120} className="flxan-small" value={draft.keepMonths} onChange={(e) => up('keepMonths', Number(e.target.value))} />
          </Field>
        </Section>

        <Section title={t('Telemetry hub')} icon={RadioTower} id="flxan-tm">
          <Field
            layout="row"
            group
            label={t('Receive data from FluxWP installs')}
            help={
              <>
                {t('Sites that tick "Help us improve the product" in FluxWP Panel send anonymous usage data once a day: which FluxWP plugins are used together, versions, FluxWP PHP errors and setup-wizard progress. IP and site address are not stored; records are kept for 90 days. When enabled, "Product telemetry" appears in the menu.')}
                {s.hubEndpoint && (
                  <>
                    <br />
                    {t('Collection URL (FluxWP Panel › Settings › Telemetry URL):')} <code>{s.hubEndpoint}</code>
                  </>
                )}
              </>
            }
          >
            <Check switch checked={draft.tmHub} onChange={(on) => up('tmHub', on)}>
              {t('On')}
            </Check>
          </Field>
        </Section>

        <SaveBar label={t('Save Changes')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')} onSave={submit} />
      </div>

      <Section title={t('Data')} icon={Database}>
        <p>{s.lastAggregated ? t('Last processed %1$s. Waiting in queue: %2$s.', s.lastAggregated.relative, s.pendingLabel) : t('No visits processed yet.')}</p>
        <div className="flxpt-row">
          <Button variant="outline" type="button" disabled={aggregate.isPending} onClick={() => aggregate.mutate({ input: {} })}>
            <RefreshCw aria-hidden="true" />
            {t('Process now')}
          </Button>
          <Button asChild variant="outline">
            <a href={csv('site')}>
              <Download aria-hidden="true" />
              {t('Download daily totals (CSV)')}
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={csv('pages')}>
              <Download aria-hidden="true" />
              {t('Download pages (CSV)')}
            </a>
          </Button>
          <Button variant="destructive" type="button" className="is-last" onClick={() => setConfirm('reset')}>
            <Trash2 aria-hidden="true" />
            {t('Delete all statistics')}
          </Button>
        </div>
        {s.koko && (
          <Note
            action={
              <Button variant="outline" size="sm" type="button" disabled={koko.isPending} onClick={() => koko.mutate({ input: {} })}>
                {t('Import Koko Analytics data')}
              </Button>
            }
          >
            {t('Koko Analytics data found: %1$s days (%2$s – %3$s). Days before Flux Analytics was installed are imported; Koko tables are not modified.', n(s.koko.days), s.koko.first, s.koko.last)}
          </Note>
        )}
      </Section>

      <Section title={t('Shortcodes and AI')} icon={Bot}>
        <p>
          <code>[flx_analiz_populer sayi="5" gun="30" tur="post" baslik="En çok okunanlar"]</code> — {t('list of the most viewed posts.')}
        </p>
        <p>
          <code>[flx_analiz_sayac]</code> — {t('total views of this page (gun="30" for the last 30 days).')}
        </p>
        <p className="flxpt-muted">{t('Flux AI chat and MCP clients (Claude and others) read stats with: flxan_summary, flxan_timeseries, flxan_pages, flxan_referrers, flxan_breakdown, flxan_events, flxan_realtime, flxan_page, flxan_compare, flxan_funnel, flxan_journeys, flxan_refs, flxan_ref_save. Access needs the "View statistics" capability (flxan_view), which Flux Roles can grant.')}</p>
      </Section>
      {confirm === 'reset' && <ConfirmDialog icon={Trash2} text={t('All statistics will be permanently deleted. Are you sure?')} action={t('Delete all statistics')} onYes={() => reset.mutate({ input: {} })} onClose={() => setConfirm(null)} />}
    </Shell>
  );
}

export const SettingsScreen = withAnalytics(Settings);

/* ------------------------------------------------------------- funnel editor */

const TYPES: { key: FlxAnalyticsStepType; icon: LucideIcon; label: string }[] = [
  { key: 'ANY', icon: LogIn, label: 'Site entry' },
  { key: 'PATH', icon: FileText, label: 'Page' },
  { key: 'EVENT', icon: Zap, label: 'Event' },
];

/** "# name" then "label | value" lines: * = site entry, olay:x = event, otherwise a path. */
const toText = (F: Funnel[]) => F.map((f) => '# ' + f.name + '\n' + f.steps.map((s) => s.label + ' | ' + (s.type === 'ANY' ? '*' : s.type === 'EVENT' ? 'olay:' + s.value : s.value)).join('\n')).join('\n\n');
function fromText(text: string): Funnel[] {
  const out: Funnel[] = [];
  let cur: Funnel | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      cur = { name: line.replace(/^#\s*/, ''), steps: [] };
      out.push(cur);
      continue;
    }
    if (!cur) {
      cur = { name: '', steps: [] };
      out.push(cur);
    }
    const [label = '', ...rest] = line.split('|');
    const v = rest.join('|').trim();
    cur.steps.push({ label: label.trim(), type: v === '*' || v === '' ? 'ANY' : v.startsWith('olay:') ? 'EVENT' : 'PATH', value: v === '*' ? '' : v.replace(/^olay:/, '') });
  }
  return out.slice(0, MAX_FUNNELS);
}

function FunnelEditor({ value, onChange, s }: { value: Funnel[]; onChange: (f: Funnel[]) => void; s: S }) {
  const { t } = useFmt();
  const [text, setText] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ fi: number; si: number } | null>(null);
  const [del, setDel] = useState<number | null>(null);
  const [reset, setReset] = useState(false);
  const [drag, setDrag] = useState<{ fi: number; si: number; over?: number } | null>(null);
  const presets: Step[] = (s.funnelDefaults[0]?.steps ?? []).map((x) => ({ label: x.label, type: x.type, value: x.value }));
  const events = new Map(s.funnelEvents.map((e) => [e.value, e.label]));
  const pageTitle = new Map(s.funnelPages.map((p) => [p.path, p.title]));
  const upd = (fn: (f: Funnel[]) => void) => {
    const next = clone(value);
    fn(next);
    onChange(next);
  };
  const setStep = (fi: number, si: number, p: Partial<Step>) => upd((f) => void Object.assign(f[fi]!.steps[si]!, p));

  if (text !== null) {
    return (
      <>
        <Textarea rows={9} aria-label={t('Edit as text')} className="flxan-code" value={text} onChange={(e) => setText(e.target.value)} />
        <div>
          <Button
            variant="outline"
            size="sm"
            type="button"
            onClick={() => {
              const f = fromText(text);
              if (f.length) onChange(f);
              setText(null);
            }}
          >
            {t('Back to the visual editor')}
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <datalist id="flxan-fpages">
        {s.funnelPages.map((p) => (
          <option key={p.path} value={p.path}>
            {p.title}
          </option>
        ))}
      </datalist>
      {value.map((f, fi) => (
        <Card key={fi} className="flxan-funneled">
          <div className="flxpt-row is-tight">
            <span className="flxan-no" aria-hidden="true">
              {fi + 1}
            </span>
            <Input value={f.name} aria-label={t('Funnel name')} placeholder={t('Funnel name')} onChange={(e) => upd((x) => void (x[fi]!.name = e.target.value))} />
            <small className="flxpt-nowrap">{t('%s steps', f.steps.length)}</small>
            {value.length > 1 && (
              <Button variant="ghost" size="icon-sm" type="button" title={t('Delete funnel')} aria-label={t('Delete funnel') + ' · ' + f.name} onClick={() => setDel(fi)}>
                <Trash2 aria-hidden="true" />
              </Button>
            )}
          </div>
          <ol>
            {f.steps.map((st, si) => {
              const parts = st.value.split(':');
              const evName = parts.shift() ?? '';
              const full = evName + (parts.length ? ':' + parts.join(':') : '');
              return (
                <li
                  key={si}
                  className={'flxan-step is-' + st.type.toLowerCase() + (drag?.fi === fi && drag.si === si ? ' is-dragged' : '') + (drag?.fi === fi && drag.over === si ? ' is-over' : '')}
                  draggable={drag?.fi === fi && drag.si === si}
                  onDragStart={(e) => {
                    try {
                      e.dataTransfer.setData('text/plain', '');
                      e.dataTransfer.effectAllowed = 'move';
                    } catch {
                      /* some browsers refuse */
                    }
                  }}
                  onDragOver={(e) => {
                    if (drag && drag.fi === fi) {
                      e.preventDefault();
                      if (drag.over !== si) setDrag({ ...drag, over: si });
                    }
                  }}
                  onDrop={(e) => {
                    if (!drag || drag.fi !== fi) return;
                    e.preventDefault();
                    const from = drag.si;
                    setDrag(null);
                    if (from !== si) upd((x) => void x[fi]!.steps.splice(si, 0, x[fi]!.steps.splice(from, 1)[0]!));
                  }}
                  onDragEnd={() => setDrag(null)}
                >
                  <span className="flxan-step__grip" title={t('Drag to move')} aria-hidden="true" onPointerDown={() => setDrag({ fi, si })}>
                    <GripVertical size={16} />
                  </span>
                  <span className="flxan-no" aria-hidden="true">
                    {si + 1}
                  </span>
                  <div className="flxan-step__body">
                    <Input value={st.label} placeholder={t('Step name')} aria-label={t('Step name') + ' ' + (si + 1)} onChange={(e) => setStep(fi, si, { label: e.target.value, auto: false })} />
                    <div className="flxan-step__what">
                      <Segmented<FlxAnalyticsStepType>
                        aria-label={t('Step type')}
                        value={st.type}
                        onValueChange={(key) =>
                          setStep(fi, si, {
                            type: key,
                            value: key === 'PATH' ? (st.value.startsWith('/') ? st.value : '') : '',
                            ...(key === 'ANY' && (!st.label || st.auto) ? { label: t('Site entry'), auto: true } : {}),
                          })
                        }
                        options={TYPES.map(({ key, icon: Icon, label }) => ({ value: key, icon: <Icon aria-hidden="true" />, label: t(label) }))}
                      />
                      {st.type === 'ANY' && <small>{t('The first page of every visit counts')}</small>}
                      {st.type === 'EVENT' && (
                        <SelectField
                          aria-label={t('Choose an event…')}
                          value={full}
                          onValueChange={(next) => {
                            if (next === '__custom') return setAsk({ fi, si });
                            setStep(fi, si, { value: next, ...(next && (!st.label || st.auto) ? { label: events.get(next) ?? next, auto: true } : {}) });
                          }}
                        >
                          {!full && <SelectOption value="">{t('Choose an event…')}</SelectOption>}
                          {full && !events.has(full) && <SelectOption value={full}>{full}</SelectOption>}
                          {[...events.entries()].map(([k, l]) => (
                            <SelectOption key={k} value={k}>
                              {l} ({k})
                            </SelectOption>
                          ))}
                          <SelectOption value="__custom">{t('Type another event…')}</SelectOption>
                        </SelectField>
                      )}
                      {st.type === 'PATH' && (
                        <>
                          <Input
                            list="flxan-fpages"
                            value={st.value}
                            placeholder="/donate/"
                            aria-label={t('Page')}
                            className="flxan-code"
                            spellCheck={false}
                            autoComplete="off"
                            onChange={(e) => {
                              const v = e.target.value.trim();
                              const title = pageTitle.get(v);
                              setStep(fi, si, { value: v, ...(title && (!st.label || st.auto) ? { label: title, auto: true } : {}) });
                            }}
                          />
                          <small>
                            {pageTitle.get(st.value) ? pageTitle.get(st.value) + ' · ' : ''}
                            {t('all pages starting with this path')}
                          </small>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flxpt-row is-tight">
                    <Button variant="ghost" size="icon-sm" type="button" disabled={si === 0} aria-label={t('Move up') + ' · ' + st.label} title={t('Move up')} onClick={() => upd((x) => void x[fi]!.steps.splice(si - 1, 0, x[fi]!.steps.splice(si, 1)[0]!))}>
                      <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" type="button" disabled={si >= f.steps.length - 1} aria-label={t('Move down') + ' · ' + st.label} title={t('Move down')} onClick={() => upd((x) => void x[fi]!.steps.splice(si + 1, 0, x[fi]!.steps.splice(si, 1)[0]!))}>
                      <ArrowDown aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" type="button" disabled={f.steps.length <= 1} aria-label={t('Delete step') + ' · ' + st.label} title={t('Delete step')} onClick={() => upd((x) => void x[fi]!.steps.splice(si, 1))}>
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="flxpt-row">
            {f.steps.length < MAX_STEPS ? (
              <>
                <Button variant="outline" size="sm" type="button" onClick={() => upd((x) => void x[fi]!.steps.push({ label: '', type: 'PATH', value: '' }))}>
                  <Plus aria-hidden="true" />
                  {t('Add step')}
                </Button>
                <SelectField
                  className="flxan-pick"
                  aria-label={t('Add a ready-made step')}
                  value=""
                  onValueChange={(next) => next !== '' && upd((x) => void x[fi]!.steps.push(clone(presets[Number(next)]!)))}
                >
                  <SelectOption value="">{t('Add a ready-made step…')}</SelectOption>
                  {presets.map((p, i) => (
                    <SelectOption key={i} value={i}>
                      {p.label}
                    </SelectOption>
                  ))}
                </SelectField>
              </>
            ) : (
              <small>{t('At most %s steps.', MAX_STEPS)}</small>
            )}
          </div>
        </Card>
      ))}
      <div className="flxpt-row">
        {value.length < MAX_FUNNELS && (
          <Button variant="outline" size="sm" type="button" onClick={() => upd((x) => void x.push({ name: t('Funnel %s', x.length + 1), steps: [{ label: t('Site entry'), type: 'ANY', value: '' }, { label: '', type: 'PATH', value: '' }] }))}>
            <Plus aria-hidden="true" />
            {t('New funnel')}
          </Button>
        )}
        <Button variant="outline" size="sm" type="button" onClick={() => setReset(true)}>
          <RotateCcw aria-hidden="true" />
          {t('Back to the default donation funnel')}
        </Button>
        <Button variant="ghost" size="sm" type="button" className="is-last" onClick={() => setText(toText(value))}>
          <Pencil aria-hidden="true" />
          {t('Edit as text')}
        </Button>
      </div>
      {ask && (
        <PromptDialog
          title={t('Event name (e.g. donation_form or checkout:submit):')}
          value={value[ask.fi]?.steps[ask.si]?.value ?? ''}
          onDone={(v) => {
            const val = v.trim().replace(/^olay:/, '');
            if (val) setStep(ask.fi, ask.si, { value: val, ...(!value[ask.fi]?.steps[ask.si]?.label || value[ask.fi]?.steps[ask.si]?.auto ? { label: events.get(val) ?? val, auto: true } : {}) });
          }}
          onClose={() => setAsk(null)}
        />
      )}
      {del !== null && <ConfirmDialog icon={Trash2} text={t('Delete the funnel "%s"?', value[del]?.name ?? '')} action={t('Delete funnel')} onYes={() => upd((x) => void x.splice(del, 1))} onClose={() => setDel(null)} />}
      {reset && <ConfirmDialog text={t('Replace all funnels with the default donation funnel? (Applies when you press Save.)')} action={t('Replace')} onYes={() => onChange(stripF(s.funnelDefaults))} onClose={() => setReset(false)} />}
    </>
  );
}
