// Flux Analytics › Statistics. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write
// goes through the Flux Analytics GraphQL operations. It is the only admin page (no classic page): range and
// visitor filters, sticky headline cards, chart, live panel (5 s), world map, funnel, referral links,
// channels, roles, pages, referrers, device/browser/os/language, campaigns, events, 404s, lists and page details.
import { Clock, Download, Eye, Layers, Link2, LogIn, Pencil, Plus, Trash2, Undo2, Users, X } from 'lucide-react';
import { DataTable, type DataTableColumn } from '@fluxwp/ui';
import { Button, Field, Input, Segmented, SelectField, SelectOption, Skeleton, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxAnalyticsBreakdown,
  FlxAnalyticsEvents,
  FlxAnalyticsFastTest,
  FlxAnalyticsFunnel,
  FlxAnalyticsPage,
  FlxAnalyticsPages,
  FlxAnalyticsRealtime,
  FlxAnalyticsRefSave,
  FlxAnalyticsReferrers,
  FlxAnalyticsReport,
} from '@fluxwp/graphql/operations';
import type {
  FlxAnalyticsFilterInput,
  FlxAnalyticsFunnelBy,
  FlxAnalyticsReportQuery,
  FlxAnalyticsDimKind,
} from '@fluxwp/graphql/types';
import {
  BarChart,
  BarTable,
  ConfirmDialog,
  CopyButton,
  FilterBar,
  Flag,
  Kpi,
  KpiRow,
  KpiSkeleton,
  PromptDialog,
  Share,
  Shell,
  SkRows,
  cssVar,
  fillDays,
  filterInput,
  useConfig,
  useDebounced,
  useFilters,
  useFmt,
  withAnalytics,
} from './lib';
import { EmptyBox, FormDialog, Note, Section, StatusBadge } from '../parts';

type Report = FlxAnalyticsReportQuery['flxAnalyticsReport'];
type PageRow = Report['pages']['items'][number];
type RefRow = Report['refs'][number];
type Funnel = Report['funnel'];
type Realtime = Report['realtime'];
type DimKind = FlxAnalyticsDimKind;

const KIND_KEY: Record<string, DimKind> = {
  channel: 'CHANNEL',
  device: 'DEVICE',
  browser: 'BROWSER',
  os: 'OS',
  lang: 'LANG',
  country: 'COUNTRY',
  utm_source: 'UTM_SOURCE',
  utm_medium: 'UTM_MEDIUM',
  utm_campaign: 'UTM_CAMPAIGN',
};

const slug = (v: string) =>
  v
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

/* ------------------------------------------------------------------ the screen */

