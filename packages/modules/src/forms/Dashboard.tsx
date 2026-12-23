// Forms › Dashboard: numbers, hand-drawn SVG charts and the two short lists of flxFormsDashboard (the classic stats
// payload). The drawings take their colours from the custom properties in forms.css (--flxfrm-*).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ClipboardList, Download, Eye, Inbox, MailOpen, Percent, Wallet } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxFormsDashboard, FlxFormsFormOptions } from '@fluxwp/graphql/operations';
import { DataTable, DatePicker, Loading, PageActions, usePageHead, type DataTableColumn } from '@fluxwp/ui';
import { Button, Segmented, SelectField, SelectOption, Stat, StatGroup } from '@fluxwp/ui/reui';
import { EmptyBox, Note, Section, StatusBadge } from '../parts';
import { follow, useForms } from './common';
import type { Translate } from './i18n';

interface Stats {
  from: string;
  to: string;
  days: number;
  now: string;
  currency: string;
  csvUrl?: string;
  totals: { n: number; unread: number; unreadAll: number; views: number | null; viewsSince: string | null; conversion: number | null };
  prev: { n: number; views: number | null; paid: number | null };
  series: { d: string; n: number; p: number }[];
  forms: { id: number; title: string; exists: boolean; n: number; unread: number; total: number; views: number | null; conv: number | null; last: string }[];
  heat: [number, number, number][];
  payments: { source?: string; paid: { cur: string; amount: number; n: number }[]; status: { s: string; n: number; amount: Record<string, number> }[]; prevPaid: number | null };
  recent: { id: number; form_id: number; form: string; track: string; date: string; unread: boolean; preview: string }[];
}

/** Colours of the drawings: named in forms.css, readable on the light and the dark surface. */
const PRIMARY = 'var(--flxfrm-now)';
const PREV = 'var(--flxfrm-before)';
const PAY: Record<string, string> = { paid: 'var(--flux-success)', pending: 'var(--flux-warning)', failed: 'var(--flux-danger)', refunded: 'var(--flxfrm-before)' };
const HEAT = [1, 2, 3, 4, 5].map((n) => 'var(--flxfrm-heat-' + n + ')');
const HEAT_NONE = 'var(--flxfrm-heat-0)';
const KEY = 'flxfd_filters';

