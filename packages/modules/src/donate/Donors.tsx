// Donor list: search, kind (recurring / may be contacted) and sort, kept in the address bar; the whole row
// opens the donor card. Staff with flxb_donors_own see "My donors" with only their referrals' figures.
// PHP preloads the first page of the filter in the address (FLXB_Admin::preload_donors()).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxDonateDonors } from '@fluxwp/graphql/operations';
import type { FlxDonateDonorsQuery, FlxDonorListFilter } from '@fluxwp/graphql/types';
import { DataTable, ListFilters, Loading, Screen, listPerPage, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, Label, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Repeat, Users } from 'lucide-react';
import { useHost } from '../host';
import { EmptyBox } from '../parts';
import { cursorAt, Failed, Go, useDonate } from './shared';

type Row = FlxDonateDonorsQuery['flxDonorList']['nodes'][number];
type Draft = { s: string; kind: string; orderby: string };

/** Address sort key → FlxDonorOrder (FLXB_Admin::DONOR_ORDERS). */
const ORDERS: Record<string, NonNullable<FlxDonorListFilter['orderBy']>> = {
  last_donation_at: 'LAST_GIFT',
  total_amount: 'TOTAL',
  donation_count: 'GIFTS',
  first_donation_at: 'FIRST_GIFT',
  name: 'NAME',
};

/** The address arguments (s, kind, orderby) → the filter; only set keys, as PHP preloads it. */
export function donorFilter(d: Draft): FlxDonorListFilter {
  const f: FlxDonorListFilter = {};
  const s = d.s.trim();
  if (s) f.search = s;
  if (d.kind === 'recurring' || d.kind === 'consent') f.kind = d.kind.toUpperCase() as FlxDonorListFilter['kind'];
  if (d.orderby && d.orderby !== 'last_donation_at' && ORDERS[d.orderby]) f.orderBy = ORDERS[d.orderby];
  return f;
}

