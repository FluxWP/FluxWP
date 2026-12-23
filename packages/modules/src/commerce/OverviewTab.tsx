import { useState } from 'react';
import { ArrowRight, CircleCheck, Coins, Package, Receipt, ShoppingBag, ShoppingCart, Truck, Users } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxCommerceReportMethods, FlxCommerceReportProducts, FlxCommerceSummary } from '@fluxwp/graphql/operations';
import type { FlxCommerceReportPreset } from '@fluxwp/graphql/types';
import { Loading, PageActions } from '@fluxwp/ui';
import { Button, Segmented, StatGroup } from '@fluxwp/ui/reui';
import { EmptyBox, Section, StatusBadge } from '../parts';
import { adminLink, BarsList, Failed, ItemList, Kpi, moneyShort, RevenueChart, type TabProps } from './common';

const PRESETS: Record<string, FlxCommerceReportPreset> = { 7: 'D7', 30: 'D30', 90: 'D90' };
const hidden = () => typeof document !== 'undefined' && document.hidden;

/** Store › Overview: sales of the period, what waits for payment and what runs out. */
export function OverviewTab({ t, lang, num, adminUrl, go }: TabProps) {
  const [days, setDays] = useState(30);
  const q = useFlxQuery(FlxCommerceSummary, { days }, { refetchInterval: () => (hidden() ? false : 60_000) });
  const s = q.data?.flxCommerceSummary;
  const mf = q.data?.flxCommerceMoneyFormat;
  const short = (m?: { amount: number }) => moneyShort(m?.amount ?? 0, mf, t);
  const preset = PRESETS[days] ?? null;
  const range = { first: 6, preset, from: days === 1 ? (s?.from ?? null) : null, to: days === 1 ? (s?.to ?? null) : null };
  const enabled = Boolean(preset || s?.from);
  const products = useFlxQuery(FlxCommerceReportProducts, range, { enabled });
  const methods = useFlxQuery(FlxCommerceReportMethods, range, { enabled });

  const period = (
    <PageActions>
      <Segmented
        aria-label={t('Period')}
        value={String(days)}
        onValueChange={(v) => setDays(Number(v))}
        options={[
          { value: '1', label: t('Today') },
          { value: '7', label: t('7 days') },
          { value: '30', label: t('30 days') },
          { value: '90', label: t('90 days') },
        ]}
      />
    </PageActions>
  );
  if (q.isLoading || q.error)
    return (
      <>
        {period}
        {q.error ? <Failed t={t} error={q.error} /> : <Loading />}
      </>
    );

  const awaiting = s?.awaitingOrders ?? [];
  const low = s?.lowStock ?? [];
  const links = adminUrl
    ? [
        { Icon: Receipt, label: t('Orders'), href: adminLink(adminUrl, 'edit.php?post_type=shop_order') },
        { Icon: Package, label: t('Products'), href: adminLink(adminUrl, 'edit.php?post_type=product') },
        { Icon: ShoppingBag, label: t('New product'), href: adminLink(adminUrl, 'post-new.php?post_type=product') },
        { Icon: Coins, label: t('Coupons'), href: adminLink(adminUrl, 'edit.php?post_type=shop_coupon') },
        { Icon: Truck, label: t('Shipping'), href: adminLink(adminUrl, 'admin.php?page=wc-settings&tab=shipping') },
      ]
    : [];

  return (
    <>
      {period}
      <StatGroup>
        <Kpi lang={lang} icon={<Coins aria-hidden="true" />} label={t('Net revenue')} value={short(s?.revenue)} delta={s?.revenueDelta} />
        <Kpi lang={lang} icon={<Receipt aria-hidden="true" />} label={t('Orders')} value={num(s?.orders ?? 0)} delta={s?.ordersDelta} />
        <Kpi lang={lang} icon={<ShoppingCart aria-hidden="true" />} label={t('Average order')} value={short(s?.aov)} delta={s?.aovDelta} />
        <Kpi lang={lang} icon={<Users aria-hidden="true" />} label={t('Customers')} value={num(s?.customers ?? 0)} hint={s?.newCustomers ? t('%s new', num(s.newCustomers)) : undefined} />
      </StatGroup>
      {s?.period && <p className="flxpt-muted">{s.period}</p>}
      <div className="flxcm-grid">
        <Section
          className="is-wide"
          title={t('Daily revenue')}
          actions={
            s?.from && s.to ? (
              <Button type="button" variant="link" size={null} onClick={() => go(`reports?from=${s.from}&to=${s.to}`)}>
                {t('Full report')}
                <ArrowRight aria-hidden="true" className="flxpt-flip" />
              </Button>
            ) : undefined
          }
        >
          {days === 1 ? (
            <EmptyBox title={t('Pick 7 days or longer for the daily chart.')} />
          ) : !s?.orders ? (
            <EmptyBox title={t('No paid orders in this period.')} />
          ) : (
            <RevenueChart series={s.series} t={t} lang={lang} num={num} mf={mf} />
          )}
        </Section>
        <Section title={t('Awaiting payment')} actions={awaiting.length ? <StatusBadge tone="warn">{num(s?.awaiting ?? 0)}</StatusBadge> : undefined}>
          {awaiting.length === 0 ? (
            <EmptyBox icon={CircleCheck} title={t('No orders awaiting payment.')} />
          ) : (
            <ItemList
              items={awaiting.map((o) => ({
                key: o.id,
                href: o.url,
                title: `#${o.number} · ${o.name}`,
                sub: `${o.method} · ${o.ago}`,
                side: (
                  <>
                    <strong className="flxpt-amount">{o.total}</strong>
                    <StatusBadge tone={o.receiptIn ? 'ok' : 'warn'}>{o.receiptIn ? t('Receipt in') : o.statusLabel}</StatusBadge>
                  </>
                ),
              }))}
            />
          )}
        </Section>
        <Section title={t('Best sellers')}>
          <BarsList
            items={(products.data?.flxCommerceReportProducts?.nodes ?? []).map((p) => ({ key: String(p.productId || p.name), label: p.name, amount: p.total.amount, formatted: p.total.formatted, sub: `${num(p.quantity)} ${t('pcs')}` }))}
            empty={t('No sales in this period.')}
          />
        </Section>
        <Section title={t('Low stock')} actions={<span className="flxpt-muted">{t('threshold %s', num(s?.lowStockThreshold ?? 0))}</span>}>
          {low.length === 0 ? (
            <EmptyBox icon={CircleCheck} title={t('No products running low.')} />
          ) : (
            <ItemList
              items={low.map((p) => ({
                key: p.id,
                href: p.url,
                title: p.name,
                sub: p.sku,
                side: <StatusBadge tone={p.stock <= 0 ? 'bad' : 'warn'}>{p.stock <= 0 ? t('Out of stock') : t('%s left', num(p.stock))}</StatusBadge>,
              }))}
            />
          )}
        </Section>
        <Section title={t('Payment methods')}>
          <BarsList
            items={(methods.data?.flxCommerceReportMethods?.nodes ?? []).map((m) => ({ key: m.title, label: m.title, amount: m.total.amount, formatted: m.total.formatted, sub: `${num(m.orders)} ${t('orders')}` }))}
            empty={t('No sales in this period.')}
          />
        </Section>
      </div>
      {links.length > 0 && (
        <nav className="flxpt-row" aria-label={t('Store')}>
          {links.map(({ Icon, label, href }) => (
            <Button key={href} asChild variant="outline">
              <a href={href}>
                <Icon aria-hidden="true" />
                {label}
              </a>
            </Button>
          ))}
        </nav>
      )}
    </>
  );
}