const pad = (x: number) => (x < 10 ? '0' : '') + x;
const ymd = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function parseDate(str: string): Date | null {
  const m = String(str || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  return new Date(+m[1]!, +m[2]! - 1, +m[3]!, +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
}
function addDays(day: string, n: number): string {
  const d = parseDate(day) ?? new Date();
  d.setDate(d.getDate() + n);
  return ymd(d);
}
function niceScale(max: number) {
  if (max <= 4) return { top: 4, ticks: 4 };
  const raw = max / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  let step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  if (step < 1) step = 1;
  const ticks = Math.ceil(max / step);
  return { top: ticks * step, ticks };
}

function fmts() {
  let loc = document.documentElement.lang || 'en-US';
  try {
    new Intl.NumberFormat(loc);
  } catch {
    loc = 'en-US';
  }
  const nf = (o: Intl.NumberFormatOptions) => {
    try {
      return new Intl.NumberFormat(loc, o);
    } catch {
      return new Intl.NumberFormat('en-US');
    }
  };
  const df = (d: Date | null, o: Intl.DateTimeFormatOptions) => {
    if (!d) return '';
    try {
      return new Intl.DateTimeFormat(loc, o).format(d);
    } catch {
      return ymd(d);
    }
  };
  const f = {
    num: (v: number) => nf({ maximumFractionDigits: 0 }).format(v || 0),
    compact: (v: number) => nf({ notation: 'compact', maximumFractionDigits: 1 }).format(v || 0),
    pct: (v: number, digits = 1) => nf({ style: 'percent', maximumFractionDigits: digits }).format((v || 0) / 100),
    money: (v: number, cur: string) => {
      try {
        return new Intl.NumberFormat(loc, { style: 'currency', currency: cur || 'TRY' }).format(v || 0);
      } catch {
        return f.num(v) + ' ' + (cur || '');
      }
    },
    dayShort: (s: string) => df(parseDate(s), { day: 'numeric', month: 'short' }),
    dayLong: (s: string) => df(parseDate(s), { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }),
    dateTime: (s: string) => df(parseDate(s), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    weekday: (d: Date, long = false) => df(d, { weekday: long ? 'long' : 'short' }),
    ago: (s: string, nowStr: string) => {
      const d = parseDate(s);
      const now = parseDate(nowStr);
      if (!d || !now) return '';
      const sec = Math.round((d.getTime() - now.getTime()) / 1000);
      const abs = Math.abs(sec);
      const units: [Intl.RelativeTimeFormatUnit, number][] = [
        ['year', 31536000],
        ['month', 2592000],
        ['week', 604800],
        ['day', 86400],
        ['hour', 3600],
        ['minute', 60],
      ];
      try {
        const rtf = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
        for (const [u, n] of units) if (abs >= n) return rtf.format(Math.round(sec / n), u);
        return rtf.format(0, 'minute');
      } catch {
        return f.dateTime(s);
      }
    },
  };
  return f;
}
type F = ReturnType<typeof fmts>;

interface Tip {
  x: number;
  y: number;
  title: string;
  lines: { color?: string; dashed?: boolean; label: string; value: string }[];
}
type ShowTip = (ev: { clientX: number; clientY: number }, title: string, lines: Tip['lines']) => void;

/** Width of a box, followed on resize (the charts are drawn for it, as the classic ones were). */
function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

interface Filters {
  preset: string;
  from: string;
  to: string;
  form: string;
}
function loadFilters(): Filters {
  const st: Filters = { preset: '30', from: '', to: '', form: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null') as Partial<Filters> | null;
    if (saved && typeof saved === 'object') for (const k of ['preset', 'from', 'to', 'form'] as const) if (typeof saved[k] === 'string') st[k] = saved[k];
  } catch {
    /* private mode */
  }
  if (!['7', '30', '90', 'custom'].includes(st.preset)) st.preset = '30';
  if (st.preset === 'custom' && !(st.from && st.to)) st.preset = '30';
  return st;
}

export function DashboardPage() {
  const { t, go, wp } = useForms();
  usePageHead(t('Dashboard'), t('Responses, form views, conversion and payments at a glance.'));
  const today = ymd(new Date());
  const [st, setSt] = useState<Filters>(loadFilters);
  const [draft, setDraft] = useState({ from: st.from, to: st.to });
  const options = useFlxQuery(FlxFormsFormOptions, {});
  const forms = options.data?.flxFormsFormOptions ?? [];
  const form = st.form && (!options.data || forms.some((f) => String(f.databaseId) === st.form)) ? st.form : '';
  const range: [string, string] = st.preset === 'custom' ? [st.from, st.to] : [addDays(today, -((parseInt(st.preset, 10) || 30) - 1)), today];
  // The first view (30 days, every form) is the query the page preloads.
  const vars = st.preset === '30' && !form ? {} : { from: range[0], to: range[1], form: Number(form) || undefined };
  const q = useFlxQuery(FlxFormsDashboard, vars, { placeholderData: (prev) => prev });
  const S = q.data?.flxFormsDashboard as Stats | undefined;
  const [tip, setTip] = useState<Tip | null>(null);
  const f = fmts();

  const update = (next: Partial<Filters>) => {
    const v = { ...st, ...next };
    setSt(v);
    try {
      localStorage.setItem(KEY, JSON.stringify(v));
    } catch {
      /* private mode */
    }
  };
  useEffect(() => {
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, { passive: true });
    return () => window.removeEventListener('scroll', hide);
  }, []);
  const showTip: ShowTip = (ev, title, lines) => setTip({ x: ev.clientX, y: ev.clientY, title, lines });
  const hideTip = () => setTip(null);
  const openForm = (id: number, entry?: number) => go('responses', entry ? { entry } : { form: id });
  const head = (
    <PageActions>
      <Button asChild variant="outline">
        <a href="#/forms" onClick={follow(() => go('forms'))}>
          {t('Open panel')}
        </a>
      </Button>
      {wp ? (
        <Button asChild>
          <a href="#/create" onClick={follow(() => go('create'))}>
            {t('New form')}
          </a>
        </Button>
      ) : null}
    </PageActions>
  );

  if (options.data && !forms.length) {
    return (
      <Section>
        {head}
        <EmptyBox icon={ClipboardList} title={t('You have not created a form yet.')} />
        <div className="flxfrm-center">
          <Button asChild>
            <a href="#/create" onClick={follow(() => go('create'))}>
              {t('Create a form')}
            </a>
          </Button>
        </div>
      </Section>
    );
  }

  const csv = S?.csvUrl
    ? S.csvUrl.replace(/([?&])(from|to|form)=[^&]*/g, '$1').replace(/[?&]+$/, '') +
      (S.csvUrl.includes('?') ? '&' : '?') +
      'from=' +
      encodeURIComponent(range[0]) +
      '&to=' +
      encodeURIComponent(range[1]) +
      '&form=' +
      encodeURIComponent(form)
    : '#';
  const presets = [
    { value: '7', label: t('7 days') },
    { value: '30', label: t('30 days') },
    { value: '90', label: t('90 days') },
    { value: 'custom', label: t('Custom') },
  ];
  const pick = (p: string) => {
    if (p !== 'custom') {
      update({ preset: p });
      return;
    }
    const from = st.from || addDays(today, -29);
    const to = st.to || today;
    setDraft({ from, to });
    update({ preset: 'custom', from, to });
  };

  return (
    <>
      {head}
      <div className="flxpt-row flxfrm-range">
        <Segmented aria-label={t('Date range')} value={st.preset} onValueChange={pick} options={presets} />
        {st.preset === 'custom' ? (
          <div className="flxpt-row">
            <DatePicker max={today} aria-label={t('From')} value={draft.from || st.from} onChange={(v) => setDraft((d) => ({ ...d, from: v }))} />
            <span className="flxpt-muted" aria-hidden="true">
              –
            </span>
            <DatePicker max={today} aria-label={t('Until')} value={draft.to || st.to} onChange={(v) => setDraft((d) => ({ ...d, to: v }))} />
            <Button
              variant="outline"
              type="button"
              onClick={() => {
                if (!draft.from || !draft.to) return;
                const [from, to] = draft.from < draft.to ? [draft.from, draft.to] : [draft.to, draft.from];
                update({ preset: 'custom', from, to });
              }}
            >
              {t('Apply')}
            </Button>
          </div>
        ) : null}
        <div className="flxpt-row is-last">
          <SelectField className="flxfrm-pick" aria-label={t('Form')} value={form} onValueChange={(next) => update({ form: next })}>
            <SelectOption value="">{t('All forms')}</SelectOption>
            {forms.map((x) => (
              <SelectOption key={x.databaseId} value={String(x.databaseId)}>
                {x.title}
              </SelectOption>
            ))}
          </SelectField>
          <Button asChild variant="outline">
            <a href={csv} title={t('Download the responses in the selected range and form as a spreadsheet file.')}>
              <Download aria-hidden="true" />
              {t('Export CSV')}
            </a>
          </Button>
        </div>
      </div>
      <div className="flxpt-stack flxfrm-board" aria-live="polite" aria-busy={q.isFetching}>
        {q.isError && !S ? (
          <Note
            kind="bad"
            action={
              <Button variant="outline" size="sm" type="button" onClick={() => void q.refetch()}>
                {t('Try again')}
              </Button>
            }
          >
            {t('The dashboard data could not be loaded.')}
          </Note>
        ) : !S ? (
          <Loading />
        ) : (
          <Body S={S} t={t} f={f} form={form} busy={q.isFetching} showTip={showTip} hideTip={hideTip} openForm={openForm} go={go} />
        )}
      </div>
      {tip ? <TipBox tip={tip} /> : null}
    </>
  );
}

function TipBox({ tip }: { tip: Tip }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: tip.x + 14, top: tip.y + 14 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let x = tip.x + 14;
    let y = tip.y + 14;
    if (x + r.width > window.innerWidth - 8) x = tip.x - r.width - 14;
    if (x < 8) x = 8;
    if (y + r.height > window.innerHeight - 8) y = tip.y - r.height - 14;
    setPos({ left: x, top: y });
  }, [tip]);
  return (
    <div ref={ref} className="flxfrm-tip" role="tooltip" style={pos}>
      <strong>{tip.title}</strong>
      {tip.lines.map((l, i) => (
        <span key={i} className="flxfrm-tip__row">
          {l.color ? <Swatch color={l.color} dashed={l.dashed} /> : null}
          <span>{l.label}</span>
          <b>{l.value}</b>
        </span>
      ))}
    </div>
  );
}