export function Donors({ query, notice }: { query: string; notice: ReactNode }) {
  const host = useHost();
  const { t, tn, open } = useDonate();
  const start = new URLSearchParams(query);
  const [applied, setApplied] = useState<Draft>({ s: start.get('s') ?? '', kind: start.get('kind') ?? '', orderby: start.get('orderby') ?? '' });
  const [draft, setDraft] = useState<Draft>(applied);
  const [per, setPer] = useState(() => listPerPage('flxb-donors', 20));
  const [offset, setOffset] = useState(() => {
    const p = Number(start.get('paged') ?? '1');
    return Number.isInteger(p) && p > 1 ? (p - 1) * per : 0;
  });
  const filter = useMemo(() => donorFilter(applied), [applied]);
  const q = useFlxQuery(FlxDonateDonors, { first: per, after: cursorAt(offset), filter: Object.keys(filter).length ? filter : undefined }, { placeholderData: keepPreviousData });
  const list = q.data?.flxDonorList;
  const own = q.data?.flxDonorListInfo.ownOnly ?? false;

  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-donors' || u.searchParams.get('donor')) return;
    const next = new URLSearchParams({ page: 'flxb-donors' });
    if (applied.s.trim()) next.set('s', applied.s.trim());
    if (applied.kind) next.set('kind', applied.kind);
    if (applied.orderby && applied.orderby !== 'last_donation_at') next.set('orderby', applied.orderby);
    if (offset) next.set('paged', String(Math.floor(offset / per) + 1));
    const s = '?' + next.toString();
    if (u.search !== s) history.replaceState(history.state, '', u.pathname + s);
  }, [applied, offset, per, host.mode]);

  const go = (d: Draft) => {
    setOffset(0);
    setDraft(d);
    setApplied({ ...d, s: d.s.trim() });
  };
  const kinds = [
    { value: '', label: t('All') },
    { value: 'recurring', label: t('Recurring') },
    { value: 'consent', label: t('Contact allowed') },
  ];
  const sorts = [
    { value: 'last_donation_at', label: t('Latest gift') },
    { value: 'total_amount', label: t('Total given') },
    { value: 'donation_count', label: t('Number of gifts') },
    { value: 'first_donation_at', label: t('First gift') },
    { value: 'name', label: t('Name') },
  ];
  const rows = list?.nodes ?? [];
  const total = list?.totalCount ?? 0;
  const columns: DataTableColumn<Row>[] = [
    {
      id: 'donor',
      label: t('Donor'),
      className: 'flxdn-who',
      render: (d) => (
        <div className="flxpt-cell">
          <Go href={d.url}>{d.name}</Go>
          {d.email ? <small>{d.email}</small> : null}
        </div>
      ),
    },
    { id: 'phone', label: t('Phone'), className: 'flxpt-nowrap', render: (d) => <bdi dir="ltr">{d.phone || '—'}</bdi> },
    { id: 'total', label: t('Total given'), className: 'flxpt-num', render: (d) => <span className="flxpt-amount">{d.totalLabel}</span> },
    { id: 'gifts', label: t('Gifts'), className: 'flxpt-num', render: (d) => d.gifts.toLocaleString() },
    { id: 'last', label: t('Latest gift'), className: 'flxpt-nowrap', render: (d) => d.lastGift?.day ?? '—' },
    {
      id: 'recurring',
      label: t('Recurring'),
      render: (d) =>
        d.recurring ? (
          <Badge variant="info-light">
            <Repeat aria-hidden="true" />
            {t('Active')}
          </Badge>
        ) : (
          '—'
        ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      render: (d) => (
        <Button variant="outline" size="sm" asChild>
          <Go href={d.url}>{t('Open card')}</Go>
        </Button>
      ),
    },
  ];

  return (
    <Screen
      className="flxdn"
      width="wide"
      icon={host.appIcon}
      title={own ? t('My donors') : t('Donors')}
      subtitle={own ? t('People who gave through you. Totals count only the gifts you referred.') : t('One card per person, matched on phone number or e-mail address.')}
      notice={notice}
    >
      <DataTable
        id="flxb-donors"
        label={own ? t('My donors') : t('Donors')}
        rows={rows}
        rowId={(d) => String(d.databaseId)}
        columns={columns}
        busy={q.isFetching}
        onRowClick={(d, e) => (e.metaKey || e.ctrlKey ? window.open(d.url, '_blank', 'noopener') : open(d.url))}
        header={rows.length ? <span>{tn('%s donor', '%s donors', total, total.toLocaleString())}</span> : undefined}
        status={!q.data ? q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading /> : !rows.length ? <EmptyBox icon={Users} title={t('No donors found')} /> : undefined}
        searchActive={applied.s !== ''}
        filtersActive={applied.kind !== ''}
        toolbar={({ search, filters }) => (
          <ListFilters
            id="flxb-donors"
            active={applied.kind ? 1 : 0}
            onClear={applied.kind ? () => go({ ...draft, kind: '' }) : undefined}
            search={
              search && {
                label: t('Search'),
                placeholder: t('Name, e-mail or phone…'),
                value: draft.s,
                onChange: (s) => setDraft({ ...draft, s }),
                onSubmit: () => go(draft),
                onClear: applied.s ? () => go({ ...draft, s: '' }) : undefined,
              }
            }
          >
            {filters && (
              <>
                <Label>
                  {t('Show')}
                  <SelectField value={draft.kind} onValueChange={(next) => go({ ...draft, kind: next })} aria-label={t('Show')}>
                    {kinds.map((o) => (
                      <SelectOption key={o.value} value={o.value}>
                        {o.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
                <Label>
                  {t('Sort by')}
                  <SelectField value={draft.orderby || 'last_donation_at'} onValueChange={(next) => go({ ...draft, orderby: next })} aria-label={t('Sort by')}>
                    {sorts.map((o) => (
                      <SelectOption key={o.value} value={o.value}>
                        {o.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
              </>
            )}
          </ListFilters>
        )}
        pagination={{ total, per, page: Math.floor(offset / per) + 1, onPage: (n) => setOffset((n - 1) * per), onPer: (v) => (setPer(v), setOffset(0)) }}
      />
    </Screen>
  );
}
