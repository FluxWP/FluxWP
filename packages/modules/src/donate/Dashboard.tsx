// Donation dashboard: period (7 / 30 / 90 days or custom), KPIs, donations per day (stacked SVG columns
// with a tooltip), one-time vs recurring, the newest donations (3.3.0), by donation type, by form, top donors. Same layout as the
// classic page; the data comes ready from FlxDonateDashboard (PHP preloads the 30 day view).
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxDonateDashboard, FlxDonateDonations } from '@fluxwp/graphql/operations';
import type { FlxDonateDashboardQuery, FlxDonationRange } from '@fluxwp/graphql/types';
import { DatePicker, Loading, Screen } from '@fluxwp/ui';
import { Button, Progress, Segmented, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { HeartHandshake } from 'lucide-react';
import { Chart } from '../deferred';
import { useHost } from '../host';
import { EmptyBox, Section } from '../parts';
import { DonationSheet, type DonationTarget } from './Detail';
import { GiftTable } from './Donations';
import { Failed, Go, Ico, percent, useDonate } from './shared';

type D = FlxDonateDashboardQuery['flxDonationDashboard'];
type Fmt = { num: (n: number, d?: number) => string; money: (n: number) => string; short: (n: number) => string; pct: (n: number, sign?: boolean) => string };

/** Chart colours next to the accent. */
const BLUE = '#2F6FA3';
const AMBER = '#E0A526';
const SLATE = '#94A3B8';

const RANGES: { key: FlxDonationRange; label: string }[] = [
  { key: 'DAYS_7' as FlxDonationRange, label: '7 days' },
  { key: 'DAYS_30' as FlxDonationRange, label: '30 days' },
  { key: 'DAYS_90' as FlxDonationRange, label: '90 days' },
  { key: 'CUSTOM' as FlxDonationRange, label: 'Custom' },
];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const shift = (day: string, n: number) => {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Second series colour: a blue brand colour would hide the recurring series, so it turns amber. */
function second(c1: string): string {
  const m = c1.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  if (!m) return BLUE;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x ?? '0', 16) / 255) as [number, number, number];
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return d > 0.08 && h >= 180 && h <= 260 ? AMBER : BLUE;
}

