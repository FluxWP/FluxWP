import { useEffect, useState, type FormEvent } from 'react';
import { Coins, Download, Package, Receipt, RefreshCw, ShoppingCart, Truck } from 'lucide-react';
import { useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCommerceReport, FlxCommerceReportCategories, FlxCommerceReportDays, FlxCommerceReportMethods, FlxCommerceReportProducts } from '@fluxwp/graphql/operations';
import type { FlxCommerceReportDaysQuery, FlxCommerceReportProductsQuery } from '@fluxwp/graphql/types';
import { DataTable, DatePicker, formatDate, Loading, PageActions, type DataTableColumn } from '@fluxwp/ui';
import { Button, Segmented, StatGroup } from '@fluxwp/ui/reui';
import { EmptyBox, Section } from '../parts';
import { adminLink, BarsList, decimal, Failed, Kpi, money, moneyShort, RevenueChart, type TabProps } from './common';
import { csvDownload } from './csv';

type Product = NonNullable<FlxCommerceReportProductsQuery['flxCommerceReportProducts']>['nodes'][number];
type Day = NonNullable<FlxCommerceReportDaysQuery['flxCommerceReportDays']>['nodes'][number];
const PRESETS = ['D7', 'D30', 'D90', 'MONTH', 'LAST_MONTH', 'YEAR'] as const;
type Preset = (typeof PRESETS)[number];
const today = () => new Date().toISOString().slice(0, 10);

