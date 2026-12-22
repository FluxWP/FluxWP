import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Ban, Calendar, CircleX, Coins, RefreshCw, RotateCcw, TriangleAlert } from 'lucide-react';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCommerceSubscriptionCancel, FlxCommerceSubscriptionEnd, FlxCommerceSubscriptionRenew, FlxCommerceSubscriptionResume, FlxCommerceSubscriptions } from '@fluxwp/graphql/operations';
import type { FlxCommerceSubscriptionsQuery } from '@fluxwp/graphql/types';
import { DataTable, ListFilters, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, DropdownMenuItem, DropdownMenuSeparator, Segmented, StatGroup } from '@fluxwp/ui/reui';
import { ConfirmDialog, CursorPages, EmptyBox, PersonCell, RowMenu, StatusBadge, useTyped, type Tone } from '../parts';
import { adminLink, errText, Failed, Kpi, money, moneyShort, payloadErr, type TabProps } from './common';
import { Counted } from './CustomersTab';

type Row = NonNullable<FlxCommerceSubscriptionsQuery['flxCommerceSubscriptions']>['nodes'][number];
const STATUSES = ['', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'PENDING', 'EXPIRED'] as const;
type Status = (typeof STATUSES)[number];
const TONES: Partial<Record<string, Tone>> = { ACTIVE: 'ok', PAST_DUE: 'bad', CANCELLED: 'warn', PENDING: 'warn' };