interface BodyProps {
  S: Stats;
  t: Translate;
  f: F;
  form: string;
  busy: boolean;
  showTip: ShowTip;
  hideTip: () => void;
  openForm: (id: number, entry?: number) => void;
  go: ReturnType<typeof useForms>['go'];
}

type Recent = Stats['recent'][number];
type FormRow = Stats['forms'][number];

/** The colour of a line or a bar, next to its name. */
function Swatch({ color, dashed }: { color: string; dashed?: boolean | undefined }) {
  return <i className="flxfrm-swatch" data-dashed={dashed || undefined} style={{ background: color }} />;
}

function Body(p: BodyProps) {
  const { S, t, f, form } = p;
  const formTitle = (id: number, title: string) => title || t('Deleted form') + ' #' + id;
  const hasPay = S.payments.status.length > 0 || (S.payments.source ?? 'none') !== 'none';
  const link = (id: number, entry?: number) => ({
    href: '#/responses?' + (entry ? 'entry=' + entry : 'form=' + id),
    onClick: follow(() => p.openForm(id, entry)),
  });
  const panel = {
    href: form ? '#/responses?form=' + form : '#/responses',
    onClick: follow(() => (form ? p.openForm(Number(form)) : p.go('responses'))),
  };
  const none = t('No responses in this range yet.');
  const when = (date: string) => (
    <time dateTime={date} title={f.dateTime(date)}>
      {f.ago(date, S.now)}
    </time>
  );

  const recent: DataTableColumn<Recent>[] = [
    {
      id: 'form',
      label: t('Form'),
      className: 'flxpt-block',
      render: (r) => (
        <a {...link(r.form_id)}>
          <strong>{formTitle(r.form_id, r.form)}</strong>
        </a>
      ),
    },
    {
      id: 'preview',
      label: t('Preview'),
      minPreset: 'simple',
      className: 'flxfrm-preview',
      render: (r) => (
        <a {...link(r.form_id, r.id)} className="flxfrm-clip">
          {r.unread ? <strong>{r.preview || t('(empty response)')}</strong> : r.preview || t('(empty response)')}
        </a>
      ),
    },
    { id: 'date', label: t('Date'), className: 'flxpt-nowrap', render: (r) => when(r.date) },
    { id: 'status', label: t('Status'), render: (r) => <StatusBadge tone={r.unread ? 'accent' : undefined}>{r.unread ? t('New') : t('Read')}</StatusBadge> },
    {
      id: 'open',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (r) => (
        <Button asChild variant="ghost" size="sm">
          <a {...link(r.form_id, r.id)} aria-label={t('Open') + ': ' + formTitle(r.form_id, r.form) + ' #' + r.id}>
            {t('Open')}
          </a>
        </Button>
      ),
    },
  ];

  const share = (r: FormRow) => (S.totals.n ? (r.n / S.totals.n) * 100 : 0);
  const top: DataTableColumn<FormRow>[] = [
    {
      id: 'form',
      label: t('Form'),
      className: 'flxpt-block',
      render: (r) => (
        <span className="flxpt-row">
          <a {...link(r.id)}>
            <strong>{formTitle(r.id, r.title)}</strong>
          </a>
          {r.unread ? <StatusBadge tone="accent">{f.num(r.unread) + ' ' + t('New').toLocaleLowerCase(document.documentElement.lang || undefined)}</StatusBadge> : null}
        </span>
      ),
    },
    {
      id: 'responses',
      label: t('Responses'),
      minPreset: 'simple',
      className: 'flxpt-num flxpt-tabular',
      render: (r) => (
        <span className="flxfrm-share" title={f.pct(share(r), 0)}>
          <b>{f.num(r.n)}</b>
          <span aria-hidden="true">
            <span style={{ width: Math.max(r.n ? 3 : 0, share(r)).toFixed(1) + '%' }} />
          </span>
        </span>
      ),
    },
    { id: 'views', label: t('Views'), className: 'flxpt-num flxpt-tabular', render: (r) => (r.views === null ? '—' : f.num(r.views)) },
    { id: 'conversion', label: t('Conversion'), className: 'flxpt-num flxpt-tabular', render: (r) => (r.conv === null ? '—' : f.pct(r.conv, 1)) },
    { id: 'total', label: t('All time'), className: 'flxpt-num flxpt-tabular', render: (r) => f.num(r.total) },
    { id: 'last', label: t('Last response'), className: 'flxpt-nowrap', render: (r) => (r.last ? when(r.last) : <span className="flxpt-muted">{t('Never')}</span>) },
    {
      id: 'open',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (r) =>
        r.exists ? (
          <Button asChild variant="ghost" size="sm">
            <a {...link(r.id)} aria-label={t('View responses') + ': ' + formTitle(r.id, r.title)}>
              {t('View responses')}
            </a>
          </Button>
        ) : null,
    },
  ];

  return (
    <>
      <Kpis {...p} />
      <div className={'flxfrm-pair' + (hasPay ? ' is-wide' : ' is-one')}>
        <Section
          title={t('Daily responses')}
          actions={
            <span className="flxfrm-legend">
              <span>
                <Swatch color={PRIMARY} />
                {t('Selected period')}
              </span>
              <span>
                <Swatch color={PREV} dashed />
                {t('Previous period')}
              </span>
            </span>
          }
        >
          {S.totals.n || S.prev.n ? <LineChart {...p} /> : <EmptyBox title={none} />}
        </Section>
        {hasPay ? (
          <Section title={t('Payment status')}>
            <PayChart {...p} />
          </Section>
        ) : null}
      </div>
      <div className={'flxfrm-pair' + (form ? ' is-one' : '')}>
        {form ? null : (
          <Section title={t('Responses by form')}>
            <BarChart {...p} />
          </Section>
        )}
        <Section title={t('When responses arrive')} description={t('Day of week and hour of day')}>
          <Heatmap {...p} />
        </Section>
      </div>
      <DataTable<Recent>
        id="flxfrm-recent"
        label={t('Recent responses')}
        header={
          <div className="flxpt-row">
            <h2 className="flxpt-head">{t('Recent responses')}</h2>
            <a className="is-last" {...panel}>
              {t('Open panel')}
            </a>
          </div>
        }
        rows={S.recent}
        rowId={(r) => String(r.id)}
        columns={recent}
        features={['resizing', 'reordering']}
        busy={p.busy}
        status={S.recent.length ? undefined : <EmptyBox icon={Inbox} title={none} />}
      />
      <DataTable<FormRow>
        id="flxfrm-top"
        label={t('Top forms')}
        header={<h2 className="flxpt-head">{t('Top forms')}</h2>}
        rows={S.forms}
        rowId={(r) => String(r.id)}
        columns={top}
        features={['resizing', 'reordering']}
        busy={p.busy}
        status={S.forms.length ? undefined : <EmptyBox icon={ClipboardList} title={none} />}
      />
    </>
  );
}

