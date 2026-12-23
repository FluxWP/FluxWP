// Flux Analytics screens: shared pieces (formatting, filters in the address bar, cards, tables, charts, dialogs).
// Every screen reads and writes through the Flux Analytics GraphQL operations (plugins/flx-analytics/graphql/operations).
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { Check, Copy, type LucideIcon } from 'lucide-react';
import { Badge, Button, Input, SelectField, SelectOption, Skeleton, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useTranslation } from 'react-i18next';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAnalyticsConfig } from '@fluxwp/graphql/operations';
import type { FlxAnalyticsConfigQuery, FlxAnalyticsFilterInput, FlxAnalyticsRangePreset } from '@fluxwp/graphql/types';
import { DatePicker, Loading, Screen } from '@fluxwp/ui';
import { Chart } from '../deferred';
import { useHost } from '../host';
import { ConfirmDialog as AskDialog, EmptyBox, FormDialog, Note } from '../parts';
import { translator, type Translate } from './i18n';
import './analytics.css';

export type Config = FlxAnalyticsConfigQuery['flxAnalyticsConfig'];

/* ---------------------------------------------------------------- formatting */

export interface Fmt {
  t: Translate;
  n: (x: number | null | undefined) => string;
  pf: (x: number | null | undefined) => string;
  /** A share or a change given in percent: 33.3 → "33.3%", "%33,3", "33,3 %". */
  pct: (x: number | null | undefined, sign?: boolean) => string;
  money: (x: number | null | undefined) => string;
  compact: (x: number) => string;
  day: (s: string, opt?: Intl.DateTimeFormatOptions) => string;
  dur: (sec: number) => string;
  locale: string;
}

export function useFmt(): Fmt {
  const { i18n } = useTranslation();
  return useMemo(() => {
    const locale = (i18n.language || 'en').replace('_', '-');
    const { t } = translator(i18n.language);
    const nf = new Intl.NumberFormat(locale);
    const pf = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    const pct = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
    const change = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
    const mf = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    return {
      t,
      locale,
      n: (x) => nf.format(x || 0),
      pf: (x) => pf.format(x || 0),
      pct: (x, sign) => (sign ? change : pct).format((x || 0) / 100),
      money: (x) => mf.format(x || 0),
      compact: (x) => new Intl.NumberFormat(locale, { notation: 'compact' }).format(x),
      day: (s, opt) => {
        const p = s.split('-').map(Number);
        return new Date(p[0] ?? 1970, (p[1] ?? 1) - 1, p[2] ?? 1).toLocaleDateString(locale, opt ?? { day: 'numeric', month: 'short' });
      },
      dur: (sec) => {
        const s = Math.round(sec || 0);
        return s < 60 ? t('%s sec', s) : t('%1$s min %2$s sec', Math.floor(s / 60), String(s % 60).padStart(2, '0'));
      },
    };
  }, [i18n.language]);
}

/* ------------------------------------------------------------------ provider */

const ConfigCtx = createContext<Config | null>(null);
export const useConfig = (): Config => {
  const c = useContext(ConfigCtx);
  if (!c) throw new Error('Analytics config missing');
  return c;
};

/** Wraps a screen: GraphQL provider, then the option lists and permissions every screen needs once. */
export function withAnalytics(Screen: ComponentType): ComponentType {
  function Bound() {
    const host = useHost();
    const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
    return (
      <FlxGraphQLProvider client={client} scope={host.scope}>
        <ConfigGate />
      </FlxGraphQLProvider>
    );
  }
  function ConfigGate() {
    const { t } = useFmt();
    const q = useFlxQuery(FlxAnalyticsConfig, {}, { staleTime: 5 * 60_000 });
    if (q.isLoading) return <Loading />;
    if (q.isError || !q.data) {
      return (
        <div className="flxpt-app flx-reui">
          <Note kind="bad">{q.error?.message || t('Could not load. Try again in a moment.')}</Note>
        </div>
      );
    }
    return (
      <ConfigCtx.Provider value={q.data.flxAnalyticsConfig}>
        <Screen />
      </ConfigCtx.Provider>
    );
  }
  return Bound;
}

/* ------------------------------------------------------------- range and filters */

const KEY_TO_ENUM: Record<string, FlxAnalyticsRangePreset> = {
  today: 'TODAY',
  yesterday: 'YESTERDAY',
  '7d': 'DAYS_7',
  '30d': 'DAYS_30',
  '90d': 'DAYS_90',
  this_month: 'THIS_MONTH',
  last_month: 'LAST_MONTH',
  '12m': 'MONTHS_12',
  this_year: 'THIS_YEAR',
  last_year: 'LAST_YEAR',
  all: 'ALL',
  custom: 'CUSTOM',
};