/** Store › Subscriptions: who pays every month or year, and the actions on each subscription. */
export function SubscriptionsTab({ t, lang, num, manage, adminUrl, q, tell, openByEmail }: TabProps & { openByEmail: (email: string) => void }) {
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [status, setStatus] = useState<Status>(STATUSES.find((x) => x === q.get('status')?.toUpperCase()) ?? '');
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [typed, setTyped, search, find] = useTyped(q.get('s') ?? '', () => setCursors([null]));
  const [ending, setEnding] = useState<Row | null>(null);
  const list = useFlxQuery(FlxCommerceSubscriptions, { first: 25, after: cursors[cursors.length - 1] ?? null, search: search || null, status: status || null }, { placeholderData: (old) => old });

  const done = (errors: Parameters<typeof payloadErr>[0], text: string) => {
    const msg = payloadErr(errors);
    if (msg) return tell('bad', msg);
    tell('ok', text);
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCommerceSubscriptions) });
  };
  const onError = (e: unknown) => tell('bad', errText(e, t));
  const renew = useFlxMutation(FlxCommerceSubscriptionRenew, { onSuccess: (r) => done(r.flxCommerceSubscriptionRenew?.errors, t('Renewal order created and the customer was notified.')), onError });
  const cancel = useFlxMutation(FlxCommerceSubscriptionCancel, {
    onSuccess: (r) => done(r.flxCommerceSubscriptionCancel?.errors, t('Renewal turned off; the subscription stays valid until the end of the period.')),
    onError,
  });
  const resume = useFlxMutation(FlxCommerceSubscriptionResume, { onSuccess: (r) => done(r.flxCommerceSubscriptionResume?.errors, t('Renewal is back on.')), onError });
  const end = useFlxMutation(FlxCommerceSubscriptionEnd, {
    onSuccess: (r) => done(r.flxCommerceSubscriptionEnd?.errors, t('Subscription ended.')),
    onError,
    onSettled: () => setEnding(null),
  });
  const busy = renew.isPending || cancel.isPending || end.isPending || resume.isPending;

  const counts = list.data?.flxCommerceSubscriptionCounts;
  const conn = list.data?.flxCommerceSubscriptions;
  const rows = conn?.nodes ?? [];
  const next = conn?.pageInfo?.hasNextPage ? conn.pageInfo.endCursor : null;
  const labels: Record<Status, [string, number | undefined]> = {
    '': [t('All'), counts?.all],
    ACTIVE: [t('Active'), counts?.active],
    PAST_DUE: [t('Payment overdue'), counts?.pastDue],
    CANCELLED: [t('Cancelled'), counts?.cancelled],
    PENDING: [t('Awaiting first payment'), counts?.pending],
    EXPIRED: [t('Ended'), counts?.expired],
  };
  const stateOf = (r: Row) => STATUSES.find((x) => x && x === r.status.toUpperCase()) ?? 'EXPIRED';

  const columns: DataTableColumn<Row>[] = [
    {
      id: 'customer',
      label: t('Customer'),
      className: 'flxpt-block',
      render: (r) => (
        <PersonCell name={r.name.trim() || r.email}>
          <Button type="button" variant="link" size={null} className="flxpt-link" onClick={() => openByEmail(r.email)}>
            {r.name.trim() || r.email}
          </Button>
          <small>
            #{r.id} · <a href={`mailto:${r.email}`}>{r.email}</a>
          </small>
        </PersonCell>
      ),
    },
    {
      id: 'product',
      label: t('Product'),
      className: 'flxpt-block',
      render: (r) => (
        <div className="flxpt-cell">
          {r.productId && adminUrl ? <a href={adminLink(adminUrl, `post.php?post=${r.productId}&action=edit`)}>{r.productName}</a> : r.productName}
          <small>{r.period === 'year' ? t('Yearly') : t('Monthly')}</small>
        </div>
      ),
    },
    { id: 'amount', label: t('Amount'), minPreset: 'simple', className: 'flxpt-num', render: (r) => <strong className="flxpt-amount">{money(r.amount)}</strong> },
    { id: 'status', label: t('Status'), minPreset: 'simple', render: (r) => <StatusBadge tone={TONES[stateOf(r)]}>{labels[stateOf(r)][0]}</StatusBadge> },
    {
      id: 'when',
      label: t('Renewal / end'),
      render: (r) => (
        <div className="flxpt-cell">
          {r.whenLabel || '—'}
          {r.cardLabel && (stateOf(r) === 'ACTIVE' || stateOf(r) === 'PAST_DUE') && <small>{t('Auto: %s', r.cardLabel)}</small>}
        </div>
      ),
    },
    {
      id: 'orders',
      label: t('Orders'),
      render: (r) =>
        r.orderLinks.length || r.renewals > 0 ? (
          <div className="flxpt-cell">
            {r.orderLinks.map((o) => (
              <span key={o.url}>
                <a href={o.url}>#{o.number}</a> <small>{o.role === 'first' ? t('first') : t('awaiting')}</small>
              </span>
            ))}
            {r.renewals > 0 && <small>{r.renewals === 1 ? t('%d renewal', r.renewals) : t('%d renewals', r.renewals)}</small>}
          </div>
        ) : (
          '—'
        ),
    },
  ];
  if (manage)
    columns.push({
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (r) => {
        const state = stateOf(r);
        const running = state === 'ACTIVE' || state === 'PAST_DUE';
        const input = { input: { id: r.id } };
        return (
          state !== 'EXPIRED' && (
            <RowMenu label={t('Actions')} name={r.name.trim() || r.email} disabled={busy}>
              {running && !r.renewalOrderId && (
                <DropdownMenuItem onSelect={() => renew.mutate(input)}>
                  <RefreshCw aria-hidden="true" />
                  {t('Create renewal order')}
                </DropdownMenuItem>
              )}
              {running && (
                <DropdownMenuItem onSelect={() => cancel.mutate(input)}>
                  <Ban aria-hidden="true" />
                  {t('Cancel at period end')}
                </DropdownMenuItem>
              )}
              {state === 'CANCELLED' && (
                <DropdownMenuItem onSelect={() => resume.mutate(input)}>
                  <RotateCcw aria-hidden="true" />
                  {t('Turn renewal back on')}
                </DropdownMenuItem>
              )}
              {state !== 'PENDING' && <DropdownMenuSeparator />}
              <DropdownMenuItem variant="destructive" onSelect={() => setEnding(r)}>
                <CircleX aria-hidden="true" />
                {t('End now')}
              </DropdownMenuItem>
            </RowMenu>
          )
        );
      },
    });

  return (
    <>
      <StatGroup>
        <Kpi lang={lang} icon={<RefreshCw aria-hidden="true" />} label={t('Active')} value={num(counts?.active ?? 0)} />
        <Kpi lang={lang} icon={<Coins aria-hidden="true" />} label={t('Monthly recurring revenue')} value={moneyShort(counts?.mrr?.amount ?? 0, list.data?.flxCommerceMoneyFormat, t)} hint={t('Yearly plans count as 1/12')} />
        <Kpi lang={lang} icon={<Calendar aria-hidden="true" />} label={t('Renewing in 30 days')} value={num(counts?.due ?? 0)} />
        <Kpi lang={lang} icon={<TriangleAlert aria-hidden="true" />} label={t('Payment overdue')} value={num(counts?.pastDue ?? 0)} />
      </StatGroup>
      <DataTable<Row>
        id="flxcm-subscriptions"
        label={t('Subscriptions')}
        rows={rows}
        rowId={(r) => r.id}
        columns={columns}
        features={['search', 'filters', 'resizing', 'reordering']}
        busy={list.isFetching}
        searchActive={search !== ''}
        filtersActive={status !== ''}
        toolbar={(visible) => (
          <ListFilters
            id="flxcm-subscriptions"
            search={
              visible.search && {
                label: t('Search subscriptions'),
                placeholder: t('Name, e-mail, product, no.'),
                value: typed,
                onChange: setTyped,
                onSubmit: () => find(),
                ...(typed ? { onClear: () => find('') } : {}),
              }
            }
            chips={
              visible.filters && (
                <Segmented
                  aria-label={t('Status')}
                  value={status}
                  onValueChange={(v) => {
                    setStatus(v);
                    setCursors([null]);
                  }}
                  options={STATUSES.map((value) => ({ value, label: <Counted label={labels[value][0]} n={labels[value][1]} num={num} /> }))}
                />
              )
            }
          />
        )}
        status={list.isLoading ? <Loading /> : list.error ? <Failed t={t} error={list.error} /> : rows.length === 0 ? <EmptyBox icon={RefreshCw} title={t('No subscriptions.')} /> : undefined}
      />
      <CursorPages
        prev={t('Previous')}
        next={t('Next')}
        note={t('Page %s', num(cursors.length)) + (conn?.totalCount != null ? ` · ${num(conn.totalCount)}` : '')}
        onPrev={cursors.length > 1 ? () => setCursors((prev) => prev.slice(0, -1)) : undefined}
        onNext={next ? () => setCursors((prev) => [...prev, next]) : undefined}
      />
      {ending && (
        <ConfirmDialog
          title={t('End now')}
          text={t('End this subscription now? Access closes immediately.')}
          cancel={t('Cancel')}
          action={t('End now')}
          busy={end.isPending}
          onConfirm={() => end.mutate({ input: { id: ending.id } })}
          onClose={() => setEnding(null)}
        >
          <strong>
            {ending.name.trim() || ending.email} · {ending.productName}
          </strong>
        </ConfirmDialog>
      )}
    </>
  );
}