function Kpis({ S, t, f, go }: BodyProps) {
  const tot = S.totals;
  const prev = S.prev;
  const pay = S.payments;
  const vs = t('vs previous {n} days', { n: S.days });
  const delta = (cur: number, before: number | null | undefined): ReactNode => {
    if (before === null || before === undefined) return null;
    const x = before ? ((cur - before) / before) * 100 : 0;
    if (before ? Math.abs(x) < 0.5 : !cur)
      return (
        <>
          = {t('no change')} {vs}
        </>
      );
    const up = !before || x > 0;
    return (
      <>
        <span className="flxfrm-delta" data-up={up} {...(before ? { 'aria-label': (up ? t('up') : t('down')) + ' ' + f.pct(Math.abs(x), 0), role: 'img' } : {})}>
          {before ? (up ? '▲ ' : '▼ ') + f.pct(Math.abs(x), 0) : '▲ ' + t('new')}
        </span>{' '}
        {vs}
      </>
    );
  };
  const unreadSub =
    tot.unreadAll !== tot.unread ? (
      t('{n} unread in total', { n: f.num(tot.unreadAll) })
    ) : (
      <a href="#/responses" onClick={follow(() => go('responses'))}>
        {t('Open panel')}
      </a>
    );
  const viewsSub =
    tot.views === null
      ? t('No view data')
      : tot.viewsSince
        ? t('Recorded since {date}', { date: f.dayShort(tot.viewsSince) })
        : prev.views === null
          ? t('View data is kept for about 8 days')
          : delta(tot.views, prev.views);
  const convSub = tot.viewsSince ? t('Responses per view since {date}', { date: f.dayShort(tot.viewsSince) }) : t('Responses per form view');
  const main = pay.paid[0] ?? { cur: S.currency, amount: 0, n: 0 };
  let paySub: ReactNode = t('No payments in this range');
  if (pay.paid.length) {
    const paid = t('{n} paid', { n: f.num(pay.paid.reduce((a, x) => a + x.n, 0)) });
    if (pay.paid.length > 1)
      paySub =
        paid +
        ' · ' +
        t('Also {list}', {
          list: pay.paid
            .slice(1)
            .map((x) => f.money(x.amount, x.cur))
            .join(', '),
        });
    else paySub = prev.paid !== null && prev.paid !== undefined ? delta(main.amount, prev.paid) : paid;
  }
  return (
    <StatGroup>
      <Stat icon={<Inbox aria-hidden="true" />} label={t('Responses')} value={f.num(tot.n)} note={delta(tot.n, prev.n)} />
      <Stat icon={<MailOpen aria-hidden="true" />} label={t('Unread')} value={f.num(tot.unread)} note={unreadSub} />
      <Stat icon={<Eye aria-hidden="true" />} label={t('Form views')} value={tot.views === null ? '—' : f.num(tot.views)} note={viewsSub} />
      <Stat icon={<Percent aria-hidden="true" />} label={t('Conversion rate')} value={tot.conversion === null ? '—' : f.pct(tot.conversion, 1)} note={convSub} />
      <Stat icon={<Wallet aria-hidden="true" />} label={t('Payments received')} value={f.money(main.amount, main.cur)} note={paySub} />
    </StatGroup>
  );
}