export function Dashboard({ notice }: { notice: ReactNode }) {
  const host = useHost();
  const { t, lang } = useDonate();
  const [range, setRange] = useState<FlxDonationRange>('DAYS_30' as FlxDonationRange);
  const [seg, setSeg] = useState<FlxDonationRange>('DAYS_30' as FlxDonationRange);
  const [from, setFrom] = useState(() => shift(today(), -29));
  const [to, setTo] = useState(today);
  const [applied, setApplied] = useState<{ from: string; to: string } | null>(null);
  const vars = range === 'CUSTOM' && applied ? { range, from: applied.from, to: applied.to } : { range };
  const q = useFlxQuery(FlxDonateDashboard, vars, { placeholderData: keepPreviousData });
  const d = q.data?.flxDonationDashboard;
  const root = useRef<HTMLDivElement>(null);
  const [c1, setC1] = useState('#1F2937');
  useLayoutEffect(() => {
    const el = root.current?.closest('.flxdn') ?? root.current;
    if (!el) return;
    const v = getComputedStyle(el).getPropertyValue('--flux-primary').trim();
    const dark = !!el.closest('[data-theme="dark"]') || document.documentElement.classList.contains('flxa-dark');
    const m = v.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
    const lum = m ? (0.299 * parseInt(m[1] ?? '0', 16) + 0.587 * parseInt(m[2] ?? '0', 16) + 0.114 * parseInt(m[3] ?? '0', 16)) / 255 : 1;
    // A dark brand colour would vanish on the dark background: a light slate stands in for it there.
    if (dark && lum < 0.35) setC1(SLATE);
    else if (/^#[0-9a-f]{3,8}$|^rgb/i.test(v)) setC1(v);
  }, [d]);
  const c2 = second(c1);

  const fmt = useMemo<Fmt>(() => {
    const locale = lang.replace('_', '-') || 'tr-TR';
    const num = (n: number, dg = 0) => {
      try {
        return new Intl.NumberFormat(locale, { maximumFractionDigits: dg, minimumFractionDigits: dg }).format(n);
      } catch {
        return String(n);
      }
    };
    const money = (n: number) => {
      const dg = Math.abs(n - Math.round(n)) < 0.005 ? 0 : 2;
      const sym = d?.symbol ?? '₺';
      return d && d.currency !== 'TRY' && sym.length === 1 ? sym + num(n, dg) : num(n, dg) + ' ' + sym;
    };
    const short = (n: number) => {
      try {
        return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
      } catch {
        return num(n);
      }
    };
    return { num, money, short, pct: (n, sign) => percent(n, lang, sign) };
  }, [lang, d?.symbol, d?.currency]);

  const pick = (r: FlxDonationRange) => {
    setSeg(r);
    if (r !== 'CUSTOM') setRange(r);
  };
  const apply = () => {
    if (!from || !to) return;
    setApplied({ from: from <= to ? from : to, to: from <= to ? to : from });
    setRange('CUSTOM' as FlxDonationRange);
  };

  const own = d?.ownOnly ?? false;
  const all = d?.canList ?? false;
  const actions = all ? (
    <>
      <Button variant="outline" asChild>
        <Go href={d?.listUrl ?? ''}>{t('All donations')}</Go>
      </Button>
      <Button asChild>
        <Go href={d?.donorsUrl ?? ''}>{t('Donors')}</Go>
      </Button>
    </>
  ) : own && d ? (
    <Button variant="outline" asChild>
      <Go href={d.listUrl}>{t('My referrals')}</Go>
    </Button>
  ) : null;

  return (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Donation dashboard')} subtitle={t('Donations, donors and recurring gifts at a glance.')} actions={actions} notice={notice}>
      <div ref={root} className="flxpt-stack">
        <div className="flxpt-row" role="group" aria-label={t('Period')}>
          <Segmented value={seg} onValueChange={pick} options={RANGES.map((r) => ({ value: r.key, label: t(r.label) }))} aria-label={t('Period')} />
          {seg === 'CUSTOM' ? (
            <div className="flxpt-row flxdn-dates">
              <DatePicker value={from} onChange={setFrom} aria-label={t('From')} />
              <span aria-hidden="true">–</span>
              <DatePicker value={to} onChange={setTo} aria-label={t('To')} />
              <Button variant="outline" type="button" onClick={apply}>
                {t('Apply')}
              </Button>
            </div>
          ) : null}
          {all && d ? (
            <Button variant="outline" asChild className="is-last">
              <a href={d.csvUrl}>
                <Ico name="download" />
                {t('Export CSV')}
              </a>
            </Button>
          ) : null}
        </div>
        <div className="flxpt-stack" aria-live="polite" aria-busy={q.isFetching}>
          {d ? <Body d={d} fmt={fmt} c1={c1} c2={c2} /> : q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />}
        </div>
      </div>
    </Screen>
  );
}

function Body({ d, fmt, c1, c2 }: { d: D; fmt: Fmt; c1: string; c2: string }) {
  const { t } = useDonate();
  if (!d.hasAny) {
    return (
      <Section>
        <EmptyBox icon={HeartHandshake} title={t('No donations yet')} body={t('Donations appear here as soon as someone pays through a Flux Forms payment form. Payments taken before Flux Donate was installed can be imported on the Settings page.')} />
        {d.importUrl ? (
          <Button asChild className="flxdn-center">
            <Go href={d.importUrl}>{t('Import existing payments')}</Go>
          </Button>
        ) : null}
      </Section>
    );
  }
  const n = d.now;
  const p = d.prev;
  const gifts = (k: number) => fmt.num(k) + ' ' + (k === 1 ? t('gift') : t('gifts'));
  const delta = (now: number, prev: number) => {
    if (!prev) return <span>{t('no gifts in the previous period')}</span>;
    const pc = Math.round(((now - prev) / prev) * 100);
    return (
      <span>
        <b className={'flxdn-delta' + (pc > 0 ? ' is-up' : pc < 0 ? ' is-down' : '')}>
          {pc > 0 ? '▲ ' : pc < 0 ? '▼ ' : ''}
          {fmt.pct(pc, true)}
        </b>{' '}
        {t('vs previous period')}
      </span>
    );
  };
  const listLink = (k: 'dtype' | 'form', id: number) => (d.listUrl && (k === 'dtype' || id) ? `${d.listUrl}&${k}=${id}&from=${d.from}&to=${d.to}` : '');
  return (
    <>
      <StatGroup className="flxdn-six">
        <Stat label={t('Total donations')} value={fmt.money(n.total)} note={<Lines>{delta(n.total, p.total)}{gifts(n.gifts)}</Lines>} />
        <Stat label={t('Donors')} value={fmt.num(n.donors)} note={t('all time: %s donors', fmt.num(d.allDonors))} />
        <Stat label={t('New donors')} value={fmt.num(n.newDonors)} note={<Lines>{t('first gift in this period')}{delta(n.newDonors, p.newDonors)}</Lines>} />
        <Stat label={t('Average gift')} value={fmt.money(n.average)} note={<Lines>{t('per gift')}{delta(n.average, p.average)}</Lines>} />
        <Stat label={t('Recurring (monthly)')} value={fmt.money(d.mrr)} note={t('monthly value of active ones')} />
        <Stat label={t('Active recurring donations')} value={fmt.num(d.activeSubscriptions)} note={d.pastDueSubscriptions ? t('%s past due', fmt.num(d.pastDueSubscriptions)) : ''} />
      </StatGroup>
      <div className="flxdn-grid is-wide">
        <Section title={t('Donations per day')} description={t('Received amount, one-time and recurring')}>
          <Chart
            kind="bar"
            stacked
            height={260}
            labels={d.series.map((r) => r.label)}
            series={[
              { label: t('One-time'), data: d.series.map((r) => r.oneTime), color: c1 },
              { label: t('Recurring'), data: d.series.map((r) => r.recurring), color: c2 },
            ]}
            format={(v) => fmt.money(v)}
            formatTick={(v) => fmt.short(v)}
            label={t('Donations per day')}
          />
        </Section>
        <Section title={t('One-time vs recurring')} description={`${d.fromLabel} – ${d.toLabel}`}>
          <Split a={d.oneTime} b={d.recurring} fmt={fmt} c1={c1} c2={c2} gifts={gifts} />
        </Section>
      </div>
      <div className={'flxdn-grid' + (d.canList ? ' is-wide' : '')}>
        {d.canList ? <Recent listUrl={d.listUrl} /> : null}
        <div className={d.canList ? 'flxpt-stack' : 'flxdn-grid flxdn-full'}>
          <Section title={t('By donation type')}>
            <Bars rows={d.byType} fmt={fmt} gifts={gifts} link={(r) => listLink('dtype', r.id)} />
          </Section>
          <Section title={t('By form')}>
            <Bars rows={d.byForm} fmt={fmt} gifts={gifts} link={(r) => listLink('form', r.id)} />
          </Section>
        </div>
      </div>
      <Section title={t('Top donors')}>
        {d.topDonors.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">#</TableHead>
                <TableHead scope="col">{t('Donor')}</TableHead>
                <TableHead scope="col" className="flxpt-num">
                  {t('Gifts')}
                </TableHead>
                <TableHead scope="col" className="flxpt-num">
                  {t('Amount')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.topDonors.map((r, i) => (
                <TableRow key={r.id || i}>
                  <TableCell className="flxpt-muted">{i + 1}</TableCell>
                  <TableCell>
                    <div className="flxpt-cell">
                      {r.url ? <Go href={r.url}>{r.name}</Go> : r.name}
                      {r.contact && r.contact !== r.name ? <small>{r.contact}</small> : null}
                    </div>
                  </TableCell>
                  <TableCell className="flxpt-num">{fmt.num(r.gifts)}</TableCell>
                  <TableCell className="flxpt-num">
                    <span className="flxpt-amount">{fmt.money(r.amount)}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="flxpt-muted">{t('No donations in this period.')}</p>
        )}
      </Section>
    </>
  );
}

/** The newest donations, whatever the period; a row opens the donation beside the dashboard. */
function Recent({ listUrl }: { listUrl: string }) {
  const { t } = useDonate();
  const [target, setTarget] = useState<DonationTarget | null>(null);
  const q = useFlxQuery(FlxDonateDonations, { first: 8, filter: { newestFirst: true } });
  const rows = q.data?.flxDonationList.nodes;
  if (!rows) {
    return <Section title={t('Recent donations')}>{q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />}</Section>;
  }
  return (
    <>
      <GiftTable
        id="flxdn-recent"
        brief
        rows={rows}
        onInspect={setTarget}
        header={
          <>
            <h2 className="flxpt-head">{t('Recent donations')}</h2>
            <Go href={listUrl}>{t('All donations')}</Go>
          </>
        }
      />
      {target ? <DonationSheet target={target} onClose={() => setTarget(null)} /> : null}
    </>
  );
}

/** Two short lines under a number. */
const Lines = ({ children }: { children: ReactNode[] }) => (
  <span className="flxdn-lines2">
    {children.map((c, i) => (
      <span key={i}>{c}</span>
    ))}
  </span>
);

type Bar = D['byType'][number];
function Bars({ rows, fmt, gifts, link }: { rows: Bar[]; fmt: Fmt; gifts: (n: number) => string; link: (r: Bar) => string }) {
  const { t } = useDonate();
  if (!rows.length) return <p className="flxpt-muted">{t('No donations in this period.')}</p>;
  const max = rows.reduce((m, r) => Math.max(m, r.amount), 0) || 1;
  return (
    <ul className="flxdn-bars">
      {rows.map((r, i) => {
        const url = link(r);
        return (
          <li key={`${r.id}-${i}`}>
            <span>{url ? <Go href={url}>{r.label}</Go> : r.label}</span>
            <span className="flxdn-bars__val">
              <b>{fmt.money(r.amount)}</b> <small>{gifts(r.gifts)}</small>
            </span>
            <Progress value={Math.max(2, Math.round((100 * r.amount) / max))} aria-label={r.label} />
          </li>
        );
      })}
    </ul>
  );
}

function Split({ a, b, fmt, c1, c2, gifts }: { a: D['oneTime']; b: D['recurring']; fmt: Fmt; c1: string; c2: string; gifts: (n: number) => string }) {
  const { t } = useDonate();
  const total = a.amount + b.amount;
  const R = 52;
  const C = 2 * Math.PI * R;
  const la = total > 0 ? (C * a.amount) / total : 0;
  const li = (color: string, label: string, v: { amount: number; gifts: number }) => (
    <li>
      <i style={{ background: color }} />
      <span>{label}</span>
      <small>{gifts(v.gifts)}</small>
      <b>
        {fmt.money(v.amount)}
        {total ? ' · ' + fmt.pct(Math.round((100 * v.amount) / total)) : ''}
      </b>
    </li>
  );
  return (
    <div className="flxdn-donut">
      <svg viewBox="0 0 140 140" role="img" aria-label={t('One-time vs recurring')}>
        <circle cx="70" cy="70" r={R} fill="none" className="flxdn-donut__track" strokeWidth="18" />
        {total > 0 ? <circle cx="70" cy="70" r={R} fill="none" stroke={c1} strokeWidth="18" strokeDasharray={`${la} ${C - la}`} transform="rotate(-90 70 70)" /> : null}
        {total > 0 && b.amount > 0 ? <circle cx="70" cy="70" r={R} fill="none" stroke={c2} strokeWidth="18" strokeDasharray={`${C - la} ${la}`} strokeDashoffset={-la} transform="rotate(-90 70 70)" /> : null}
        <text x="70" y="68" textAnchor="middle" className="flxdn-donut__center">
          {total ? fmt.pct(Math.round((100 * b.amount) / total)) : '–'}
        </text>
        <text x="70" y="86" textAnchor="middle" className="flxdn-donut__centersub">
          {t('Recurring')}
        </text>
      </svg>
      <ul className="flxdn-legend">
        {li(c1, t('One-time'), a)}
        {li(c2, t('Recurring'), b)}
      </ul>
    </div>
  );
}

