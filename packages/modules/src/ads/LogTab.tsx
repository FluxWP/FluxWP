import { RefreshCw, Send } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsSendLog, FlxAdsSendRetry } from '@fluxwp/graphql/operations';
import type { FlxAdsSendLogFragment } from '@fluxwp/graphql/types';
import { DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Stat, StatGroup } from '@fluxwp/ui/reui';
import { EmptyBox, StatusBadge } from '../parts';
import { Failed, toneOf, useAct, useEnv } from './common';

type Row = FlxAdsSendLogFragment['rows'][number];

/** Flux Ads › Send log: every Purchase event sent to an ad platform, with the reason when it was not. */
export function LogTab() {
  const { t, num, ctx } = useEnv();
  const q = useFlxQuery(FlxAdsSendLog, {});
  const retry = useAct(FlxAdsSendRetry, (r) => r.flxAdsSendRetry, t('Sent again. The row shows the result.'), [FlxAdsSendLog]);
  if (q.isLoading) return <Loading />;
  const l = q.data?.flxAdsSendLog;
  if (!l) return <Failed q={q} t={t} />;
  const why: Record<string, string> = {
    no_consent: t('visitor did not accept cookies'),
    browser_sent: t('already sent from the browser'),
    platform_off: t('platform turned off'),
    order_missing: t('order deleted'),
  };
  const columns: DataTableColumn<Row>[] = [
    { id: 'date', label: t('Date'), className: 'flxpt-nowrap', render: (r) => r.at?.label ?? '' },
    { id: 'platform', label: t('Platform'), minPreset: 'simple', render: (r) => r.platformLabel },
    { id: 'order', label: t('Order'), render: (r) => (r.editUrl ? <a href={r.editUrl}>#{r.orderNumber}</a> : '#' + r.orderNumber) },
    { id: 'value', label: t('Value'), className: 'flxpt-num', render: (r) => <span className="flxpt-amount">{r.value.formatted}</span> },
    {
      id: 'status',
      label: t('Status'),
      minPreset: 'simple',
      className: 'flxpt-block',
      render: (r) => (
        <span className="flxpt-cell">
          <StatusBadge tone={toneOf(r.status)}>{r.statusLabel}</StatusBadge>
          {(r.reason !== '' || r.attempts > 1) && <small>{[r.reason && (why[r.reason] ?? r.reason), r.attempts > 1 && t('%d attempts', r.attempts)].filter(Boolean).join(' · ')}</small>}
        </span>
      ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (r) =>
        ctx.canManage &&
        r.canRetry && (
          <Button type="button" variant="outline" size="sm" disabled={retry.isPending} onClick={() => retry.mutate({ input: { id: r.id } })}>
            <RefreshCw aria-hidden="true" />
            {t('Send again')}
          </Button>
        ),
    },
  ];
  return (
    <>
      <StatGroup>
        <Stat label={t('Sent')} value={num(l.sent)} />
        <Stat label={t('Waiting')} value={num(l.pending)} />
        <Stat label={t('Failed')} value={num(l.failed)} tone={l.failed > 0 ? 'danger' : 'default'} />
        <Stat label={t('Not sent')} value={num(l.skipped)} note={t('no consent, or sent from the browser')} />
      </StatGroup>
      <DataTable<Row>
        id="flxads-log"
        label={t('Send log')}
        rows={l.rows}
        rowId={(r) => String(r.id)}
        columns={columns}
        features={['resizing', 'reordering']}
        busy={q.isFetching}
        status={l.rows.length === 0 ? <EmptyBox icon={Send} title={t('Nothing sent yet. When a donation is paid, a Purchase event is sent to every platform that has its server key.')} /> : undefined}
      />
    </>
  );
}