function LineChart({ S, t, f, showTip, hideTip }: BodyProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState(-1);
  const pts = S.series;
  const n = pts.length;
  let total = 0;
  let max = 0;
  for (const p of pts) {
    total += p.n;
    max = Math.max(max, p.n, p.p);
  }
  const W = Math.max(280, Math.round(width || 600));
  const narrow = W < 520;
  const H = narrow ? 210 : 260;
  const L = 36;
  const R = 12;
  const TP = 12;
  const BT = 28;
  const iw = W - L - R;
  const ih = H - TP - BT;
  const { top, ticks } = niceScale(Math.max(max, 1));
  const x = (i: number) => L + (n > 1 ? (i * iw) / (n - 1) : iw / 2);
  const y = (v: number) => TP + ih - (v / top) * ih;
  const every = Math.max(1, Math.ceil(n / (narrow ? 4 : 8)));
  const path = (key: 'n' | 'p') => pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[key]).toFixed(1)).join(' ');
  const move = (ev: { clientX: number; clientY: number }, svg: SVGSVGElement) => {
    const r = svg.getBoundingClientRect();
    const cx = ((ev.clientX - r.left) / r.width) * W;
    const i = n > 1 ? Math.max(0, Math.min(n - 1, Math.round((cx - L) / (iw / (n - 1))))) : 0;
    const p = pts[i];
    if (!p) return;
    setHover(i);
    showTip(ev, f.dayLong(p.d), [
      { color: PRIMARY, label: t('Selected period'), value: f.num(p.n) },
      { color: PREV, dashed: true, label: t('Previous period') + ' (' + f.dayShort(addDays(p.d, -S.days)) + ')', value: f.num(p.p) },
    ]);
  };
  const hp = hover >= 0 ? pts[hover] : undefined;
  return (
    <div className="flxfrm-chart" ref={ref}>
      {width ? (
        <svg viewBox={'0 0 ' + W + ' ' + H} width={W} height={H} direction="ltr" role="img" aria-label={t('Daily responses') + ': ' + f.num(total) + ' ' + t('responses')}>
          <g className="flxfrm-gl">
            {Array.from({ length: ticks + 1 }, (_, g) => {
              const gv = (top / ticks) * g;
              const gy = Math.round(y(gv)) + 0.5;
              return (
                <g key={g}>
                  <line x1={L} x2={W - R} y1={gy} y2={gy} className={g === 0 ? 'is-base' : ''} />
                  <text x={L - 8} y={gy + 4} textAnchor="end">
                    {gv >= 1000 ? f.compact(gv) : f.num(gv)}
                  </text>
                </g>
              );
            })}
          </g>
          <g className="flxfrm-axis">
            {pts.map((p, i) => {
              const last = i === n - 1;
              if (!((i % every === 0 && (n - 1 - i >= every * 0.85 || last)) || last)) return null;
              return (
                <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : last ? 'end' : 'middle'}>
                  {f.dayShort(p.d)}
                </text>
              );
            })}
          </g>
          <defs>
            <linearGradient id="flxfrm-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={PRIMARY} stopOpacity="0.16" />
              <stop offset="1" stopColor={PRIMARY} stopOpacity="0" />
            </linearGradient>
          </defs>
          {n ? <path d={path('n') + ' L' + x(n - 1).toFixed(1) + ' ' + y(0) + ' L' + x(0).toFixed(1) + ' ' + y(0) + ' Z'} fill="url(#flxfrm-area)" /> : null}
          <path d={path('p')} fill="none" stroke={PREV} strokeWidth="1.5" strokeDasharray="4 4" strokeLinejoin="round" />
          <path d={path('n')} fill="none" stroke={PRIMARY} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <line className="flxfrm-cross" x1={hp ? x(hover) : 0} x2={hp ? x(hover) : 0} y1={TP} y2={TP + ih} visibility={hp ? 'visible' : 'hidden'} />
          <circle r="4" fill={PREV} stroke="var(--flux-surface)" strokeWidth="2" cx={hp ? x(hover) : 0} cy={hp ? y(hp.p) : 0} visibility={hp ? 'visible' : 'hidden'} />
          <circle r="5" fill={PRIMARY} stroke="var(--flux-surface)" strokeWidth="2" cx={hp ? x(hover) : 0} cy={hp ? y(hp.n) : 0} visibility={hp ? 'visible' : 'hidden'} />
          <rect
            x={L - 6}
            y={0}
            width={iw + 12}
            height={H}
            fill="transparent"
            onMouseMove={(e) => move(e, e.currentTarget.ownerSVGElement as SVGSVGElement)}
            onTouchStart={(e) => {
              const tt = e.touches[0];
              if (tt) move(tt, e.currentTarget.ownerSVGElement as SVGSVGElement);
            }}
            onMouseLeave={() => {
              setHover(-1);
              hideTip();
            }}
          />
        </svg>
      ) : null}
    </div>
  );
}

