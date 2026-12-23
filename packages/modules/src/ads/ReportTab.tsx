import { Megaphone, Receipt, UserPlus, Wallet, X } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsReport } from '@fluxwp/graphql/operations';
import type { FlxAdsReportFragment } from '@fluxwp/graphql/types';
import { DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Progress, Stat, StatGroup } from '@fluxwp/ui/reui';
import { EmptyBox } from '../parts';
import { Channel, Dash, Failed, FilterBar, Roas, toVars, useEnv, useFilter } from './common';

type Row = FlxAdsReportFragment['rows'][number];
type Payment = FlxAdsReportFragment['recent'][number];

/** Flux Ads › Report: which channel, campaign or ad brought which payment, with spend where it is known. */
export function ReportTab() {
  const { t, tn, num, pct, roas, go } = useEnv();
  const f = useFilter();
  const q = useFlxQuery(FlxAdsReport, { filter: toVars(f.applied) }, { placeholderData: (old) => old });
  if (q.isLoading) return <Loading />;
  const r = q.data?.flxAdsReport;
  if (!r) return <Failed q={q} t={t} />;
  const tot = r.totals;

  const columns: DataTableColumn<Row>[] = [
    {
      id: 'name',
      label: r.byLabel,
      className: 'flxpt-block',
      render: (row) => (
        <Channel ch={row.channel}>
          {r.by === 'channel' ? (
            <Button type="button" variant="link" size={null} className="flxpt-link" onClick={() => f.jump({ channel: row.key || '-', by: 'campaign' })}>
              {row.label}
            </Button>
          ) : (
            row.label
          )}
          {r.by === 'campaign' && row.key !== '' && <small>{row.channelLabel}</small>}
        </Channel>
      ),
    },
    { id: 'payments', label: t('Payments'), minPreset: 'simple', className: 'flxpt-num flxpt-tabular', render: (row) => num(row.count) },
    {
      id: 'amount',
      label: t('Amount'),
      minPreset: 'simple',
      className: 'flxpt-num',
      render: (row) => (
        <span className="flxpt-cell">
          <span className="flxpt-amount">{row.amount.formatted}</span>
          {(row.amounts.length > 1 || row.otherCurrency) && <small>{row.amounts.map((a) => a.formatted).join(' · ')}</small>}
        </span>
      ),
    },
    ...(r.showSpendColumns
      ? ([
          {
            id: 'spend',
            label: t('Spend'),
            className: 'flxpt-num flxpt-tabular',
            render: (row) =>
              row.hasSpend && row.spend ? (
                <span className="flxpt-cell">
                  {row.spend.formatted}
                  {row.cpa && <small>{t('%s per payment', row.cpa.formatted)}</small>}
                </span>
              ) : (
                <Dash />
              ),
          },
          { id: 'roas', label: 'ROAS', className: 'flxpt-num', render: (row) => (row.hasSpend ? <Roas v={row.roas} level={row.roasLevel} /> : <Dash />) },
        ] satisfies DataTableColumn<Row>[])
      : []),
    { id: 'new', label: t('New'), className: 'flxpt-num flxpt-tabular', render: (row) => num(row.newCount) },
    {
      id: 'share',
      label: t('Share'),
      render: (row) => (
        <span className="flxads-share">
          <Progress value={row.share} aria-label={t('Share') + ' · ' + row.label} />
          <small>{pct(row.share)}</small>
        </span>
      ),
    },
  ];
  const payments: DataTableColumn<Payment>[] = [
    { id: 'date', label: t('Date'), className: 'flxpt-nowrap', render: (o) => o.paidAt?.label ?? '' },
    {
      id: 'order',
      label: t('Order'),
      minPreset: 'simple',
      render: (o) => (
        <span>
          {o.editUrl ? <a href={o.editUrl}>#{o.orderNumber}</a> : '#' + o.orderNumber}{' '}
          <small>
            {o.isDonation ? t('Donation') : t('Order')}
            {o.newPerson ? ' · ' + t('new') : ''}
          </small>
        </span>
      ),
    },
    { id: 'ad', label: t('Ad'), className: 'flxpt-block', render: (o) => <Channel ch={o.channel}>{o.summary}</Channel> },
    { id: 'amount', label: t('Amount'), minPreset: 'simple', className: 'flxpt-num', render: (o) => <span className="flxpt-amount">{o.total.formatted}</span> },
  ];

  return (
    <>
      <FilterBar f={f} dims={r.dimensions} ranges={['7', '30', '90', '365', 'custom']} from={r.from} to={r.to} />
      {r.channel && (
        <div>
          <Button type="button" variant="outline" size="sm" title={t('Clear filter')} aria-label={r.channelLabel + ' · ' + t('Clear filter')} onClick={() => f.jump({ channel: '' })}>
            {r.channelLabel}
            <X aria-hidden="true" />
          </Button>
        </div>
      )}
      <StatGroup>
        <Stat icon={<Megaphone aria-hidden="true" />} label={t('Brought by ads')} value={tot.adsAmount.formatted} note={tot.adsPercent !== null && t('%s%% of all income', num(tot.adsPercent, 1))} />
        <Stat icon={<Receipt aria-hidden="true" />} label={t('Payments from ads')} value={num(tot.adsCount)} note={t('of %s in total', num(tot.count))} />
        <Stat icon={<Wallet aria-hidden="true" />} label={t('Total income')} value={tot.amount.formatted} note={r.fromLabel + ' – ' + r.toLabel} />
        <Stat icon={<UserPlus aria-hidden="true" />} label={t('New donors and customers')} value={num(tot.newCount)} note={t('first paid order')} />
      </StatGroup>
      {tot.hasSpend && tot.spend && (
        <StatGroup>
          <Stat label={t('Ad spend')} value={tot.spend.formatted} note={tot.clicks > 0 && t('%s link clicks', num(tot.clicks))} />
          <Stat label={t('Return on ad spend (ROAS)')} value={roas(tot.roas)} note={t('%s income from these ads', tot.spendIncome.formatted)} />
          <Stat label={t('Cost per payment')} value={tot.cpa?.formatted ?? '—'} note={t('%s payments', num(tot.spendCount))} />
          <Stat label={t('Cost per new donor')} value={tot.cpn?.formatted ?? '—'} note={t('%s new', num(tot.spendNew))} />
        </StatGroup>
      )}
      {tot.mixed && <p className="flxpt-muted">{t('Some payments are in another currency and no exchange rate was found; their amount is shown per currency in the row but not added to the totals. Install Flux CRM for currency conversion.')}</p>}
      <DataTable<Row>
        id="flxads-report"
        label={r.byLabel}
        rows={r.rows}
        rowId={(row) => row.key + '|' + row.channel}
        columns={columns}
        features={['resizing', 'reordering']}
        busy={q.isFetching}
        status={r.rows.length === 0 ? <EmptyBox icon={Megaphone} title={t('No paid donation or order in this period yet. Use the Ad link tab to tag your ads.')} /> : undefined}
      />
      <DataTable<Payment>
        id="flxads-payments"
        label={t('Latest payments from ads')}
        header={<h2 className="flxpt-head">{t('Latest payments from ads')}</h2>}
        rows={r.recent}
        rowId={(o) => String(o.orderId)}
        columns={payments}
        features={['resizing', 'reordering']}
        busy={q.isFetching}
        status={r.recent.length === 0 ? <EmptyBox icon={Receipt} title={t('None yet.')} /> : undefined}
      />
      <p className="flxpt-muted">
        {tn('%s group', '%s groups', r.rows.length, num(r.rows.length))} ·{' '}
        <Button type="button" variant="link" size={null} onClick={() => go('links')}>
          {t('Ad link')}
        </Button>
      </p>
    </>
  );
}
