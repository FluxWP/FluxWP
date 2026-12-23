// Recurring donations: the KPIs (monthly value, active, past due, canceled), status + search, the table
// (also on the donor card) and cancel at the payment provider with a confirmation. PHP preloads the first
// page of the filter in the address (FLXB_Admin::preload_subscriptions()).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateDashboard, FlxDonateDonor, FlxDonateSubscriptions, FlxSubscriptionCancel } from '@fluxwp/graphql/operations';
import type { FlxDonateSubscriptionsQuery, FlxSubscriptionListFilter } from '@fluxwp/graphql/types';
import { DataTable, ListFilters, Loading, Screen, listPerPage, type DataTableColumn, type DataTableProps } from '@fluxwp/ui';
import { Button, Label, SelectField, SelectOption, Stat, StatGroup } from '@fluxwp/ui/reui';
import { Repeat } from 'lucide-react';
import { useHost } from '../host';
import { ConfirmDialog, EmptyBox } from '../parts';
import { cursorAt, Failed, Go, Pill, useDonate } from './shared';

export type Sub = FlxDonateSubscriptionsQuery['flxSubscriptionList']['nodes'][number];
const STATUSES = ['active', 'past_due', 'canceled'] as const;

/** Address arguments (s, status) → the filter; only set keys, as PHP preloads it. */
export function subFilter(q: URLSearchParams): FlxSubscriptionListFilter {
  const f: FlxSubscriptionListFilter = {};
  const s = (q.get('s') ?? '').trim();
  if (s) f.search = s;
  const st = q.get('status') ?? '';
  if ((STATUSES as readonly string[]).includes(st)) f.status = st.toUpperCase() as FlxSubscriptionListFilter['status'];
  return f;
}

export function Subscriptions({ query, notice }: { query: string; notice: ReactNode }) {
  const host = useHost();
  const { t, tn } = useDonate();
  const start = new URLSearchParams(query);
  const [applied, setApplied] = useState({ s: start.get('s') ?? '', status: start.get('status') ?? '' });
  const [search, setSearch] = useState(applied.s);
  const [per, setPer] = useState(() => listPerPage('flxb-subscriptions', 20));
  const [offset, setOffset] = useState(() => {
    const p = Number(start.get('paged') ?? '1');
    return Number.isInteger(p) && p > 1 ? (p - 1) * per : 0;
  });
  const filter = useMemo(() => subFilter(new URLSearchParams(Object.entries(applied).filter(([, v]) => v !== ''))), [applied]);
  const q = useFlxQuery(FlxDonateSubscriptions, { first: per, after: cursorAt(offset), filter: Object.keys(filter).length ? filter : undefined }, { placeholderData: keepPreviousData });
  const list = q.data?.flxSubscriptionList;
  const tot = q.data?.flxSubscriptionTotals;

  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-subscriptions') return;
    const next = new URLSearchParams({ page: 'flxb-subscriptions' });
    if (applied.s.trim()) next.set('s', applied.s.trim());
    if (applied.status) next.set('status', applied.status);
    if (offset) next.set('paged', String(Math.floor(offset / per) + 1));
    const s = '?' + next.toString();
    if (u.search !== s) history.replaceState(history.state, '', u.pathname + s);
  }, [applied, offset, per, host.mode]);

  const seg: { key: string; label: string }[] = [
    { key: '', label: t('All') },
    { key: 'active', label: t('Active') },
    { key: 'past_due', label: t('Past due') },
    { key: 'canceled', label: t('Canceled') },
  ];
  const total = list?.totalCount ?? 0;
  const pick = (status: string) => {
    setOffset(0);
    setApplied({ s: search.trim(), status });
  };

  return (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Recurring donations')} subtitle={t('Monthly, weekly or yearly gifts charged automatically by the payment provider.')} notice={notice}>
      {tot ? (
        <StatGroup>
          <Stat label={t('Recurring (monthly)')} value={tot.mrrLabel} note={t('monthly value of active ones')} />
          <Stat label={t('Active')} value={tot.active.toLocaleString()} />
          <Stat label={t('Past due')} value={tot.pastDue.toLocaleString()} tone={tot.pastDue ? 'warning' : 'default'} />
          <Stat label={t('Canceled')} value={tot.canceled.toLocaleString()} />
        </StatGroup>
      ) : null}
      <SubsTable
        rows={list?.nodes ?? []}
        showDonor
        busy={q.isFetching}
        status={
          !q.data ? (
            q.isError ? (
              <Failed retry={() => void q.refetch()} />
            ) : (
              <Loading />
            )
          ) : !list?.nodes.length ? (
            <EmptyBox icon={Repeat} title={t('No recurring donations yet')} body={t('A recurring donation is created when a payment form is set to charge every day, week, month or year.')} />
          ) : undefined
        }
        header={list?.nodes.length ? <span>{tn('%s recurring donation', '%s recurring donations', total, total.toLocaleString())}</span> : undefined}
        toolbar={({ search: showSearch, filters }) => (
          <ListFilters
            id="flxb-subscriptions"
            active={applied.status ? 1 : 0}
            onClear={applied.status ? () => pick('') : undefined}
            search={
              showSearch && {
                label: t('Search'),
                placeholder: t('Name, e-mail, phone, reference…'),
                value: search,
                onChange: setSearch,
                onSubmit: () => pick(applied.status),
                onClear: applied.s ? () => (setSearch(''), setOffset(0), setApplied({ ...applied, s: '' })) : undefined,
              }
            }
          >
            {filters && (
              <Label>
                {t('Status')}
                <SelectField value={applied.status} onValueChange={pick} aria-label={t('Status')}>
                  {seg.map((o) => (
                    <SelectOption key={o.key} value={o.key}>
                      {o.label}
                    </SelectOption>
                  ))}
                </SelectField>
              </Label>
            )}
          </ListFilters>
        )}
        searchActive={!!applied.s}
        filtersActive={!!applied.status}
        pagination={{ total, per, page: Math.floor(offset / per) + 1, onPage: (n) => setOffset((n - 1) * per), onPer: (v) => (setPer(v), setOffset(0)) }}
      />
    </Screen>
  );
}