export interface Filters {
  range: string;
  start: string;
  end: string;
  seg: string;
  rc: string;
}

const read = (): URLSearchParams => new URLSearchParams(window.location.hash.slice(1));

/** Range and visitor filters live in the address bar (#range=30d&seg=guest). */
export function useFilters(extra: string[] = []): { f: Filters; set: (p: Partial<Filters>) => void; param: (k: string) => string | null; setParam: (k: string, v: string | null) => void } {
  const [h, setH] = useState(() => read());
  const f: Filters = {
    range: KEY_TO_ENUM[h.get('range') ?? ''] ? (h.get('range') as string) : '30d',
    start: h.get('start') ?? '',
    end: h.get('end') ?? '',
    seg: h.get('seg') ?? 'all',
    rc: h.get('rc') ?? '',
  };
  const write = useCallback((next: URLSearchParams) => {
    setH(next);
    try {
      window.history.replaceState(null, '', '#' + next.toString());
    } catch {
      /* the hash is only a convenience */
    }
  }, []);
  const set = (p: Partial<Filters>) => {
    const n = new URLSearchParams(h);
    const m = { ...f, ...p };
    n.set('range', m.range);
    if (m.range === 'custom') {
      n.set('start', m.start);
      n.set('end', m.end);
    } else {
      n.delete('start');
      n.delete('end');
    }
    if (m.seg !== 'all') n.set('seg', m.seg);
    else n.delete('seg');
    if (m.rc) n.set('rc', m.rc);
    else n.delete('rc');
    write(n);
  };
  const param = (k: string) => (extra.includes(k) ? h.get(k) : null);
  const setParam = (k: string, v: string | null) => {
    const n = new URLSearchParams(h);
    if (v === null || v === '') n.delete(k);
    else n.set(k, v);
    write(n);
  };
  return { f, set, param, setParam };
}

export function filterInput(f: Filters): FlxAnalyticsFilterInput {
  const out: FlxAnalyticsFilterInput = { range: KEY_TO_ENUM[f.range] ?? 'DAYS_30' };
  if (f.range === 'custom') {
    out.start = f.start;
    out.end = f.end;
  }
  if (f.seg !== 'all') out.seg = f.seg;
  if (f.rc) out.rc = f.rc;
  return out;
}

export const presetKey = (e: FlxAnalyticsRangePreset): string => Object.entries(KEY_TO_ENUM).find(([, v]) => v === e)?.[0] ?? '30d';

/** Date range, visitor type and referral filters (the same bar on every report screen). */
export function FilterBar({ f, set, refs, children }: { f: Filters; set: (p: Partial<Filters>) => void; refs?: { code: string; label: string }[]; children?: ReactNode }) {
  const { t } = useFmt();
  const cfg = useConfig();
  const [dates, setDates] = useState<[string, string]>([f.start, f.end]);
  useEffect(() => setDates([f.start, f.end]), [f.start, f.end]);
  const segs = cfg.segments.some((s) => s.value === f.seg) ? cfg.segments : [...cfg.segments, { value: f.seg, label: f.seg }];
  const known = refs ?? [];
  return (
    <div className="flxpt-row">
      <SelectField className="flxan-pick" aria-label={t('Date range')} value={f.range} onValueChange={(next) => set({ range: next })}>
        {cfg.presets.map((p) => (
          <SelectOption key={p.value} value={p.value}>
            {p.label}
          </SelectOption>
        ))}
      </SelectField>
      {f.range === 'custom' && (
        <span className="flxpt-row">
          <DatePicker aria-label={t('Start')} value={dates[0]} onChange={(v) => setDates([v, dates[1]])} />
          <span aria-hidden="true">–</span>
          <DatePicker aria-label={t('End')} value={dates[1]} onChange={(v) => setDates([dates[0], v])} />
          <Button variant="outline" type="button" onClick={() => dates[0] && dates[1] && set({ start: dates[0], end: dates[1] })}>
            {t('Apply')}
          </Button>
        </span>
      )}
      <SelectField aria-label={t('Visitor type')} className={'flxan-pick' + (f.seg !== 'all' ? ' is-on' : '')} value={f.seg} onValueChange={(next) => set({ seg: next })}>
        {segs.map((s) => (
          <SelectOption key={s.value} value={s.value}>
            {s.label}
          </SelectOption>
        ))}
      </SelectField>
      <SelectField aria-label={t('Referral')} className={'flxan-pick' + (f.rc ? ' is-on' : '')} value={f.rc} onValueChange={(next) => set({ rc: next })}>
        <SelectOption value="">{t('All sources')}</SelectOption>
        <SelectOption value="*">{t('Referral links only')}</SelectOption>
        {known.map((r) => (
          <SelectOption key={r.code} value={r.code}>
            {r.label + (r.label !== r.code ? ' (' + r.code + ')' : '')}
          </SelectOption>
        ))}
        {f.rc && f.rc !== '*' && !known.some((r) => r.code === f.rc) && <SelectOption value={f.rc}>{f.rc}</SelectOption>}
      </SelectField>
      {children}
    </div>
  );
}