function BarChart({ S, t, f, showTip, hideTip, openForm }: BodyProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  let rows: (Stats['forms'][number] & { other?: number })[] = S.forms.filter((r) => r.n > 0);
  if (!rows.length)
    return (
      <div className="flxfrm-chart" ref={ref}>
        <EmptyBox title={t('No responses in this range yet.')} />
      </div>
    );
  const MAXR = 8;
  if (rows.length > MAXR) {
    const rest = rows.slice(MAXR - 1);
    const other = { id: 0, title: '', exists: false, n: rest.reduce((a, r) => a + r.n, 0), unread: 0, total: 0, views: null, conv: null, last: '', other: rest.length };
    rows = [...rows.slice(0, MAXR - 1), other];
  }
  const total = S.totals.n || 1;
  const top = Math.max(...rows.map((r) => r.n));
  const W = Math.max(260, Math.round(width || 400));
  const ROW = 40;
  const BAR = 12;
  const VAL = 64;
  const H = rows.length * ROW;
  const iw = W - VAL;
  const maxChars = Math.max(8, Math.floor(iw / 7.2));
  const titleOf = (r: (typeof rows)[number]) => (r.other ? t('{n} other forms', { n: f.num(r.other) }) : r.title || t('Deleted form') + ' #' + r.id);
  return (
    <div className="flxfrm-chart" ref={ref}>
      {width ? (
        <svg viewBox={'0 0 ' + W + ' ' + H} width={W} height={H} direction="ltr" role="img" aria-label={t('Responses by form')}>
          {rows.map((r, i) => {
            const y0 = i * ROW;
            const w = Math.max(r.n ? 4 : 0, (r.n / top) * iw);
            let label = titleOf(r);
            if (label.length > maxChars) label = label.slice(0, maxChars - 1) + '…';
            const bw = Math.max(0, w);
            const rr = Math.min(4, bw / 2);
            const g = (
              <g
                key={i}
                className="flxfrm-bar"
                data-open={(r.id && !r.other) || undefined}
                onClick={r.id && !r.other ? () => openForm(r.id) : undefined}
                onMouseMove={(ev) =>
                  showTip(ev, titleOf(r), [
                    { color: PRIMARY, label: t('Responses'), value: f.num(r.n) },
                    { label: t('Share'), value: f.pct((r.n / total) * 100, 0) },
                    ...(r.unread ? [{ label: t('Unread'), value: f.num(r.unread) }] : []),
                  ])
                }
                onMouseLeave={hideTip}
              >
                <text x={0} y={y0 + 14} className="flxfrm-bar__label">
                  {label}
                </text>
                <rect x={0} y={y0 + 21} width={iw} height={BAR} rx={4} className="flxfrm-bar__track" />
                <path
                  className="flxfrm-bar__fill"
                  fill={PRIMARY}
                  d={'M0 ' + (y0 + 21) + ' h' + (bw - rr) + ' a' + rr + ' ' + rr + ' 0 0 1 ' + rr + ' ' + rr + ' v' + (BAR - 2 * rr) + ' a' + rr + ' ' + rr + ' 0 0 1 -' + rr + ' ' + rr + ' h-' + (bw - rr) + ' Z'}
                />
                <text x={W} y={y0 + 31} textAnchor="end" className="flxfrm-bar__val">
                  {f.num(r.n)}
                </text>
                <rect x={0} y={y0} width={W} height={ROW} fill="transparent" />
              </g>
            );
            return g;
          })}
        </svg>
      ) : null}
    </div>
  );
}