/** Store › Sales report: totals, daily revenue, products, categories and payment methods of a period. */
export function ReportsTab({ t, lang, num, q, adminUrl }: TabProps) {
  const { client } = useGraphQL();
  const [preset, setPreset] = useState<Preset>(PRESETS.find((x) => x === q.get('preset')?.toUpperCase()) ?? 'D30');
  const [range, setRange] = useState({ from: q.get('from') ?? '', to: q.get('to') ?? '' });
  const [exporting, setExporting] = useState(false);
  const { from, to } = range;
  const vars = { preset: from && to ? null : preset, from: from || null, to: to || null };
  const report = useFlxQuery(FlxCommerceReport, vars);
  const days = useFlxQuery(FlxCommerceReportDays, { ...vars, first: 50 });
  const products = useFlxQuery(FlxCommerceReportProducts, { ...vars, first: 50 });
  const categories = useFlxQuery(FlxCommerceReportCategories, vars);
  const methods = useFlxQuery(FlxCommerceReportMethods, vars);

  // The chart needs every day of the period: the pages after the first are read behind it.
  const [allDays, setAllDays] = useState<Day[]>([]);
  useEffect(() => {
    let active = true;
    const conn = days.data?.flxCommerceReportDays;
    const nodes = conn?.nodes ?? [];
    setAllDays(nodes);
    let after = conn?.pageInfo?.hasNextPage ? (conn.pageInfo.endCursor ?? null) : null;
    if (!after) return;
    void (async () => {
      const all = [...nodes];
      for (let i = 0; i < 8 && after; i++) {
        const res: FlxCommerceReportDaysQuery = await client.request(FlxCommerceReportDays, { ...vars, first: 50, after });
        const more = res.flxCommerceReportDays;
        if (!more || !active) break;
        all.push(...more.nodes);
        after = more.pageInfo.hasNextPage ? (more.pageInfo.endCursor ?? null) : null;
      }
      if (active) setAllDays(all);
    })();
    return () => {
      active = false;
    };
  }, [days.data, client, vars.preset, vars.from, vars.to]);

  const s = report.data?.flxCommerceReport;
  const mf = report.data?.flxCommerceMoneyFormat;
  const short = (m?: { amount: number }) => moneyShort(m?.amount ?? 0, mf, t);
  const [dates, setDates] = useState(range);
  useEffect(() => {
    if (s) setDates({ from: s.from, to: s.to });
  }, [s?.from, s?.to]);
  const productRows = products.data?.flxCommerceReportProducts?.nodes ?? [];
  const categoryRows = categories.data?.flxCommerceReportCategories?.nodes ?? [];
  const methodRows = methods.data?.flxCommerceReportMethods?.nodes ?? [];
  const productSum = productRows.reduce((sum, p) => sum + p.total.amount, 0);

  const exportCsv = async () => {
    if (!s) return;
    setExporting(true);
    try {
      const all = [...productRows];
      const info = products.data?.flxCommerceReportProducts?.pageInfo;
      let after = info?.hasNextPage ? (info.endCursor ?? null) : null;
      for (let i = 0; after && i < 20; i++) {
        const res: FlxCommerceReportProductsQuery = await client.request(FlxCommerceReportProducts, { ...vars, first: 50, after });
        const conn = res.flxCommerceReportProducts;
        if (!conn) break;
        all.push(...conn.nodes);
        after = conn.pageInfo.hasNextPage ? (conn.pageInfo.endCursor ?? null) : null;
      }
      csvDownload(`sales-${s.from}_${s.to}.csv`, [t('Summary'), `${s.from} – ${s.to}`], [
        [t('Gross revenue'), s.gross.amount.toFixed(2)],
        [t('Refunds'), s.refunds.amount.toFixed(2)],
        [t('Net revenue'), s.revenue.amount.toFixed(2)],
        [t('Shipping income'), s.shipping.amount.toFixed(2)],
        [t('Tax'), s.tax.amount.toFixed(2)],
        [t('Discount'), s.discount.amount.toFixed(2)],
        [t('Orders'), String(s.orders)],
        [t('Items sold'), String(s.items)],
        [t('Average order'), s.aov.amount.toFixed(2)],
        [],
        [t('Day'), t('Net revenue'), t('Orders')],
        ...allDays.map((d) => [d.date, d.revenue.amount.toFixed(2), String(d.orders)]),
        [],
        [t('Product'), t('Qty'), t('Net sales')],
        ...all.map((p) => [p.name, String(p.quantity), p.total.amount.toFixed(2)]),
        [],
        [t('Category'), t('Qty'), t('Net sales')],
        ...categoryRows.map((c) => [c.name, String(c.quantity), c.total.amount.toFixed(2)]),
        [],
        [t('Payment method'), t('Orders'), t('Net sales')],
        ...methodRows.map((m) => [m.title, String(m.orders), m.total.amount.toFixed(2)]),
      ]);
    } finally {
      setExporting(false);
    }
  };

  const columns: DataTableColumn<Product>[] = [
    { id: 'product', label: t('Product'), render: (p) => (p.productId && adminUrl ? <a href={adminLink(adminUrl, `post.php?post=${p.productId}&action=edit`)}>{p.name}</a> : p.name) },
    { id: 'qty', label: t('Qty'), minPreset: 'simple', className: 'flxpt-num flxpt-tabular', render: (p) => num(p.quantity) },
    { id: 'sales', label: t('Net sales'), minPreset: 'simple', className: 'flxpt-num', render: (p) => <span className="flxpt-amount">{money(p.total)}</span> },
    { id: 'share', label: t('Share'), className: 'flxpt-num flxpt-tabular', render: (p) => (productSum > 0 ? `${decimal((p.total.amount / productSum) * 100, 1, lang)}%` : '—') },
  ];

  return (
    <>
      <PageActions>
        <Button type="button" variant="outline" disabled={!s || exporting} onClick={() => void exportCsv()}>
          <Download aria-hidden="true" />
          {t('Download CSV')}
        </Button>
      </PageActions>
      <form
        className="flxpt-row flxcm-range"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setRange(dates);
        }}
      >
        <Segmented<Preset | ''>
          aria-label={t('Period')}
          value={from ? '' : preset}
          onValueChange={(v) => {
            if (v) setPreset(v);
            setRange({ from: '', to: '' });
          }}
          options={[
            { value: 'D7', label: t('7 days') },
            { value: 'D30', label: t('30 days') },
            { value: 'D90', label: t('90 days') },
            { value: 'MONTH', label: t('This month') },
            { value: 'LAST_MONTH', label: t('Last month') },
            { value: 'YEAR', label: t('This year') },
          ]}
        />
        <DatePicker value={dates.from} onChange={(v) => setDates((d) => ({ ...d, from: v }))} locale={lang} quick={false} required max={today()} aria-label={t('From')} />
        <span aria-hidden="true">–</span>
        <DatePicker value={dates.to} onChange={(v) => setDates((d) => ({ ...d, to: v }))} locale={lang} quick={false} required max={today()} aria-label={t('To')} />
        <Button type="submit">{t('Show')}</Button>
      </form>
      {report.isLoading && <Loading />}
      {report.error && <Failed t={t} error={report.error} />}
      <StatGroup className="flxcm-six">
        <Kpi lang={lang} icon={<Coins aria-hidden="true" />} label={t('Net revenue')} value={short(s?.revenue)} delta={s?.revenueDelta} />
        <Kpi lang={lang} icon={<Receipt aria-hidden="true" />} label={t('Orders')} value={num(s?.orders ?? 0)} delta={s?.ordersDelta} />
        <Kpi lang={lang} icon={<Package aria-hidden="true" />} label={t('Items sold')} value={num(s?.items ?? 0)} delta={s?.itemsDelta} />
        <Kpi lang={lang} icon={<ShoppingCart aria-hidden="true" />} label={t('Average order')} value={short(s?.aov)} delta={s?.aovDelta} />
        <Kpi lang={lang} icon={<RefreshCw aria-hidden="true" />} label={t('Refunds')} value={short(s?.refunds)} />
        <Kpi lang={lang} icon={<Truck aria-hidden="true" />} label={t('Shipping income')} value={short(s?.shipping)} />
      </StatGroup>
      <Section
        title={t('Daily revenue')}
        actions={
          s?.from && s.to ? (
            <span className="flxpt-muted">
              {formatDate(s.from, lang)} – {formatDate(s.to, lang)}
            </span>
          ) : undefined
        }
      >
        {allDays.length === 0 || !s?.orders ? <EmptyBox title={t('No paid orders in this period.')} /> : <RevenueChart series={allDays} t={t} lang={lang} num={num} mf={mf} />}
      </Section>
      <div className="flxcm-grid">
        <div className="is-wide">
          <DataTable<Product>
            id="flxcm-report-products"
            label={t('Products')}
            header={<h2 className="flxpt-head">{t('Products')}</h2>}
            rows={productRows}
            rowId={(p) => String(p.productId || p.name)}
            columns={columns}
            features={['resizing', 'reordering']}
            busy={products.isFetching}
            status={products.isLoading ? <Loading /> : productRows.length === 0 ? <EmptyBox icon={Package} title={t('No sales in this period.')} /> : undefined}
          />
        </div>
        <div className="flxpt-stack">
          <Section title={t('Categories')}>
            <BarsList
              items={categoryRows.slice(0, 8).map((c) => ({ key: c.name, label: c.name, amount: c.total.amount, formatted: c.total.formatted, sub: `${num(c.quantity)} ${t('pcs')}` }))}
              empty={t('No sales in this period.')}
            />
          </Section>
          <Section title={t('Payment methods')}>
            <BarsList items={methodRows.map((m) => ({ key: m.title, label: m.title, amount: m.total.amount, formatted: m.total.formatted, sub: `${num(m.orders)} ${t('orders')}` }))} empty={t('No sales in this period.')} />
          </Section>
        </div>
      </div>
      {s?.counted && <p className="flxpt-muted">{s.counted}</p>}
    </>
  );
}