/* ----------------------------------------------------------------- small parts */

/** A custom property of a drawing: its share, its depth, its colour. */
export const cssVar = (vars: Record<`--${string}`, string | number>): CSSProperties => vars as CSSProperties;

export function Delta({ ch, invert }: { ch: number | null | undefined; invert?: boolean | undefined }) {
  const { t, pct } = useFmt();
  if (ch === null || ch === undefined) return null;
  const good = invert ? ch < 0 : ch > 0;
  return (
    <span className={'flxan-delta' + (ch === 0 ? '' : good ? ' is-good' : ' is-bad')} title={t('Against the previous equal period')}>
      {pct(ch, true)}
    </span>
  );
}

/** A headline number with its change; `text` is for names (a page) instead of numbers. */
export function Kpi({ label, value, ch, sub, icon: Icon, invert, text, showDelta = true }: { label: string; value: string; ch?: number | null; sub?: string; icon: LucideIcon; invert?: boolean; text?: boolean; showDelta?: boolean }) {
  return (
    <Stat
      icon={<Icon aria-hidden="true" />}
      label={label}
      value={value}
      className={text ? 'flxan-name' : undefined}
      note={
        <>
          {showDelta && <Delta ch={ch} invert={invert} />} {sub}
        </>
      }
    />
  );
}

export function KpiSkeleton({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Stat key={i} label={<Skeleton className="flxan-sk" />} value={<Skeleton className="flxan-sk is-half" />} note={<Skeleton className="flxan-sk" />} />
      ))}
    </>
  );
}

/** The headline row: six or five numbers side by side on a wide screen. */
export function KpiRow({ per, children }: { per: 4 | 5 | 6; children: ReactNode }) {
  return <StatGroup className={'flxan-kpis is-' + per}>{children}</StatGroup>;
}

export function SkRows({ rows }: { rows: number }) {
  return (
    <div className="flxan-skrows">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="flxan-sk" />
      ))}
    </div>
  );
}

export interface Col<R> {
  head: string;
  cell: (r: R) => ReactNode;
  /** Left out on a phone. */
  second?: boolean;
}

/** Share of a value as the bar behind its name. */
export function Share({ of, max, children }: { of: number; max: number; children: ReactNode }) {
  return (
    <span className="flxan-share" style={cssVar({ '--share': (max > 0 ? Math.min(100, (of / max) * 100) : 0).toFixed(1) + '%' })}>
      <span>{children}</span>
    </span>
  );
}