function PayChart({ S, t, f, showTip, hideTip }: BodyProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const list = S.payments.status;
  if (!list.length)
    return (
      <div className="flxfrm-chart" ref={ref}>
        <EmptyBox title={t('No payments in this range')} />
      </div>
    );
  const label = (s: string) => ({ paid: t('Payment paid'), pending: t('Pending'), failed: t('Failed or canceled'), refunded: t('Refunded') })[s] ?? s;
  const total = list.reduce((a, x) => a + x.n, 0);
  const W = Math.max(240, Math.round(width || 300));
  const H = 16;
  const GAP = 2;
  const avail = W - GAP * (list.length - 1);
  let xpos = 0;
  const segs = list.map((x, i) => {
    let w = Math.max(3, (x.n / total) * avail);
    if (i === list.length - 1) w = Math.max(3, W - xpos);
    const seg = { x: xpos, w, s: x };
    xpos += w + GAP;
    return seg;
  });
  const lines = (x: (typeof list)[number]) => [{ label: t('{n} payments', { n: f.num(x.n) }), value: '' }, ...Object.keys(x.amount ?? {}).map((c) => ({ label: c, value: f.money(x.amount[c] ?? 0, c) }))];
  return (
    <div className="flxfrm-chart" ref={ref}>
      {width ? (
        <svg viewBox={'0 0 ' + W + ' ' + H} width={W} height={H} direction="ltr" role="img" aria-label={t('Payment status')}>
          {segs.map((g, i) => (
            <rect key={i} x={g.x} y={0} width={g.w} height={H} rx={4} fill={PAY[g.s.s] ?? PREV} onMouseMove={(ev) => showTip(ev, label(g.s.s), lines(g.s))} onMouseLeave={hideTip} />
          ))}
        </svg>
      ) : null}
      <ul className="flxfrm-paylegend">
        {list.map((x) => (
          <li key={x.s}>
            <Swatch color={PAY[x.s] ?? PREV} />
            <span className="flxfrm-paylegend__label">{label(x.s)}</span>
            <span className="flxfrm-paylegend__n">{f.num(x.n) + ' · ' + f.pct((x.n / total) * 100, 0)}</span>
            <span className="flxfrm-paylegend__amt">
              {Object.keys(x.amount ?? {})
                .map((c) => f.money(x.amount[c] ?? 0, c))
                .join(' + ')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Heatmap({ S, t, f, showTip, hideTip }: BodyProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  if (!S.heat.length)
    return (
      <div className="flxfrm-chart is-heat" ref={ref}>
        <EmptyBox title={t('No responses in this range yet.')} />
      </div>
    );
  const m: Record<string, number> = {};
  let max = 0;
  for (const [d, h, v] of S.heat) {
    m[d + '-' + h] = v;
    max = Math.max(max, v);
  }
  // Rows from Monday (0), the WordPress default week start, as the payload counts days.
  const order = [0, 1, 2, 3, 4, 5, 6];
  const monday = new Date(2024, 0, 1);
  let W = Math.max(280, Math.round(width || 500));
  const LBL = 40;
  const TOPL = 18;
  const GAP = 2;
  const cell = Math.max(7, Math.min(26, Math.floor((W - LBL - GAP * 23) / 24)));
  const gridW = cell * 24 + GAP * 23;
  const H = TOPL + 7 * cell + 6 * GAP;
  W = LBL + gridW;
  const hours: number[] = [];
  for (let hr = 0; hr < 24; hr += cell < 14 ? 6 : 3) hours.push(hr);
  return (
    <div className="flxfrm-chart is-heat" ref={ref}>
      {width ? (
        <svg viewBox={'0 0 ' + W + ' ' + H} width={W} height={H} direction="ltr" role="img" aria-label={t('When responses arrive') + ' — ' + t('Day of week and hour of day')}>
          {hours.map((hr) => (
            <text key={hr} x={LBL + hr * (cell + GAP)} y={11} className="flxfrm-axis">
              {pad(hr)}
            </text>
          ))}
          {order.map((d, row) => {
            const day = new Date(monday);
            day.setDate(1 + d);
            const y0 = TOPL + row * (cell + GAP);
            return (
              <g key={d}>
                <text x={0} y={y0 + cell / 2 + 4} className="flxfrm-axis">
                  {f.weekday(day)}
                </text>
                {Array.from({ length: 24 }, (_, hh) => {
                  const v = m[d + '-' + hh] ?? 0;
                  const lvl = v ? Math.min(4, Math.floor((v / max) * 4.999)) : -1;
                  return (
                    <rect
                      key={hh}
                      x={LBL + hh * (cell + GAP)}
                      y={y0}
                      width={cell}
                      height={cell}
                      rx={Math.min(3, cell / 4)}
                      fill={lvl < 0 ? HEAT_NONE : HEAT[lvl]}
                      onMouseMove={(ev) => showTip(ev, f.weekday(day, true) + ' ' + pad(hh) + ':00–' + pad((hh + 1) % 24) + ':00', [{ label: t('Responses'), value: f.num(v) }])}
                      onMouseLeave={hideTip}
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>
      ) : null}
      <div className="flxfrm-heatlegend">
        <span>{t('Less')}</span>
        {[HEAT_NONE, ...HEAT].map((c) => (
          <i key={c} style={{ background: c }} />
        ))}
        <span>{t('More')}</span>
      </div>
    </div>
  );
}