/** The recurring donation table; the donor column is left out on the donor card. */
type TableProps = Partial<Pick<DataTableProps<Sub>, 'busy' | 'status' | 'header' | 'toolbar' | 'searchActive' | 'filtersActive' | 'pagination'>>;
export function SubsTable({ rows, showDonor, ...table }: { rows: Sub[]; showDonor: boolean } & TableProps) {
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [ask, setAsk] = useState<Sub | null>(null);
  const cancel = useFlxMutation(FlxSubscriptionCancel, {
    onSuccess: (r) => {
      const res = r.flxSubscriptionCancel;
      const err = res?.errors?.[0]?.message;
      if (err) told({ kind: 'error', text: err });
      else if (res?.message) told({ kind: 'ok', text: res.message });
      for (const op of [FlxDonateSubscriptions, FlxDonateDonor, FlxDonateDashboard]) void qc.invalidateQueries({ queryKey: flxQueryKey(scope, op) });
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
    onSettled: () => setAsk(null),
  });
  const columns: DataTableColumn<Sub>[] = [
    {
      id: 'donor',
      label: t('Donor'),
      render: (s) => (
        <div className="flxpt-cell">
          {s.donorUrl ? <Go href={s.donorUrl}>{s.donorName}</Go> : <span className="flxpt-muted">{t('Anonymous')}</span>}
          {s.reference ? <code>{s.reference}</code> : null}
        </div>
      ),
    },
    { id: 'amount', label: t('Amount'), className: 'flxpt-num', render: (s) => <span className="flxpt-amount">{s.amountLabel}</span> },
    { id: 'interval', label: t('Interval'), render: (s) => s.intervalLabel },
    {
      id: 'status',
      label: t('Status'),
      render: (s) => (
        <div className="flxpt-cell">
          <Pill tone={s.tone}>{s.statusLabel}</Pill>
          {s.note ? <small>{s.note}</small> : null}
        </div>
      ),
    },
    { id: 'started', label: t('Started'), className: 'flxpt-nowrap', render: (s) => s.startedLabel || '—' },
    { id: 'next', label: t('Next charge'), className: 'flxpt-nowrap', render: (s) => s.nextLabel || '—' },
    { id: 'gifts', label: t('Gifts'), className: 'flxpt-num', render: (s) => <Go href={s.giftsUrl}>{s.gifts.toLocaleString()}</Go> },
  ];
  if (!showDonor) columns.shift();
  if (rows.some((r) => r.canCancel)) {
    columns.push({
      id: 'actions',
      label: t('Actions'),
      locked: true,
      render: (s) =>
        s.canCancel ? (
          <Button variant="outline" size="sm" type="button" onClick={() => setAsk(s)}>
            {t('Cancel')}
          </Button>
        ) : null,
    });
  }
  return (
    <>
      <DataTable id={showDonor ? 'flxb-subscriptions' : 'flxb-donor-subscriptions'} label={t('Recurring donations')} rows={rows} rowId={(s) => String(s.databaseId)} columns={columns} {...table} />
      {ask ? (
        <ConfirmDialog
          title={t('Cancel recurring donation')}
          text={t('Cancel this recurring donation at the payment provider? No further charges will be made.')}
          cancel={t('Close')}
          action={t('Cancel recurring donation')}
          busy={cancel.isPending}
          onConfirm={() => cancel.mutate({ id: ask.databaseId })}
          onClose={() => setAsk(null)}
        />
      ) : null}
    </>
  );
}
