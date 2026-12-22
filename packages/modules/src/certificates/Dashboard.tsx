// Dashboard: saplings, certificates, people and deliveries of a period.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DatePicker, Tabs } from '@fluxwp/ui';
import { Button, Card, CardContent, SelectField, SelectGroup, SelectLabel, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxCertificateStats, FlxCertificateStatsMeta } from '@fluxwp/graphql/operations';
import type { FlxCertificateStatsQuery } from '@fluxwp/graphql/types';
import { msg, type Translate } from './i18n';
import { Bars, useTip, type Tip } from './chart';
import { HeadActions, Link, LoadError, Section, Skeleton, useHead } from './shared';

type Stats = FlxCertificateStatsQuery['flxCertificateStats'];
type Metric = 'fidan' | 'certs' | 'cum';
interface Filters {
  preset: string;
  from: string;
  to: string;
  ref: string;
  tpl: string;
  event: string;
  metric: Metric;
}
type Fmt = ReturnType<typeof formats>;

/** The dashboard remembers its filters in this browser, under the name the classic page used. */
const STORE = 'flxs_dash';
const PRESETS: [string, string][] = [
  ['today', msg('Today')],
  ['7', msg('7 days')],
  ['30', msg('30 days')],
  ['90', msg('90 days')],
  ['month', msg('This month')],
  ['year', msg('This year')],
  ['all', msg('All')],
];
const STATUS: ['sent' | 'failed' | 'waiting' | 'cancelled', string][] = [
  ['sent', msg('Sent')],
  ['failed', msg('Failed')],
  ['waiting', msg('Waiting')],
  ['cancelled', msg('Cancelled')],
];