function Stats() {
  const { t, n, pf, pct, dur, day } = useFmt();
  const cfg = useConfig();
  const { f, set } = useFilters();
  const filter = useMemo(() => filterInput(f), [f]);
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  // This browser is not counted when the user's role is excluded (the flag the tracker reads).
  useEffect(() => {
    try {
      if (cfg.ignoreBrowser) localStorage.setItem('flxan_ignore', '1');
      else localStorage.removeItem('flxan_ignore');
    } catch {
      /* storage can be blocked */
    }
  }, [cfg.ignoreBrowser]);

  const q = useFlxQuery(FlxAnalyticsReport, { filter }, { refetchInterval: visible ? 60_000 : false, refetchOnWindowFocus: false });
  const rt = useFlxQuery(
    FlxAnalyticsRealtime,
    { filter, minutes: 30, kpi: true },
    { refetchInterval: visible ? 5_000 : false, enabled: !!q.data, retry: false },
  );
  const [listCfg, setListCfg] = useState<ListCfg | null>(null);
  const [pageOpen, setPageOpen] = useState<{ target: string; title: string } | null>(null);
  const [seg, setSeg] = useState<Record<string, DimKind>>({ tech: 'DEVICE', camp: 'UTM_SOURCE' });
  const [eventName, setEventName] = useState('');

  // #page=/path/ opens a page's details (shared links).
  useEffect(() => {
    const p = new URLSearchParams(window.location.hash.slice(1)).get('page');
    if (p) setPageOpen({ target: p, title: p });
  }, []);

  const d = q.data?.flxAnalyticsReport;
  const live: Realtime | undefined = rt.data?.flxAnalyticsRealtime ?? d?.realtime;
  const kpi = rt.data?.flxAnalyticsRealtime.kpi ?? d?.kpi;
  const refs = d?.refs ?? [];
  const filtered = f.seg !== 'all' || !!f.rc;
  const empty = !!d && !filtered && !d.kpi.totals.pageviews && !d.kpi.prev.pageviews && !d.realtime.pageviews;

  const filterNote = (() => {
    if (!filtered) return null;
    const parts: string[] = [];
    if (f.seg !== 'all') parts.push(cfg.segments.find((s) => s.value === f.seg)?.label ?? f.seg);
    if (f.rc) parts.push(f.rc === '*' ? t('Referral links only') : (refs.find((r) => r.code === f.rc)?.label ?? f.rc));
    return parts.join(' · ');
  })();

  const exportHref = () => {
    const p = new URLSearchParams({ type: 'site', range: f.range });
    if (f.range === 'custom') {
      p.set('start', f.start);
      p.set('end', f.end);
    }
    if (f.seg !== 'all') p.set('seg', f.seg);
    if (f.rc) p.set('rc', f.rc);
    return cfg.exportUrl + (cfg.exportUrl.includes('?') ? '&' : '?') + p.toString();
  };

  const openPage = (it: { path: string; postId?: number; title?: string }) => setPageOpen({ target: it.postId ? String(it.postId) : it.path, title: it.title || it.path });
  const rangeTitle = d ? d.range.label + ' · ' + day(d.range.start, { day: 'numeric', month: 'long', year: 'numeric' }) + ' – ' + day(d.range.end, { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  const visits = [
    { head: t('Visitors'), cell: (r: { visitors: number }) => n(r.visitors) },
    { head: t('Views'), cell: (r: { pageviews: number }) => n(r.pageviews), second: true },
  ];

  return (
    <Shell title={t('Statistics')}>
      <FilterBar f={f} set={set} refs={refs.map((r) => ({ code: r.code, label: r.label }))}>
        <Button asChild variant="outline">
          <a href={exportHref()}>
            <Download aria-hidden="true" />
            {t('Download CSV')}
          </a>
        </Button>
      </FilterBar>
      <FastTest />
      {empty && (
        <Note>
          <strong>{t('No data yet.')}</strong> {t('Open the site in a browser (or phone) where you are not logged in; the visit shows up here within a few minutes.')}
        </Note>
      )}
      {filterNote && (
        <Note
          action={
            <Button variant="outline" size="sm" type="button" onClick={() => set({ seg: 'all', rc: '' })}>
              <X aria-hidden="true" />
              {t('Remove filter')}
            </Button>
          }
        >
          {t('Filter:')} <strong>{filterNote}</strong>
        </Note>
      )}
      {q.isError && <Note kind="bad">{q.error?.message || t('Could not load. Try again in a moment.')}</Note>}

      <KpiRow per={6}>
        {kpi ? (
          <>
            <Kpi label={t('Visitors')} value={n(kpi.totals.visitors)} ch={kpi.change.visitors} sub={t('Previous period: %s', n(kpi.prev.visitors))} icon={Users} />
            <Kpi label={t('Views')} value={n(kpi.totals.pageviews)} ch={kpi.change.pageviews} sub={t('Previous period: %s', n(kpi.prev.pageviews))} icon={Eye} />
            <Kpi label={t('Sessions')} value={n(kpi.visits.sessions)} ch={kpi.change.sessions} sub={t('Previous period: %s', n(kpi.visitsPrev.sessions))} icon={LogIn} />
            {(() => {
              const ppv = kpi.totals.visitors ? kpi.totals.pageviews / kpi.totals.visitors : 0;
              const pp = kpi.prev.visitors ? kpi.prev.pageviews / kpi.prev.visitors : 0;
              return <Kpi label={t('Pages / visitor')} value={pf(ppv)} ch={pp ? Math.round(((ppv - pp) / pp) * 1000) / 10 : null} sub={t('Previous period: %s', pf(pp))} icon={Layers} />;
            })()}
            <Kpi label={t('Avg. visit length')} value={dur(kpi.visits.avgDuration)} ch={kpi.change.avgDuration} sub={t('Previous period: %s', dur(kpi.visitsPrev.avgDuration))} icon={Clock} />
            <Kpi label={t('Bounce rate')} value={pct(kpi.visits.bounceRate)} ch={kpi.change.bounceRate} sub={t('Left after seeing one page')} icon={Undo2} invert />
          </>
        ) : (
          <KpiSkeleton count={6} />
        )}
      </KpiRow>

      <div className="flxan-top">
        <Section
          title={d ? rangeTitle : <Skeleton className="flxan-sk" />}
          actions={
            <>
              <span className="flxan-key is-visitors">{t('Visitors')}</span>
              <span className="flxan-key is-views">{t('Views')}</span>
            </>
          }
        >
          {kpi ? <BarChart items={kpi.series.items} group={kpi.series.group} height={300} /> : <Skeleton className="flxan-sk is-chart" />}
        </Section>
        <LivePanel r={live} />
      </div>

      {!d ? (
        <div className="flxan-grid">
          {[true, true, true, false, false, false, false, false, false].map((wide, i) => (
            <Section key={i} className={wide ? 'is-wide' : ''}>
              <SkRows rows={wide ? 4 : 6} />
            </Section>
          ))}
        </div>
      ) : (
        <div className="flxan-grid">
          <WorldMap d={d} />
          <FunnelPanel d={d} filter={filter} onRc={(rc) => set({ rc })} />
          <RefsPanel refs={d.refs} onRc={(rc) => { set({ rc }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />

          <Section title={t('Traffic sources')}>
            <BarTable rows={d.dims.find((x) => x.kind === 'CHANNEL')?.items ?? []} title={t('Channel')} label={(r) => r.label} sort={(r) => r.visitors} cols={visits} />
          </Section>
          <Section title={t('By role')}>
            <BarTable
              rows={d.segments}
              title={t('Visitor type')}
              label={(r) => (
                <>
                  {r.label} {r.value === '' && <small>{t('not logged in')}</small>}
                </>
              )}
              sort={(r) => r.visitors}
              onRow={(r) => set({ seg: r.value === '' ? 'guest' : r.value })}
              cols={visits}
            />
            <p className="flxpt-muted">{t('Click a row to filter the whole screen to that visitor type. For outside traffic only, pick "Outside visitors" above.')}</p>
          </Section>
          <Section title={t('Most viewed pages')}>
            <BarTable rows={d.pages.items} title={t('Pages')} label={(r) => <PageLabel r={r} />} sort={(r) => r.pageviews} onRow={openPage} cols={visits} />
            <More total={d.pages.total} shown={d.pages.items.length} onClick={() => setListCfg({ kind: 'pages', title: t('Most viewed pages') })} />
          </Section>
          <Section title={t('Referring sites')}>
            <BarTable
              rows={d.referrers.items}
              title={t('Site')}
              empty={t('No visits from other sites yet.')}
              label={(r) => (
                <>
                  {r.host} <small>{r.channelLabel}</small>
                </>
              )}
              sort={(r) => r.visitors}
              onRow={(r) => window.open('https://' + r.host, '_blank', 'noopener')}
              cols={visits}
            />
            <More total={d.referrers.total} shown={d.referrers.items.length} onClick={() => setListCfg({ kind: 'referrers', title: t('Referring sites') })} />
          </Section>

          <DimTabs id="tech" title={t('Devices and browsers')} kinds={['device', 'browser', 'os', 'lang']} d={d} cur={seg.tech!} setCur={(k) => setSeg({ ...seg, tech: k })} more={(k, title) => setListCfg({ kind: 'dim', dim: k, title })} />
          {['utm_source', 'utm_medium', 'utm_campaign'].some((k) => (d.dims.find((x) => x.kind === KIND_KEY[k])?.items.length ?? 0) > 0) && (
            <DimTabs id="camp" title={t('Campaigns (UTM)')} kinds={['utm_source', 'utm_medium', 'utm_campaign']} d={d} cur={seg.camp!} setCur={(k) => setSeg({ ...seg, camp: k })} more={(k, title) => setListCfg({ kind: 'dim', dim: k, title })} />
          )}

          <EventsPanel d={d} filter={filter} name={eventName} setName={setEventName} more={(name) => setListCfg({ kind: 'events', title: t('Clicks and conversions'), name })} />

          {d.notFound.items.length > 0 && (
            <Section title={t('Pages not found (404)')}>
              <BarTable rows={d.notFound.items} title={t('Address')} label={(r) => r.path} sort={(r) => r.pageviews} cols={visits} />
              <More total={d.notFound.total} shown={d.notFound.items.length} onClick={() => setListCfg({ kind: 'notfound', title: t('Pages not found (404)') })} />
            </Section>
          )}
        </div>
      )}
      <p className="flxpt-muted">{t('Visitors: the sum of each day\'s unique people. A person is recognised only within the same day; someone who arrives through a referral link counts for that code for 30 days. The country is worked out from the browser\'s time zone, not the IP address.')}</p>

      {listCfg && <ListModal cfg={listCfg} filter={filter} onClose={() => setListCfg(null)} onPage={(r) => { setListCfg(null); openPage(r); }} />}
      {pageOpen && <PageModal target={pageOpen.target} title={pageOpen.title} filter={filter} range={d?.range} group={kpi?.series.group} onClose={() => setPageOpen(null)} />}
    </Shell>
  );
}

export const StatsScreen = withAnalytics(Stats);

/* ------------------------------------------------------------------- pieces */

const PageLabel = ({ r }: { r: { title: string; path: string } }) => (
  <>
    {r.title} {r.title !== r.path && <small>{r.path}</small>}
  </>
);

function More({ total, shown, onClick }: { total: number | null; shown: number; onClick: () => void }) {
  const { t, n } = useFmt();
  if (!total || total <= shown) return null;
  return (
    <div className="flxpt-row is-end">
      <Button variant="outline" size="sm" type="button" onClick={onClick}>
        {t('See all (%s)', n(total))}
      </Button>
    </div>
  );
}

/** The fast endpoint is tried once a day (every time on Settings) and the result is remembered. */
function FastTest() {
  const cfg = useConfig();
  const m = useFlxMutation(FlxAnalyticsFastTest);
  const done = useRef(false);
  useEffect(() => {
    if (!cfg.fastEndpoint || done.current) return;
    done.current = true;
    fetch(cfg.fastEndpoint + '?test=1&_t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
      .then((r) => (r.ok ? r.text() : ''))
      .catch(() => '')
      .then((txt) => m.mutate({ input: { ok: txt.trim() === 'ok' } }));
  }, [cfg.fastEndpoint, m]);
  return null;
}

function LivePanel({ r }: { r?: Realtime }) {
  const { t, n } = useFmt();
  const last = useRef<number | null>(null);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (!r) return;
    if (last.current !== null && last.current !== r.active) {
      setFlash(true);
      const id = setTimeout(() => setFlash(false), 900);
      last.current = r.active;
      return () => clearTimeout(id);
    }
    last.current = r.active;
  }, [r]);
  if (!r) {
    return (
      <Section title={t('Live')} className="flxan-live">
        <Skeleton className="flxan-sk is-half" />
        <SkRows rows={5} />
      </Section>
    );
  }
  const max = Math.max(1, ...r.perMinute);
  const w = 100 / Math.max(1, r.perMinute.length);
  const list = (title: string, rows: { key: string; label: ReactNode; v: number }[]) => {
    if (!rows.length) return null;
    const m = Math.max(...rows.map((x) => x.v));
    return (
      <div className="flxan-live__list">
        <h3>{title}</h3>
        {rows.slice(0, 5).map((x) => (
          <div key={x.key}>
            <Share of={x.v} max={m}>
              {x.label}
            </Share>
            <strong className="flxpt-tabular">{n(x.v)}</strong>
          </div>
        ))}
      </div>
    );
  };
  return (
    <Section
      id="flxan-rt"
      className="flxan-live"
      title={
        <>
          <span className="flxan-live__dot" aria-hidden="true" />
          {t('Live')}
        </>
      }
      actions={<span className="flxpt-muted">{t('Refreshes every 5 sec')}</span>}
    >
      <div className="flxan-live__now">
        <div>
          <strong className={flash ? 'is-new' : undefined}>{n(r.active)}</strong>
          <small>{t('on the site now (last 5 min)')}</small>
        </div>
        <div>
          <strong>{n(r.visitors)}</strong>
          <small>
            {t('visitors in the last %s min', r.minutes)} · {t('%s page views', n(r.pageviews))}
          </small>
        </div>
      </div>
      <svg className="flxan-live__bars" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
        {r.perMinute.map((v, i) => {
          const h = (v / max) * 40;
          return (
            <rect key={i} x={i * w + w * 0.12} y={40 - h} width={w * 0.76} height={Math.max(h, v ? 1.5 : 0.6)} rx={1} className={v ? undefined : 'is-none'}>
              <title>{t('%1$s min ago: %2$s', r.perMinute.length - 1 - i, v)}</title>
            </rect>
          );
        })}
      </svg>
      <div className="flxan-live__axis">
        <small>{t('%s min ago', r.minutes)}</small>
        <small>{t('now')}</small>
      </div>
      {!r.visitors && <p className="flxpt-muted">{t('Nobody here right now')}</p>}
      {list(t('Pages'), r.pages.map((x) => ({ key: x.path, label: x.title, v: x.pageviews })))}
      {list(t('Referral links'), r.codes.map((x) => ({ key: x.code, label: x.label, v: x.visitors })))}
      {list(t('Countries'), r.countries.map((x) => ({ key: x.value, label: <><Flag cc={x.value} />{x.label}</>, v: x.visitors })))}
      {list(t('Referring sites'), r.referrers.map((x) => ({ key: x.host, label: x.host, v: x.pageviews })))}
    </Section>
  );
}

declare global {
  interface Window {
    FLXAN_WORLD?: { w: number; h: number; p: Record<string, string> };
  }
}

function WorldMap({ d }: { d: Report }) {
  const { t, n, locale } = useFmt();
  const items = (d.dims.find((x) => x.kind === 'COUNTRY')?.items ?? []).filter((x) => /^[A-Z]{2}$/.test(x.value));
  const W = typeof window !== 'undefined' ? window.FLXAN_WORLD : undefined;
  const by = new Map(items.map((x) => [x.value, x]));
  const max = Math.max(0, ...items.map((x) => x.visitors));
  const [tip, setTip] = useState<{ x: number; y: number; name: string; v: number } | null>(null);
  const list = items.slice(0, 10);
  return (
    <Section title={t('Visitors by country')} className="is-wide">
      <div className="flxan-map">
        <div className="flxan-map__svg">
          {W && (
            <svg viewBox={`0 0 ${W.w} ${W.h}`} role="img" aria-label={t('World map')}>
              {Object.entries(W.p).map(([cc, path]) => {
                const x = by.get(cc);
                const lvl = x && max ? Math.max(1, Math.ceil(Math.sqrt(x.visitors / max) * 5)) : 0;
                return (
                  <path
                    key={cc}
                    d={path}
                    data-level={lvl}
                    onMouseMove={(e) => {
                      const r = (e.currentTarget.ownerSVGElement?.parentElement as HTMLElement).getBoundingClientRect();
                      let name = x?.label ?? cc;
                      try {
                        if (!x) name = new Intl.DisplayNames([locale], { type: 'region' }).of(cc) ?? cc;
                      } catch {
                        /* keep the code */
                      }
                      setTip({ x: e.clientX - r.left, y: e.clientY - r.top - 8, name, v: x?.visitors ?? 0 });
                    }}
                    onMouseLeave={() => setTip(null)}
                  />
                );
              })}
            </svg>
          )}
          {tip && (
            <div className="flxan-tip" style={{ left: tip.x, top: tip.y }}>
              <strong>{tip.name}</strong>
              <br />
              {t('Visitors')}: {n(tip.v)}
            </div>
          )}
          <div className="flxan-map__legend">
            <small>{t('Few')}</small>
            {[1, 2, 3, 4, 5].map((l) => (
              <i key={l} data-level={l} />
            ))}
            <small>{t('Many')}</small>
          </div>
        </div>
        <BarTable
          rows={list}
          title={t('Country')}
          empty={t('No country data in this range.')}
          label={(x) => (
            <>
              <Flag cc={x.value} />
              {x.label}
            </>
          )}
          sort={(x) => x.visitors}
          cols={[{ head: t('Visitors'), cell: (x) => n(x.visitors) }]}
        />
      </div>
    </Section>
  );
}

function FunnelPanel({ d, filter, onRc }: { d: Report; filter: FlxAnalyticsFilterInput; onRc: (rc: string) => void }) {
  const { t, n, pct } = useFmt();
  const cfg = useConfig();
  const [by, setBy] = useState<FlxAnalyticsFunnelBy>('CHANNEL');
  const [fid, setFid] = useState(0);
  const base = d.funnel;
  const same = by === 'CHANNEL' && !fid;
  const q = useFlxQuery(FlxAnalyticsFunnel, { filter, id: fid || base.id || 0, by }, { enabled: !same, placeholderData: (p) => p });
  const F: Funnel = same ? base : (q.data?.flxAnalyticsFunnel ?? base);
  if (!base.found) return null;
  const first = F.steps[0]?.count ?? 0;
  const byLabel = cfg.funnelBy.find((x) => x.value === by.toLowerCase())?.label ?? '';
  return (
    <Section
      id="flxan-p-funnel"
      className="is-wide"
      title={t('Funnel: %s', F.name ?? '')}
      {...(base.funnels.length > 1
        ? {
            actions: (
              <SelectField className="flxan-pick" aria-label={t('Funnel')} value={fid || base.id || 0} onValueChange={(next) => setFid(Number(next))}>
                {base.funnels.map((f) => (
                  <SelectOption key={f.id} value={f.id}>
                    {f.name}
                  </SelectOption>
                ))}
              </SelectField>
            ),
          }
        : {})}
    >
      <Segmented size="sm" aria-label={t('Funnel')} value={by} onValueChange={setBy} options={cfg.funnelBy.map((o) => ({ value: o.value.toUpperCase() as FlxAnalyticsFunnelBy, label: o.label }))} />
      <ol className="flxan-funnel" data-busy={(q.isFetching && !same) || undefined} style={cssVar({ '--steps': F.steps.length })}>
        {F.steps.map((st, i) => (
          <li key={i}>
            <span className="flxan-funnel__name">
              <span aria-hidden="true">{i + 1}</span>
              {st.label}
            </span>
            <span className="flxan-funnel__bar" style={cssVar({ '--share': Math.max(first ? (st.count / first) * 100 : 0, st.count ? 2 : 0).toFixed(1) + '%' })} />
            <strong>{n(st.count)}</strong>
            <small>
              {pct(st.rate)}
              {i > 0 && st.drop > 0 && (
                <span className="flxan-delta is-bad" title={t('Lost since the previous step')}>
                  {' '}
                  {pct(-st.drop)}
                </span>
              )}
            </small>
          </li>
        ))}
      </ol>
      {!first && <EmptyBox title={t('No visits entered the funnel in this range.')} />}
      {F.groups.length > 0 && (
        <Table className="flxan-table flxan-groups">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{byLabel}</TableHead>
              {F.steps.map((st, i) => (
                <TableHead key={i} scope="col" className="flxpt-num" title={st.label}>
                  {i + 1}. {st.label}
                </TableHead>
              ))}
              <TableHead scope="col" className="flxpt-num">
                {t('Completion')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {F.groups.map((g) => {
              const open = F.by === 'RC' && !!g.value;
              return (
                <TableRow key={g.value} className={open ? 'flxan-open' : undefined} onClick={open ? () => onRc(g.value) : undefined}>
                  <TableCell className="flxan-lbl">
                    {F.by === 'COUNTRY' && <Flag cc={g.value} />}
                    {open ? (
                      <Button type="button" variant="link" size={null} className="flxan-go">
                        {g.label}
                      </Button>
                    ) : (
                      g.label
                    )}
                  </TableCell>
                  {g.counts.map((c, i) => (
                    <TableCell key={i} className="flxpt-num flxpt-tabular">
                      <span className="flxan-heat" style={cssVar({ '--share': (6 + (g.counts[0] ? c / g.counts[0] : 0) * 30).toFixed(1) + '%' })}>
                        {n(c)}
                      </span>
                    </TableCell>
                  ))}
                  <TableCell className="flxpt-num flxpt-tabular">
                    <strong>{pct(g.rate)}</strong>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <p className="flxpt-muted">
        {t('Each visitor counts at the furthest step they reached that day. You can change the steps under Settings › Funnels.')} {cfg.funnelSettingsUrl && <a href={cfg.funnelSettingsUrl}>{t('Funnel settings')}</a>}
      </p>
    </Section>
  );
}

function RefsPanel({ refs, onRc }: { refs: RefRow[]; onRc: (rc: string) => void }) {
  const { t, n, pf, dur, money, locale } = useFmt();
  const cfg = useConfig();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [form, setForm] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [touched, setTouched] = useState(false);
  const [out, setOut] = useState<{ url?: string; error?: string }>({});
  const [rename, setRename] = useState<RefRow | null>(null);
  const [del, setDel] = useState<RefRow | null>(null);
  const save = useFlxMutation(FlxAnalyticsRefSave, {
    onSuccess: (r) => {
      const p = r.flxAnalyticsRefSave;
      if (p?.errors.length) return setOut({ error: p.errors[0]?.message });
      if (p?.ref) setOut({ url: p.ref.url });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAnalyticsReport) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAnalyticsFunnel) });
    },
    onError: (e) => setOut({ error: e.message }),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const c = slug(code || name);
    if (!c) return;
    save.mutate({ input: { code: c, name: name.trim() } });
  };
  const max = Math.max(0, ...refs.map((x) => x.visitors));
  const columns: DataTableColumn<RefRow>[] = [
    {
      id: 'link',
      label: t('Link'),
      className: 'flxan-lbl flxpt-block',
      render: (x) => (
        <Share of={x.visitors} max={max}>
          <Button type="button" variant="link" size={null} className="flxan-go" title={t('Show what the visitors of this link did')} onClick={() => onRc(x.code)}>
            {x.label}
          </Button>{' '}
          <small>?r={x.code}</small>
        </Share>
      ),
    },
    { id: 'visitors', label: t('Visitors'), className: 'flxpt-num', render: (x) => n(x.visitors) },
    { id: 'visits', label: t('Visits'), className: 'flxpt-num', render: (x) => n(x.sessions) },
    { id: 'pages', label: t('Pages / visit'), className: 'flxpt-num', render: (x) => pf(x.pagesPer) },
    { id: 'time', label: t('Avg. time'), className: 'flxpt-num', render: (x) => dur(x.avgDuration) },
    { id: 'step', label: t('Furthest step'), render: (x) => (x.deepest ? <StatusBadge title={x.deepestLabel}>{x.deepest + '. ' + x.deepestLabel}</StatusBadge> : '—') },
    { id: 'donations', label: t('Donations'), className: 'flxpt-num', render: (x) => (x.donations ? n(x.donations) + ' · ' + money(x.amount) : '—') },
    {
      id: 'actions',
      label: t('Actions'),
      className: 'flxpt-num',
      locked: true,
      render: (x) => (
        <span className="flxpt-row is-tight is-end">
          <CopyButton text={x.url} />
          {cfg.canManageRefs && (
            <>
              <Button variant="ghost" size="icon-sm" type="button" title={t('Rename')} aria-label={t('Rename') + ' · ' + x.label} onClick={() => setRename(x)}>
                <Pencil aria-hidden="true" />
              </Button>
              {x.name && (
                <Button variant="ghost" size="icon-sm" type="button" title={t('Remove name')} aria-label={t('Remove name') + ' · ' + x.label} onClick={() => setDel(x)}>
                  <Trash2 aria-hidden="true" />
                </Button>
              )}
            </>
          )}
        </span>
      ),
    },
  ];
  return (
    <div id="flxan-p-codes" className="is-wide flxan-refs">
      <DataTable<RefRow>
        id="flxan-refs"
        label={t('Referral links')}
        locale={locale}
        header={
          <>
            <div className="flxpt-row">
              <h2 className="flxpt-head">{t('Referral links')}</h2>
              {cfg.canManageRefs && (
                <Button size="sm" type="button" className="is-last" aria-expanded={form} onClick={() => setForm(!form)}>
                  <Plus aria-hidden="true" />
                  {t('New link')}
                </Button>
              )}
            </div>
            {form && (
              <form className="flxan-newref" onSubmit={submit}>
                <Field label={t('Name')}>
                  <Input
                    type="text"
                    maxLength={80}
                    placeholder={t('Name (e.g. Ayşe\'s Instagram)')}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!touched) setCode(slug(e.target.value));
                    }}
                    autoFocus
                  />
                </Field>
                <Field label={t('Code')}>
                  <Input type="text" maxLength={32} placeholder={t('Code (e.g. ayse-ig)')} value={code} onChange={(e) => (setTouched(true), setCode(e.target.value))} />
                </Field>
                <Button type="submit" disabled={save.isPending}>
                  {t('Save')}
                </Button>
                {out.error && <Note kind="bad">{out.error}</Note>}
                {out.url && (
                  <Note kind="ok" action={<CopyButton text={out.url} />}>
                    <code>{out.url}</code>
                  </Note>
                )}
              </form>
            )}
          </>
        }
        rows={refs}
        rowId={(x) => x.code}
        columns={columns}
        features={['resizing', 'reordering']}
        status={
          refs.length ? undefined : (
            <EmptyBox
              icon={Link2}
              title={t('No referral links yet. Add ?r=code to the end of the address wherever you share the site (e.g. %s); give it a name here and reports show that name.', cfg.homeUrl.replace(/\/$/, '') + '/?r=ayse-ig')}
            />
          )
        }
      />
      <p className="flxpt-muted">{t('A person who arrives through the link gets a 30-day cookie; their later pages, later days and donation count for that code. Click a row to filter the whole screen to people who came through that link.')}</p>
      {rename && <PromptDialog title={t('Name for "%s"', rename.code)} value={rename.name} onDone={(v) => save.mutate({ input: { code: rename.code, name: v.trim() } })} onClose={() => setRename(null)} />}
      {del && <ConfirmDialog text={t('Remove the name? Statistics stay and show the code.')} action={t('Remove name')} onYes={() => save.mutate({ input: { code: del.code, delete: true } })} onClose={() => setDel(null)} />}
    </div>
  );
}

function DimTabs({ id, title, kinds, d, cur, setCur, more }: { id: string; title: string; kinds: string[]; d: Report; cur: DimKind; setCur: (k: DimKind) => void; more: (k: DimKind, title: string) => void }) {
  const { t, n } = useFmt();
  const cfg = useConfig();
  const avail = kinds.filter((k) => k !== 'country' || (d.dims.find((x) => x.kind === 'COUNTRY')?.items.length ?? 0) > 0);
  const label = (k: string) => cfg.kinds.find((o) => o.value === k)?.label ?? k;
  const active = avail.includes(Object.keys(KIND_KEY).find((k) => KIND_KEY[k] === cur) ?? '') ? cur : KIND_KEY[avail[0]!]!;
  const dim = d.dims.find((x) => x.kind === active);
  const key = Object.keys(KIND_KEY).find((k) => KIND_KEY[k] === active) ?? '';
  return (
    <Section id={'flxan-p-' + id} title={title}>
      <Segmented size="sm" aria-label={title} value={key} onValueChange={(k) => setCur(KIND_KEY[k]!)} options={avail.map((k) => ({ value: k, label: label(k) }))} />
      <BarTable rows={dim?.items ?? []} title={label(key)} label={(r) => r.label} sort={(r) => r.pageviews} cols={[{ head: t('Visitors'), cell: (r) => n(r.visitors) }, { head: t('Views'), cell: (r) => n(r.pageviews), second: true }]} />
      <More total={dim?.total ?? 0} shown={dim?.items.length ?? 0} onClick={() => more(active, label(key))} />
    </Section>
  );
}

function EventsPanel({ d, filter, name, setName, more }: { d: Report; filter: FlxAnalyticsFilterInput; name: string; setName: (n: string) => void; more: (name: string) => void }) {
  const { t, n, money } = useFmt();
  const q = useFlxQuery(FlxAnalyticsEvents, { filter, name, first: 10 }, { enabled: !!name, placeholderData: (p) => p });
  const data = name ? q.data?.flxAnalyticsEvents : undefined;
  const rows = name ? (data?.nodes ?? []) : d.events.items;
  const total = name ? (data?.totalCount ?? 0) : d.events.total;
  if (!d.eventSummary.length) {
    return (
      <Section title={t('Clicks and conversions')} className="is-wide">
        <p className="flxpt-muted">{t('No events in this range. Outbound links, downloads, phone/WhatsApp clicks, searches and donations show up here.')}</p>
      </Section>
    );
  }
  const donation = name === 'donation';
  return (
    <Section title={t('Clicks and conversions')} className="is-wide">
      <Segmented
        size="sm"
        aria-label={t('Clicks and conversions')}
        value={name}
        onValueChange={setName}
        options={[
          { value: '', label: t('All') },
          ...d.eventSummary.map((e) => ({
            value: e.name,
            label: (
              <>
                {e.label}
                <small>{n(e.hits) + (e.amount ? ' · ' + money(e.amount) : '')}</small>
              </>
            ),
          })),
        ]}
      />
      <BarTable
        rows={rows}
        title={t('Event')}
        label={(r) => (name ? '' : r.label + ' · ') + (r.param || '—')}
        sort={(r) => r.hits}
        cols={donation ? [{ head: t('Count'), cell: (r) => n(r.hits) }, { head: t('Amount'), cell: (r) => money(r.amount), second: true }] : [{ head: t('Count'), cell: (r) => n(r.hits) }, { head: t('Unique'), cell: (r) => n(r.uniques), second: true }]}
      />
      <More total={total} shown={rows.length} onClick={() => more(name)} />
    </Section>
  );
}

/* ----------------------------------------------------------------- modals */

type ListCfg = { kind: 'pages' | 'referrers' | 'notfound' | 'dim' | 'events'; title: string; dim?: DimKind; name?: string };

/** "See all": a searchable list loaded 50 at a time. */
function ListModal({ cfg, filter, onClose, onPage }: { cfg: ListCfg; filter: FlxAnalyticsFilterInput; onClose: () => void; onPage: (r: PageRow) => void }) {
  const { t, n, money } = useFmt();
  const { client } = useGraphQL();
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 350);
  type Row = Record<string, unknown>;
  const [state, setState] = useState<{ items: Row[]; total: number; after: string | null; more: boolean; loading: boolean; error: boolean }>({ items: [], total: 0, after: null, more: false, loading: true, error: false });
  const seq = useRef(0);
  const load = (after: string | null, reset: boolean) => {
    const my = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: false, ...(reset ? { items: [] } : {}) }));
    const vars = { filter, first: 50, after };
    const run = async (): Promise<{ nodes: Row[]; totalCount: number | null; pageInfo: { hasNextPage: boolean; endCursor: string | null } }> => {
      if (cfg.kind === 'referrers') return (await client.request(FlxAnalyticsReferrers, { ...vars, q: dq })).flxAnalyticsReferrers;
      if (cfg.kind === 'dim') return (await client.request(FlxAnalyticsBreakdown, { ...vars, kind: cfg.dim! })).flxAnalyticsBreakdown;
      if (cfg.kind === 'events') return (await client.request(FlxAnalyticsEvents, { ...vars, name: cfg.name || '' })).flxAnalyticsEvents;
      return (await client.request(FlxAnalyticsPages, { ...vars, q: dq, only404: cfg.kind === 'notfound' })).flxAnalyticsPages;
    };
    run()
      .then((r) => {
        if (my !== seq.current) return;
        setState((s) => ({ items: reset ? r.nodes : [...s.items, ...r.nodes], total: r.totalCount ?? 0, after: r.pageInfo.endCursor, more: r.pageInfo.hasNextPage, loading: false, error: false }));
      })
      .catch(() => my === seq.current && setState((s) => ({ ...s, loading: false, error: true })));
  };
  useEffect(() => load(null, true), [dq]); // eslint-disable-line react-hooks/exhaustive-deps
  const searchable = cfg.kind === 'pages' || cfg.kind === 'referrers' || cfg.kind === 'notfound';
  const cols2 = [{ head: t('Visitors'), cell: (r: Row) => n(r.visitors as number) }, { head: t('Views'), cell: (r: Row) => n(r.pageviews as number), second: true }];
  return (
    <FormDialog title={cfg.title} onClose={onClose} size="lg">
      {searchable && <Input type="search" aria-label={t('Search')} placeholder={t('Search')} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />}
      {state.error ? (
        <Note kind="bad">{t('Could not load. Try again in a moment.')}</Note>
      ) : state.loading && !state.items.length ? (
        <SkRows rows={6} />
      ) : cfg.kind === 'referrers' ? (
        <BarTable rows={state.items} title={t('Site')} label={(r) => <>{r.host as string} <small>{r.channelLabel as string}</small></>} sort={(r) => r.visitors as number} onRow={(r) => window.open('https://' + (r.host as string), '_blank', 'noopener')} cols={cols2} />
      ) : cfg.kind === 'dim' ? (
        <BarTable rows={state.items} title={cfg.title} label={(r) => r.label as string} sort={(r) => r.pageviews as number} cols={cols2} />
      ) : cfg.kind === 'events' ? (
        <BarTable
          rows={state.items}
          title={t('Event')}
          label={(r) => (cfg.name ? '' : (r.label as string) + ' · ') + ((r.param as string) || '—')}
          sort={(r) => r.hits as number}
          cols={cfg.name === 'donation' ? [{ head: t('Count'), cell: (r) => n(r.hits as number) }, { head: t('Amount'), cell: (r) => money(r.amount as number), second: true }] : [{ head: t('Count'), cell: (r) => n(r.hits as number) }, { head: t('Unique'), cell: (r) => n(r.uniques as number), second: true }]}
        />
      ) : (
        <BarTable rows={state.items} title={cfg.kind === 'notfound' ? t('Address') : t('Pages')} label={(r) => (cfg.kind === 'notfound' ? (r.path as string) : <PageLabel r={r as unknown as PageRow} />)} sort={(r) => r.pageviews as number} onRow={cfg.kind === 'pages' ? (r) => onPage(r as unknown as PageRow) : undefined} cols={cols2} />
      )}
      {state.more && (
        <div className="flxpt-row is-end">
          <Button variant="outline" size="sm" type="button" aria-disabled={state.loading} onClick={() => !state.loading && load(state.after, false)}>
            {t('Load more')}
          </Button>
        </div>
      )}
    </FormDialog>
  );
}

function PageModal({ target, title, filter, range, group, onClose }: { target: string; title: string; filter: FlxAnalyticsFilterInput; range?: Report['range']; group?: 'DAY' | 'WEEK' | 'MONTH'; onClose: () => void }) {
  const { t, n } = useFmt();
  const cfg = useConfig();
  const q = useFlxQuery(FlxAnalyticsPage, { filter, target });
  const r = q.data?.flxAnalyticsPage;
  const items = r ? (range && (group ?? 'DAY') === 'DAY' ? fillDays(r.series, range.start, range.end) : r.series) : [];
  return (
    <FormDialog title={title} onClose={onClose} size="lg">
      {q.isError ? (
        <Note kind="bad">{t('Could not load. Try again in a moment.')}</Note>
      ) : !r ? (
        <SkRows rows={5} />
      ) : (
        <>
          <StatGroup>
            <Stat icon={<Users aria-hidden="true" />} label={t('Visitors')} value={n(r.visitors)} />
            <Stat icon={<Eye aria-hidden="true" />} label={t('Views')} value={n(r.pageviews)} />
          </StatGroup>
          <BarChart items={items} group="DAY" height={200} />
          <p className="flxpt-muted">
            {r.paths.map((p, i) => (
              <span key={p}>
                {i > 0 && ' · '}
                <a href={cfg.homeUrl.replace(/\/$/, '') + p} target="_blank" rel="noopener noreferrer">
                  {p}
                </a>
              </span>
            ))}
          </p>
        </>
      )}
    </FormDialog>
  );
}
