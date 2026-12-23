// Store screens: money, dates and the blocks more than one tab uses. Shared parts are in ../parts.
import type { ReactNode } from 'react';
import { formatDate } from '@fluxwp/ui';
import { Progress, Stat } from '@fluxwp/ui/reui';
import { Chart } from '../deferred';
import { EmptyBox, Note } from '../parts';
import type { Translate } from './i18n';

type MoneyVal = { amount?: number | null; currency?: string | null; formatted?: string | null } | null | undefined;
type WhenVal = { iso?: string | null; timestamp?: number | null; label?: string | null; relative?: string | null } | null | undefined;
export type MoneyFmt = { symbol: string; position: string; decimal: string; thousand: string } | null | undefined;

/** What every tab gets from the screen. */
export interface TabProps {
  t: Translate;
  lang: string;
  num: (n: number) => string;
  manage: boolean;
  adminUrl: string | undefined;
  /** Query of the address: filters another page or a link asked for. */
  q: URLSearchParams;
  tell: (kind: 'ok' | 'bad', text: string) => void;
  go: (path: string) => void;
}

export function errText(e: unknown, t: Translate): string {
  const msg = e && typeof e === 'object' && 'message' in e ? String(e.message) : '';
  return msg || t('Something went wrong.');
}

export function payloadErr(errors: ReadonlyArray<{ message?: string | null } | null | undefined> | null | undefined): string {
  return (errors ?? [])
    .map((e) => e?.message ?? '')
    .filter(Boolean)
    .join(' ');
}

export function Failed({ error, t }: { error: unknown; t: Translate }) {
  return <Note kind="bad">{errText(error, t)}</Note>;
}

export function money(v?: MoneyVal): string {
  return v?.formatted ?? '';
}

export function moneyCalc(amount: number, currency?: string | null): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'TRY', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency || ''}`.trim();
  }
}

function sepNum(n: number, d: number, dec: string, tho: string): string {
  const [i = '0', f] = Math.abs(n).toFixed(d).split('.');
  return (n < 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, tho) + (f ? dec + f : '');
}

/** Short amount as the classic screens wrote it (flxcm_money_short): ₺318, ₺12,5 K, ₺1,2 M. */
export function moneyShort(amount: number, f: MoneyFmt, t: Translate): string {
  const dec = f?.decimal ?? '.';
  const tho = f?.thousand ?? ',';
  const a = Math.abs(amount);
  const txt = a >= 1e6 ? t('%s M', sepNum(amount / 1e6, 1, dec, tho)) : a >= 1e4 ? t('%s K', sepNum(amount / 1e3, 1, dec, tho)) : sepNum(amount, Math.floor(amount) === amount ? 0 : 2, dec, tho);
  const sym = f?.symbol ?? '';
  const pos = f?.position ?? 'left';
  return (pos === 'left' || pos === 'left_space' ? sym + (pos === 'left_space' ? ' ' : '') + txt : txt + ' ' + sym).trim();
}

/** A share or a change, given in percent (12.3 = 12.3%). */
export function percent(n: number, digits: number, lang: string, sign = false): string {
  try {
    return new Intl.NumberFormat(lang, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: sign ? 'exceptZero' : 'auto' }).format(n / 100);
  } catch {
    return n.toFixed(digits) + '%';
  }
}

export function when(v?: WhenVal): string {
  return v?.label ?? '';
}

export function digitsOnly(phone: string): string {
  return phone.replace(/\D+/g, '');
}

export function adminLink(adminUrl: string | undefined, path: string): string {
  if (!adminUrl) return '';
  return adminUrl.replace(/\/?$/, '/') + path.replace(/^\/+/, '');
}

export const ordersOf = (adminUrl: string | undefined, email: string) => (adminUrl && email ? `${adminLink(adminUrl, 'edit.php?post_type=shop_order')}&s=${encodeURIComponent(email)}` : '');

/** A number of the summary row with its change against the period before. */
export function Kpi({ lang, icon, label, value, delta, hint }: { lang: string; icon: ReactNode; label: string; value: string; delta?: number | null | undefined; hint?: string | undefined }) {
  const change =
    delta == null ? null : (
      <span className={'flxcm-delta' + (delta > 0.05 ? ' is-up' : delta < -0.05 ? ' is-down' : '')}>{percent(delta, Math.abs(delta) < 10 ? 1 : 0, lang, true)}</span>
    );
  return (
    <Stat
      icon={icon}
      label={label}
      value={value}
      note={
        change || hint ? (
          <>
            {change} {hint}
          </>
        ) : undefined
      }
    />
  );
}

export function RevenueChart({ series, t, lang, num, mf }: {
  series: ReadonlyArray<{ date: string; orders: number; revenue: { amount: number; currency: string; formatted: string } }>;
  t: Translate;
  lang: string;
  num: (n: number) => string;
  mf: MoneyFmt;
}) {
  const written = new Map(series.map((d) => [d.revenue.amount, d.revenue.formatted]));
  return (
    <Chart
      kind="bar"
      height={240}
      label={t('Daily revenue')}
      labels={series.map((d) => d.date)}
      series={[{ label: t('Net revenue'), data: series.map((d) => d.revenue.amount) }]}
      format={(v) => written.get(v) ?? moneyShort(v, mf, t)}
      formatTick={(v) => moneyShort(v, mf, t)}
      tickLabel={(ymd) => formatDate(ymd, lang, 'short')}
      formatLabel={(ymd, i) => `${formatDate(ymd, lang, 'short')} · ${num(series[i]?.orders ?? 0)} ${t('orders')}`}
    />
  );
}

export interface Bar {
  key: string;
  label: string;
  amount: number;
  formatted: string;
  sub: string;
}

/** Shares of a total, biggest first. */
export function BarsList({ items, empty }: { items: readonly Bar[]; empty: string }) {
  if (!items.length) return <EmptyBox title={empty} />;
  const max = Math.max(1, ...items.map((r) => r.amount));
  return (
    <ul className="flxcm-bars">
      {items.map((r) => (
        <li key={r.key}>
          <span>{r.label}</span>
          <strong className="flxpt-amount">{r.formatted}</strong>
          <Progress value={r.amount} max={max} aria-label={r.label} />
          <small>{r.sub}</small>
        </li>
      ))}
    </ul>
  );
}

export interface Item {
  key: string | number;
  href?: string | null | undefined;
  title: ReactNode;
  sub?: ReactNode;
  side?: ReactNode;
}

/** Short list of records; a row with an address is one link. */
export function ItemList({ items }: { items: readonly Item[] }) {
  return (
    <ul className="flxcm-list">
      {items.map((x) => {
        const body = (
          <>
            <span className="flxpt-cell">
              <strong>{x.title}</strong>
              {x.sub && <small>{x.sub}</small>}
            </span>
            {x.side && <span className="flxpt-cell flxcm-side">{x.side}</span>}
          </>
        );
        return <li key={x.key}>{x.href ? <a href={x.href}>{body}</a> : <div>{body}</div>}</li>;
      })}
    </ul>
  );
}