function readFilters(event: string | null): Filters {
  const f: Filters = { preset: '30', from: '', to: '', ref: '', tpl: '', event: '', metric: 'fidan' };
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORE) || '{}');
    if (saved && typeof saved === 'object') {
      const s = saved as Record<string, unknown>;
      for (const k of ['preset', 'from', 'to', 'ref', 'tpl', 'event'] as const) if (typeof s[k] === 'string') f[k] = s[k];
      if (s.metric === 'certs' || s.metric === 'cum') f.metric = s.metric;
    }
  } catch {
    // Private mode or a broken value: start with the defaults.
  }
  if (f.preset !== 'custom' && !PRESETS.some(([p]) => p === f.preset)) f.preset = '30';
  return event === null ? f : { ...f, event, preset: 'all' };
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function parseKey(key: string): Date {
  const [y = 0, m = 1, d = 1] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** First and last day of a preset; '' as the first day means "from the first certificate". */
function rangeOf(f: Filters): [string, string] {
  const today = new Date();
  const from = new Date(today);
  if (f.preset === 'custom') return [f.from, f.to];
  if (f.preset === 'all') return ['', ymd(today)];
  if (f.preset === 'month') from.setDate(1);
  else if (f.preset === 'year') from.setMonth(0, 1);
  else if (f.preset !== 'today') from.setDate(from.getDate() - (Number(f.preset) - 1));
  return [ymd(from), ymd(today)];
}

function formats(locale: string) {
  const date = (key: string, options: Intl.DateTimeFormatOptions) => parseKey(key).toLocaleDateString(locale, options);
  const year = (key: string): Intl.DateTimeFormatOptions => (parseKey(key).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {});
  return {
    n: (x: number) => x.toLocaleString(locale),
    one: (x: number) => x.toLocaleString(locale, { maximumFractionDigits: 1 }),
    percent: (x: number) => x.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 0 }),
    tick: (key: string, month: boolean) => date(key, month ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' }),
    long: (key: string, month: boolean) => date(key, month ? { month: 'long', year: 'numeric' } : { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    best: (key: string, month: boolean) => date(key, month ? { month: 'long', year: 'numeric' } : { weekday: 'long', month: 'long', day: 'numeric' }),
    day: (key: string) => date(key, { day: 'numeric', month: 'long', ...year(key) }),
    /** 0 = Monday. */
    weekday: (i: number, style: 'long' | 'short') => new Intl.DateTimeFormat(locale, { weekday: style }).format(new Date(2024, 0, 1 + i)),
  };
}

export function Dashboard({ t, q }: { t: Translate; q: URLSearchParams }) {
  const { i18n } = useTranslation();
  const fmt = useMemo(() => formats(i18n.language), [i18n.language]);
  const asked = q.get('event');
  const [saved, setSaved] = useState<Filters>(() => readFilters(asked));
  const [table, setTable] = useState(false);
  const meta = useFlxQuery(FlxCertificateStatsMeta, {}).data?.flxCertificateStatsMeta;
  const events = meta?.events ?? [];
  // A remembered event that has been deleted since is no filter.
  const known = !meta || saved.event === '' || saved.event === '0' || events.some((e) => String(e.id) === saved.event);
  const f = known ? saved : { ...saved, event: '' };
  const [from, to] = rangeOf(f);
  const ready = f.preset !== 'custom' || (from !== '' && to !== '');
  const stats = useFlxQuery(
    FlxCertificateStats,
    { from, to, referrerId: f.ref === '' ? null : Number(f.ref), templateId: f.tpl === '' ? null : Number(f.tpl), eventId: f.event === '' ? null : Number(f.event) },
    { enabled: ready, placeholderData: (old) => old },
  );
  const s = stats.data?.flxCertificateStats;
  const { tip, node, box } = useTip();
  useHead(t('Dashboard'), meta ? (meta.ownOnly ? t('Only certificates that you created.') : t('Sapling donations, certificates and deliveries.')) : undefined);

  const set = (change: Partial<Filters>) => {
    const next = { ...f, ...change };
    setSaved(next);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      // Not remembered; the page still works.
    }
  };
  const shownFrom = f.preset === 'all' ? (s?.from ?? '') : from;
  const open = events.filter((e) => e.status === 'OPEN');
  const archive = events.filter((e) => e.status !== 'OPEN');
  return (
    <>
      <HeadActions>
        <Link variant="default" to="new">
          {t('New certificate')}
        </Link>
      </HeadActions>
      <div className={'flxs-dash' + (stats.isFetching ? ' is-busy' : '')} ref={box} aria-busy={stats.isFetching}>
        <div className="flxs-dash__filters">
          <Tabs size="seg" items={PRESETS.map(([p, label]) => ({ id: p, label: t(label) }))} current={f.preset} onChange={(preset) => set({ preset })} />
          <span className="flxs-dash__dates">
            <DatePicker value={shownFrom} max={to || undefined} quick={false} placeholder={t('Start date')} aria-label={t('Start date')} onChange={(v) => set({ preset: 'custom', from: v, to })} />
            <span aria-hidden="true">–</span>
            <DatePicker value={to} min={shownFrom || undefined} quick={false} placeholder={t('End date')} aria-label={t('End date')} onChange={(v) => set({ preset: 'custom', from: shownFrom, to: v })} />
          </span>
          {events.length ? (
            <SelectField aria-label={t('Event')} value={f.event} onValueChange={(value) => set({ event: value, ...(Number(value) ? { preset: 'all' } : {}) })}>
              <SelectOption value="">{t('All events')}</SelectOption>
              {open.map((e) => (
                <SelectOption key={e.id} value={e.id}>
                  {e.name}
                </SelectOption>
              ))}
              {archive.length ? (
                <SelectGroup>
                  <SelectLabel>{t('Archive')}</SelectLabel>
                  {archive.map((e) => (
                    <SelectOption key={e.id} value={e.id}>
                      {e.name}
                    </SelectOption>
                  ))}
                </SelectGroup>
              ) : null}
              <SelectOption value="0">{t('Without an event')}</SelectOption>
            </SelectField>
          ) : null}
          <SelectField aria-label={t('Referring staff')} value={f.ref} onValueChange={(value) => set({ ref: value })}>
            <SelectOption value="">{t('All staff')}</SelectOption>
            <SelectOption value="0">{t('Without a referrer')}</SelectOption>
            {meta?.referrers.map((r) => (
              <SelectOption key={r.id} value={r.id}>
                {r.name}
              </SelectOption>
            ))}
          </SelectField>
          {(meta?.templates.length ?? 0) > 1 ? (
            <SelectField aria-label={t('Template')} value={f.tpl} onValueChange={(value) => set({ tpl: value })}>
              <SelectOption value="">{t('All templates')}</SelectOption>
              {meta?.templates.map((r) => (
                <SelectOption key={r.id} value={r.id}>
                  {r.name}
                </SelectOption>
              ))}
            </SelectField>
          ) : null}
          <Button variant="outline" type="button" disabled={!s} onClick={() => s && download(t, s)}>
            <span className="dashicons dashicons-download" aria-hidden="true" /> CSV
          </Button>
        </div>
        {stats.isError ? <LoadError t={t} error={new Error(t('Could not load data:') + ' ' + stats.error.message)} onRetry={() => void stats.refetch()} /> : null}
        {s ? (
          <div className="flxs-dash__body">
            <Top t={t} fmt={fmt} s={s} />
            <Main t={t} fmt={fmt} s={s} tip={tip} metric={f.metric} onMetric={(metric) => set({ metric })} table={table} onTable={() => setTable(!table)} />
            <div className="flxs-dash__grid">
              <Panel title={t('Days of the week')} sub={t('Saplings by day of the week')}>
                {s.certificates ? (
                  <Bars
                    height={210}
                    maxBar={40}
                    aria={t('Saplings by day of the week')}
                    format={fmt.n}
                    tip={tip}
                    items={s.weekdays.map((d, i) => ({ value: d.saplings, label: fmt.weekday(i, 'short'), tip: <PointTip t={t} fmt={fmt} title={fmt.weekday(i, 'long')} p={d} /> }))}
                  />
                ) : (
                  <Empty text={t('No data.')} />
                )}
              </Panel>
              <Panel title={t('Deliveries')} sub={t('Channel and status')}>
                <Deliveries t={t} fmt={fmt} s={s} tip={tip} />
              </Panel>
              <Panel title={t('Referring staff')} sub={t('Saplings · certificates')}>
                <Shares t={t} fmt={fmt} list={s.byReferrer} />
              </Panel>
              <Panel title={t('Templates')}>
                <Shares t={t} fmt={fmt} list={s.byTemplate} />
              </Panel>
              {!s.event && events.length ? (
                <Panel title={t('Events')} sub={t('Saplings · certificates')}>
                  <Shares t={t} fmt={fmt} list={s.byEvent} />
                </Panel>
              ) : null}
            </div>
            <Panel title={t('Top sapling donors')} sub={t('Top 10')}>
              <TopPeople t={t} fmt={fmt} s={s} />
            </Panel>
          </div>
        ) : stats.isError ? null : (
          <Skeleton t={t} rows={8} />
        )}
        {node}
      </div>
    </>
  );
}

function Panel({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <Section
      title={
        <>
          {title} {sub ? <small>{sub}</small> : null}
        </>
      }
    >
      {children}
    </Section>
  );
}

const Empty = ({ text }: { text: string }) => <div className="flxs-empty-chart">{text}</div>;

function PointTip({ t, fmt, title, p, total }: { t: Translate; fmt: Fmt; title: string; p: { saplings: number; certificates: number }; total?: number }) {
  return (
    <>
      <strong>{title}</strong>
      <div>
        {t('Saplings')} <b>{fmt.n(p.saplings)}</b>
      </div>
      <div>
        {t('Certificates')} <b>{fmt.n(p.certificates)}</b>
      </div>
      {total === undefined ? null : (
        <div>
          {t('Total')} <b>{fmt.n(total)}</b>
        </div>
      )}
    </>
  );
}

function Delta({ t, fmt, now, before }: { t: Translate; fmt: Fmt; now: number; before: number }) {
  if (!before && !now) return null;
  if (!before) return <span className="flxs-delta is-up">▲ {t('new')}</span>;
  const p = Math.round(((now - before) / before) * 100);
  if (!p) return <span className="flxs-delta">= {t('Same as the previous period')}</span>;
  return (
    <span className={'flxs-delta ' + (p > 0 ? 'is-up' : 'is-down')}>
      {p > 0 ? '▲' : '▼'} {fmt.percent(Math.abs(p) / 100)}
    </span>
  );
}

function Kpi({ label, value, children }: { label: string; value: ReactNode; children?: ReactNode }) {
  return (
    <Card size="sm" className="flxs-kpi">
      <CardContent>
        <div className="flxs-kpi__label">{label}</div>
        <div className="flxs-kpi__value">{value}</div>
        <div className="flxs-kpi__sub">{children ?? '\u00a0'}</div>
      </CardContent>
    </Card>
  );
}

const period = (fmt: Fmt, s: Stats) => (s.from === s.to ? fmt.day(s.from) : fmt.day(s.from) + ' – ' + fmt.day(s.to));

function Top({ t, fmt, s }: { t: Translate; fmt: Fmt; s: Stats }) {
  const month = s.unit === 'MONTH';
  const sum = (k: 'sent' | 'failed' | 'waiting') => s.deliveries.reduce((a, m) => a + m[k], 0);
  const sent = sum('sent');
  const failed = sum('failed');
  const waiting = sum('waiting');
  return (
    <div className="flxs-dash__top">
      <div className="flxs-hero">
        <div className="flxs-hero__label">{s.event ? s.event.name + (s.event.status === 'OPEN' ? '' : ' (' + t('archived') + ')') + ' · ' + t('Saplings collected') : t('Saplings gifted to date')}</div>
        <div className="flxs-hero__value">{fmt.n(s.allSaplings)}</div>
        <div className="flxs-hero__sub">{t('%2$s saplings during %1$s', period(fmt, s), fmt.n(s.saplings))}</div>
        {s.event?.target ? (
          <div className="flxs-hero__goal">
            <div className="flxs-event__bar">
              <span style={{ width: Math.min(100, (s.allSaplings / s.event.target) * 100) + '%' }} />
            </div>
            <small>
              {t('Sapling goal')}: {fmt.n(s.event.target)} · {fmt.percent(s.allSaplings / s.event.target)}
            </small>
          </div>
        ) : null}
        <span className="flxs-hero__leaf" aria-hidden="true" />
      </div>
      <div className="flxs-kpis">
        <Kpi label={t('Saplings')} value={fmt.n(s.saplings)}>
          <Delta t={t} fmt={fmt} now={s.saplings} before={s.previousSaplings} /> <small>{t('Compared with the previous %s days', fmt.n(s.days))}</small>
        </Kpi>
        <Kpi label={t('Certificates')} value={fmt.n(s.certificates)}>
          <Delta t={t} fmt={fmt} now={s.certificates} before={s.previousCertificates} /> {s.revoked ? <small>{t('Excluding %s revoked', fmt.n(s.revoked))}</small> : '\u00a0'}
        </Kpi>
        <Kpi label={t('People')} value={fmt.n(s.people)}>
          {s.newPeople ? t('%s first-time recipients', fmt.n(s.newPeople)) : t('No new people')}
        </Kpi>
        <Kpi label={t('Per certificate')} value={s.certificates ? fmt.one(s.saplings / s.certificates) : '–'}>
          {t('Average saplings')}
        </Kpi>
        <Kpi
          label={month ? t('Busiest month') : t('Busiest day')}
          value={
            s.busiest ? (
              <>
                {fmt.n(s.busiest.saplings)} <small>{t('Saplings')}</small>
              </>
            ) : (
              '–'
            )
          }
        >
          {s.busiest ? fmt.best(s.busiest.key, month) : undefined}
        </Kpi>
        <Kpi label={t('Delivery')} value={sent + failed ? fmt.percent(Math.round((sent / (sent + failed)) * 100) / 100) : '–'}>
          {t('%s sent', fmt.n(sent))}
          {failed ? (
            <>
              {' · '}
              <span className="flxs-danger">{t('%s failed', fmt.n(failed))}</span>
            </>
          ) : null}
          {waiting ? ' · ' + t('%s waiting', fmt.n(waiting)) : null}
        </Kpi>
      </div>
    </div>
  );
}

interface MainProps {
  t: Translate;
  fmt: Fmt;
  s: Stats;
  tip: Tip;
  metric: Metric;
  onMetric: (m: Metric) => void;
  table: boolean;
  onTable: () => void;
}

function Main({ t, fmt, s, tip, metric, onMetric, table, onTable }: MainProps) {
  const month = s.unit === 'MONTH';
  let sum = 0;
  const rows = s.series.map((p) => ({ ...p, total: (sum += p.saplings) }));
  const title = metric === 'fidan' ? (month ? t('Monthly saplings') : t('Daily saplings')) : month ? t('Monthly certificates') : t('Daily certificates');
  const metrics: [Metric, string][] = [
    ['fidan', msg('Saplings')],
    ['certs', msg('Certificates')],
    ['cum', msg('Cumulative')],
  ];
  return (
    <Section
      className="flxs-dash__main"
      title={
        <>
          {metric === 'cum' ? t('Total saplings') : title} <small>{period(fmt, s)}</small>
        </>
      }
      end={
        <div className="flxs-card__acts">
          <Tabs size="seg" items={metrics.map(([m, label]) => ({ id: m, label: t(label) }))} current={metric} onChange={onMetric} />
          <Button variant="outline" size="sm" type="button" onClick={onTable}>
            {table ? t('Chart') : t('Table')}
          </Button>
        </div>
      }
    >
      {table ? (
        <div className="flxs-dash__tablewrap">
          <Table className="flxs-dtable">
            <TableHeader>
              <TableRow>
                <TableHead>{month ? t('Month') : t('Day')}</TableHead>
                <TableHead className="num">{t('Saplings')}</TableHead>
                <TableHead className="num">{t('Certificates')}</TableHead>
                <TableHead className="num">{t('Total saplings')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.key}>
                  <TableCell>{fmt.long(r.key, month)}</TableCell>
                  <TableCell className="num">{fmt.n(r.saplings)}</TableCell>
                  <TableCell className="num">{fmt.n(r.certificates)}</TableCell>
                  <TableCell className="num">{fmt.n(r.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : s.certificates ? (
        <Bars
          aria={t('Daily saplings chart')}
          format={fmt.n}
          tip={tip}
          line={metric === 'cum'}
          average={metric === 'cum' ? undefined : (v) => t('Avg.') + ' ' + fmt.one(v)}
          items={rows.map((r) => ({
            value: metric === 'cum' ? r.total : metric === 'certs' ? r.certificates : r.saplings,
            label: fmt.tick(r.key, month),
            tip: <PointTip t={t} fmt={fmt} title={fmt.long(r.key, month)} p={r} total={metric === 'cum' ? r.total : undefined} />,
          }))}
        />
      ) : (
        <Empty text={t('No certificates in this period.')} />
      )}
    </Section>
  );
}

function Shares({ t, fmt, list }: { t: Translate; fmt: Fmt; list: Stats['byReferrer'] }) {
  if (!list.length) return <Empty text={t('No certificates in this period.')} />;
  const max = Math.max(1, ...list.map((x) => x.saplings));
  return (
    <div className="flxs-hb">
      {list.slice(0, 12).map((x) => (
        <div key={x.id} className="flxs-hb__row" title={t('%1$s: %2$s saplings, %3$s certificates', x.name, fmt.n(x.saplings), fmt.n(x.certificates))}>
          <div className="flxs-hb__name">{x.name}</div>
          <div className="flxs-hb__track">
            <span style={{ width: Math.max(x.saplings ? 2 : 0, (x.saplings / max) * 100) + '%' }} />
          </div>
          <div className="flxs-hb__val">
            <b>{fmt.n(x.saplings)}</b> <small>· {fmt.n(x.certificates)}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

function Deliveries({ t, fmt, s, tip }: { t: Translate; fmt: Fmt; s: Stats; tip: Tip }) {
  const sum = (m: Stats['deliveries'][number]) => m.sent + m.failed + m.waiting + m.cancelled;
  const max = Math.max(0, ...s.deliveries.map(sum));
  if (!max) return <Empty text={t('No deliveries in this period.')} />;
  return (
    <>
      <div className="flxs-legend">
        {STATUS.map(([k, label]) => [k, label, s.deliveries.reduce((a, m) => a + m[k], 0)] as const)
          .filter(([, , n]) => n)
          .map(([k, label, n]) => (
            <span key={k}>
              <i className={'flxs-st flxs-st--' + k} />
              {t(label)} <b>{fmt.n(n)}</b>
            </span>
          ))}
      </div>
      <div className="flxs-hb">
        {s.deliveries.map((m) => (
          <div key={m.label} className="flxs-hb__row">
            <div className="flxs-hb__name">{m.label}</div>
            <div className="flxs-hb__track flxs-hb__track--stack">
              {STATUS.filter(([k]) => m[k]).map(([k, label]) => (
                <span key={k} className={'flxs-st--' + k} style={{ width: (m[k] / max) * 100 + '%' }} onMouseMove={(e) => tip(m.label + ' · ' + t(label) + ': ' + fmt.n(m[k]), e)} onMouseLeave={() => tip(null)} />
              ))}
            </div>
            <div className="flxs-hb__val">
              <b>{fmt.n(sum(m))}</b>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function TopPeople({ t, fmt, s }: { t: Translate; fmt: Fmt; s: Stats }) {
  if (!s.top.length) return <Empty text={t('No people registered in this period.')} />;
  return (
    <Table className="flxs-dtable flxs-top">
      <TableHeader>
        <TableRow>
          <TableHead>#</TableHead>
          <TableHead>{t('People')}</TableHead>
          <TableHead className="ph">{t('Phone')}</TableHead>
          <TableHead className="num">{t('Certificates')}</TableHead>
          <TableHead className="num">{t('Saplings')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {s.top.map((p, i) => (
          <TableRow key={p.id}>
            <TableCell>{i + 1}</TableCell>
            <TableCell>
              <Link to={'person/' + p.id}>{p.name}</Link>
            </TableCell>
            <TableCell className="flxs-muted ph">{p.phone}</TableCell>
            <TableCell className="num">{fmt.n(p.certificates)}</TableCell>
            <TableCell className="num">
              <b>{fmt.n(p.saplings)}</b>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** CSV of what the page shows: the series, then the shares. Excel opens it with ; and a byte order mark. */
function download(t: Translate, s: Stats) {
  const counts = [t('Saplings'), t('Certificates')];
  const share = (title: string, list: Stats['byReferrer']): (string | number)[][] => [[], [title, ...counts], ...list.map((x) => [x.name, x.saplings, x.certificates])];
  const rows: (string | number)[][] = [
    [s.unit === 'MONTH' ? t('Month') : t('Day'), ...counts],
    ...s.series.map((x) => [x.key, x.saplings, x.certificates]),
    ...share(t('Referring staff'), s.byReferrer),
    ...share(t('Event'), s.byEvent),
    ...share(t('Template'), s.byTemplate),
  ];
  const cell = (v: string | number) => {
    // A name that starts like a formula stays text in the spreadsheet.
    const text = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : String(v);
    return /[;"\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'fidan-dashboard-' + s.from + '_' + s.to + '.csv';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