/** Report table: the name cell is drawn as a bar, scaled to the biggest row or to `total`. */
export function BarTable<R>({ rows, title, label, cols, sort, total, onRow, empty }: { rows: readonly R[]; title: string; label: (r: R) => ReactNode; cols: Col<R>[]; sort: (r: R) => number; total?: number; onRow?: ((r: R) => void) | undefined; empty?: string | undefined }) {
  const { t } = useFmt();
  if (!rows.length) return <EmptyBox title={empty ?? t('No data in this range.')} />;
  const max = total ?? Math.max(0, ...rows.map(sort));
  return (
    <Table className="flxan-table">
      <TableHeader>
        <TableRow>
          <TableHead scope="col">{title}</TableHead>
          {cols.map((c, i) => (
            <TableHead key={i} scope="col" className={'flxpt-num' + (c.second ? ' is-second' : '')}>
              {c.head}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          // The whole row reacts to the pointer; the keyboard gets the button in it, whose click arrives here too.
          <TableRow key={i} className={onRow ? 'flxan-open' : undefined} onClick={onRow ? () => onRow(r) : undefined}>
            <TableCell className="flxan-lbl">
              <Share of={sort(r)} max={max}>
                {onRow ? (
                  <Button type="button" variant="link" size={null} className="flxan-go">
                    {label(r)}
                  </Button>
                ) : (
                  label(r)
                )}
              </Share>
            </TableCell>
            {cols.map((c, j) => (
              <TableCell key={j} className={'flxpt-num flxpt-tabular' + (c.second ? ' is-second' : '')}>
                {c.cell(r)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function Flag({ cc }: { cc: string }) {
  // No emoji flags: WordPress turns them into broken images and Windows has none; a code chip instead.
  return /^[A-Z]{2}$/.test(cc) ? (
    <Badge variant="secondary" size="sm" className="flxan-cc">
      {cc}
    </Badge>
  ) : null;
}

/** Visitors (bars) and page views (area) per day/week/month: shared interactive chart. */
export function BarChart({ items, group, height = 260 }: { items: { date: string; visitors: number; pageviews: number }[]; group: 'DAY' | 'WEEK' | 'MONTH'; height?: number }) {
  const { t, n, day, compact } = useFmt();
  const label = (d: string, short: boolean) => {
    if (group === 'MONTH') return day(d, { month: 'short', year: short ? '2-digit' : 'numeric' });
    if (group === 'WEEK') return short ? day(d) : t('Week of %s', day(d, { day: 'numeric', month: 'long' }));
    return short ? day(d) : day(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  };
  return (
    <Chart
      kind="bar"
      height={height}
      labels={items.map((i) => i.date)}
      formatLabel={(d) => label(d, false)}
      tickLabel={(d) => label(d, true)}
      series={[
        { label: t('Visitors'), data: items.map((i) => i.visitors), color: 'var(--chart-visitors)' },
        { label: t('Views'), data: items.map((i) => i.pageviews), kind: 'area', color: 'var(--chart-views)' },
      ]}
      format={(v) => n(v)}
      formatTick={(v) => compact(v)}
      label={t('Visitors and page views chart')}
      legend={false}
      points={false}
    />
  );
}

/** Fills the days without views with zeros (a page's series only has the days it was viewed). */
export function fillDays(series: { date: string; visitors: number; pageviews: number }[], start: string, end: string) {
  const by = new Map(series.map((x) => [x.date, x]));
  const out: { date: string; visitors: number; pageviews: number }[] = [];
  const s = start.split('-').map(Number);
  const e = end.split('-').map(Number);
  const cur = new Date(s[0] ?? 1970, (s[1] ?? 1) - 1, s[2] ?? 1);
  const last = new Date(e[0] ?? 1970, (e[1] ?? 1) - 1, e[2] ?? 1);
  while (cur <= last) {
    const k = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    out.push(by.get(k) ?? { date: k, visitors: 0, pageviews: 0 });
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

/* ---------------------------------------------------------------------- dialogs */

/** Yes/no dialog (no browser confirm). */
export function ConfirmDialog({ text, action, icon, onYes, onClose }: { text: string; action: string; icon?: LucideIcon; onYes: () => void; onClose: () => void }) {
  const { t } = useFmt();
  return (
    <AskDialog
      title={action}
      text={text}
      cancel={t('Cancel')}
      action={action}
      {...(icon ? { icon } : {})}
      onConfirm={() => {
        onYes();
        onClose();
      }}
      onClose={onClose}
    />
  );
}

/** Text prompt dialog (no browser prompt). */
export function PromptDialog({ title, value, onDone, onClose }: { title: string; value?: string; onDone: (v: string) => void; onClose: () => void }) {
  const { t } = useFmt();
  const [v, setV] = useState(value ?? '');
  const id = useId();
  return (
    <FormDialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" type="button" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form={id}>
            {t('OK')}
          </Button>
        </>
      }
    >
      <form
        id={id}
        onSubmit={(e) => {
          e.preventDefault();
          onDone(v);
          onClose();
        }}
      >
        <Input autoFocus aria-label={title} value={v} onChange={(e) => setV(e.target.value)} />
      </form>
    </FormDialog>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  return false;
}

/** Button that copies text and shows a tick for a moment. */
export function CopyButton({ text }: { text: string }) {
  const { t } = useFmt();
  const [done, setDone] = useState(false);
  const [ask, setAsk] = useState(false);
  const name = done ? t('Copied') : t('Copy');
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        type="button"
        title={name}
        aria-label={name}
        onClick={async () => {
          if (await copyText(text)) {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          } else setAsk(true);
        }}
      >
        {done ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
      {ask && <PromptDialog title={t('Link')} value={text} onDone={() => undefined} onClose={() => setAsk(false)} />}
    </>
  );
}

export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export function Shell({ title, head, children, notice }: { title: string; head?: ReactNode; children: ReactNode; notice?: ReactNode }) {
  const host = useHost();
  return (
    <Screen className="flxan-app flxpt-app flx-reui" width="wide" icon={host.appIcon} title={title} actions={head} notice={notice}>
      {children}
    </Screen>
  );
}
