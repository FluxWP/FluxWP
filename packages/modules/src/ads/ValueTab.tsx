import type { CSSProperties } from 'react';
import { Coins, Scale, UserPlus, Users } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsValue } from '@fluxwp/graphql/operations';
import type { FlxAdsValuePageFragment } from '@fluxwp/graphql/types';
import { DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { EmptyBox, Section } from '../parts';
import { Channel, Dash, Failed, FilterBar, Roas, toVars, useEnv, useFilter } from './common';

type Row = FlxAdsValuePageFragment['rows'][number];

/** Flux Ads › Donor value: everything the people an ad brought in gave, against what it cost to win them. */
export function ValueTab() {
  const { t, num, roas } = useEnv();
  const f = useFilter({ range: '90', by: 'campaign' });
  const q = useFlxQuery(FlxAdsValue, { filter: toVars(f.applied) }, { placeholderData: (old) => old });
  if (q.isLoading) return <Loading />;
  const r = q.data?.flxAdsValue;
  if (!r) return <Failed q={q} t={t} />;
  const tot = r.totals;
  const label = r.by === 'channel' ? t('Channel') : t('Campaign');
  const number = 'flxpt-num flxpt-tabular';

  const columns: DataTableColumn<Row>[] = [
    {
      id: 'name',
      label,
      className: 'flxpt-block',
      render: (row) => (
        <Channel ch={row.channel}>
          {row.label}
          {r.by === 'campaign' && row.channel !== '' && <small>{row.channelLabel}</small>}
        </Channel>
      ),
    },
    { id: 'new', label: t('New'), minPreset: 'simple', className: number, render: (row) => num(row.newCount) },
    { id: 'first', label: t('First payment'), className: number, render: (row) => row.first.formatted },
    { id: 'days90', label: t('90 days'), className: number, render: (row) => row.ltv90.formatted },
    { id: 'total', label: t('So far'), minPreset: 'simple', className: 'flxpt-num', render: (row) => <span className="flxpt-amount">{row.ltv.formatted}</span> },
    { id: 'person', label: t('Per person'), className: number, render: (row) => row.avg?.formatted ?? <Dash /> },
    { id: 'again', label: t('Gave again'), className: number, render: (row) => (row.rate === null ? <Dash /> : num(row.rate, 1) + '%') },
    {
      id: 'cac',
      label: 'CAC',
      className: number,
      render: (row) =>
        row.cac ? (
          row.cac.formatted
        ) : row.spend ? (
          <span className="flxpt-cell">
            {row.spend.formatted}
            <small>{t('nobody new')}</small>
          </span>
        ) : (
          <Dash />
        ),
    },
    { id: 'ratio', label: t('Value / cost'), className: 'flxpt-num', render: (row) => (row.ratio === null ? <Dash /> : <Roas v={row.ratio} level={row.roasLevel} />) },
    { id: 'payback', label: t('Paid back in'), className: number, render: (row) => (row.payback !== null ? t('%d days', row.payback) : row.spend && row.spend.amount > 0 ? <Dash>{t('not yet')}</Dash> : <Dash />) },
  ];

  return (
    <>
      <FilterBar
        f={f}
        ranges={['30', '90', '365', 'custom']}
        periodLabel={t('First payment in')}
        from={r.from}
        to={r.to}
        dims={[
          { key: 'campaign', label: t('Campaign') },
          { key: 'channel', label: t('Channel') },
        ]}
      />
      <StatGroup>
        <Stat icon={<UserPlus aria-hidden="true" />} label={t('New donors and customers')} value={num(tot.newCount)} note={t('%s of them from ads', num(tot.adsNew))} />
        <Stat icon={<Users aria-hidden="true" />} label={t('Value per person from ads')} value={tot.adsAvg?.formatted ?? '—'} note={t('all payments so far')} />
        <Stat icon={<Coins aria-hidden="true" />} label={t('Cost to win one (CAC)')} value={tot.cac?.formatted ?? '—'} note={tot.spend ? t('%s spend', tot.spend.formatted) : t('no spend recorded')} />
        <Stat icon={<Scale aria-hidden="true" />} label={t('Value / cost')} value={roas(tot.ratio)} note={tot.rate !== null && t('%s%% gave again', num(tot.rate, 1))} />
      </StatGroup>
      <DataTable<Row>
        id="flxads-value"
        label={t('Donor value')}
        rows={r.rows}
        rowId={(row) => row.key + '|' + row.channel}
        columns={columns}
        features={['resizing', 'reordering']}
        busy={q.isFetching}
        status={r.rows.length === 0 ? <EmptyBox icon={Users} title={t('Nobody made a first payment in this period yet.')} /> : undefined}
      />
      <p className="flxpt-muted">{t('A person belongs to the campaign of their first payment. Their later payments count for that campaign even when they came back without an ad. CAC is the campaign spend in this period divided by the new people it brought.')}</p>
      <Section title={t('Value by month of first payment')} description={t('Each row is the people who paid for the first time that month. The cells show what one person gave in total by the end of each month since then.')}>
        {r.cohort.length === 0 ? <EmptyBox title={t('None yet.')} /> : <Cohort months={r.cohortMonths} rows={r.cohort} />}
      </Section>
    </>
  );
}

/** Months against months since the first payment: the more one person gave, the stronger the cell. */
function Cohort({ months, rows }: { months: number; rows: FlxAdsValuePageFragment['cohort'] }) {
  const { t, num } = useEnv();
  const max = Math.max(0, ...rows.flatMap((c) => c.cells.map((x) => x?.amount ?? 0)));
  return (
    <Table className="flxads-cohort" aria-label={t('Value by month of first payment')}>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">{t('Month')}</TableHead>
          <TableHead scope="col" className="flxpt-num">
            {t('People')}
          </TableHead>
          {Array.from({ length: months }, (_, i) => (
            <TableHead key={i} scope="col" className="flxpt-num">
              {t('M%d', i)}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((c) => (
          <TableRow key={c.month}>
            <TableHead scope="row">{c.label}</TableHead>
            <TableCell className="flxpt-num flxpt-tabular">{num(c.newCount)}</TableCell>
            {c.cells.map((x, i) => (
              <TableCell key={i} className={'flxpt-num flxpt-tabular' + (x ? ' is-value' : '')} style={x && max > 0 ? ({ '--share': Math.round(4 + (32 * x.amount) / max) + '%' } as CSSProperties) : undefined}>
                {x?.formatted}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
