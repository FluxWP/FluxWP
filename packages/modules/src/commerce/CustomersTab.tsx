import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Clock, Coins, Download, RefreshCw, Users } from 'lucide-react';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCommerceCustomerNote, FlxCommerceCustomers, FlxCommerceCustomersRebuild } from '@fluxwp/graphql/operations';
import type { FlxCommerceCustomersQuery } from '@fluxwp/graphql/types';
import { DataTable, ListFilters, Loading, PageActions, type DataTableColumn } from '@fluxwp/ui';
import { Button, Input, Segmented, StatGroup } from '@fluxwp/ui/reui';
import { CursorPages, EmptyBox, Note, PersonCell, StatusBadge, useTyped } from '../parts';
import { digitsOnly, errText, Failed, Kpi, money, moneyShort, ordersOf, payloadErr, type TabProps } from './common';
import { csvDownload } from './csv';

type Row = NonNullable<FlxCommerceCustomersQuery['flxCommerceCustomers']>['nodes'][number];
const SEGMENTS = ['ALL', 'NEW', 'REPEAT', 'VIP', 'LAPSED'] as const;
const SORTS = ['LAST_AT', 'TOTAL', 'ORDERS', 'NAME'] as const;
type Sort = (typeof SORTS)[number];

/** Store › Customers: one row per e-mail, with search, segments, notes and the CSV of the list. */
export function CustomersTab({ t, lang, num, manage, adminUrl, q, tell, go }: TabProps) {
  const { client, scope } = useGraphQL();
  const qc = useQueryClient();
  const asked = (key: string) => q.get(key)?.toUpperCase() ?? '';
  const [segment, setSegment] = useState(SEGMENTS.find((x) => x === asked('segment')) ?? 'ALL');
  const [orderby, setOrderby] = useState<Sort>(SORTS.find((x) => x === asked('orderby')) ?? 'LAST_AT');
  const [order, setOrder] = useState<'ASC' | 'DESC'>(asked('order') === 'ASC' ? 'ASC' : 'DESC');
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const first = () => setCursors([null]);
  const [typed, setTyped, search, find] = useTyped(q.get('email') ?? q.get('s') ?? '', first);
  const [progress, setProgress] = useState('');
  const [exporting, setExporting] = useState(false);

  const vars = { search: search || null, segment, orderby, order };
  const list = useFlxQuery(FlxCommerceCustomers, { first: 25, after: cursors[cursors.length - 1] ?? null, ...vars }, { placeholderData: (old) => old });
  const rebuild = useFlxMutation(FlxCommerceCustomersRebuild);
  const reload = () => void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCommerceCustomers) });

  const runRebuild = async () => {
    try {
      let page = 1;
      let done = false;
      while (!done && page <= 500) {
        const res = (await rebuild.mutateAsync({ input: { page } })).flxCommerceCustomersRebuild;
        const msg = payloadErr(res?.errors);
        if (msg) throw new Error(msg);
        setProgress(t('Scanning %1$s / %2$s', num(res?.scanned ?? 0), num(res?.total ?? 0)));
        done = Boolean(res?.done ?? true);
        page = (res?.page ?? page) + 1;
      }
      tell('ok', t('Done'));
      reload();
    } catch (e) {
      tell('bad', errText(e, t));
    } finally {
      setProgress('');
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: Row[] = [];
      let after: string | null = null;
      for (let i = 0; i < 200; i++) {
        const res: FlxCommerceCustomersQuery = await client.request(FlxCommerceCustomers, { first: 50, after, ...vars });
        const conn = res.flxCommerceCustomers;
        if (!conn) break;
        all.push(...conn.nodes);
        if (!conn.pageInfo.hasNextPage) break;
        after = conn.pageInfo.endCursor ?? null;
      }
      csvDownload(
        `customers-${new Date().toISOString().slice(0, 10)}.csv`,
        [t('Name'), t('E-mail'), t('Phone'), t('City'), t('Orders'), t('Total spent'), t('First order'), t('Last order'), t('Note')],
        all.map((c) => [c.name, c.email, c.phone, c.city, String(c.orders), String(c.total.amount), c.firstAt?.iso?.slice(0, 10) ?? '', c.lastAt?.iso?.slice(0, 10) ?? '', c.note]),
      );
    } catch (e) {
      tell('bad', errText(e, t));
    } finally {
      setExporting(false);
    }
  };

  const counts = list.data?.flxCommerceCustomerCounts;
  const conn = list.data?.flxCommerceCustomers;
  const rows = conn?.nodes ?? [];
  const next = conn?.pageInfo?.hasNextPage ? conn.pageInfo.endCursor : null;
  const labels = {
    ALL: [t('All'), counts?.all],
    NEW: [t('New (30 days)'), counts?.new],
    REPEAT: [t('Repeat buyers'), counts?.repeat],
    VIP: [t('Top 10% spenders'), counts?.vip],
    LAPSED: [t('Lapsed (90 days)'), counts?.lapsed],
  } as const;

  const columns: DataTableColumn<Row, Sort>[] = [
    {
      id: 'customer',
      label: t('Customers'),
      sortKey: 'NAME',
      className: 'flxpt-block',
      render: (r) => (
        <PersonCell name={nameOf(r)}>
          <span className="flxpt-row">
            <Button type="button" variant="link" size={null} className="flxpt-link" onClick={() => go('customer/' + encodeURIComponent(r.id))}>
              {nameOf(r)}
            </Button>
            {!r.guest && <StatusBadge>{t('Member')}</StatusBadge>}
            {r.orders >= 2 && <StatusBadge tone="ok">{t('Repeat')}</StatusBadge>}
          </span>
          {r.email && (
            <small>
              <a href={`mailto:${r.email}`}>{r.email}</a>
            </small>
          )}
          {(r.phone || r.city) && (
            <small>
              {r.phone && (
                <a href={`https://wa.me/${digitsOnly(r.phone)}`} target="_blank" rel="noopener noreferrer">
                  {r.phone}
                </a>
              )}
              {r.phone && r.city ? ' · ' : ''}
              {r.city}
            </small>
          )}
        </PersonCell>
      ),
    },
    {
      id: 'orders',
      label: t('Orders'),
      sortKey: 'ORDERS',
      className: 'flxpt-num flxpt-tabular',
      render: (r) => {
        const url = ordersOf(adminUrl, r.email);
        return url ? <a href={url}>{num(r.orders)}</a> : num(r.orders);
      },
    },
    { id: 'total', label: t('Total'), sortKey: 'TOTAL', minPreset: 'simple', className: 'flxpt-num', render: (r) => <strong className="flxpt-amount">{money(r.total)}</strong> },
    {
      id: 'last',
      label: t('Last order'),
      sortKey: 'LAST_AT',
      minPreset: 'simple',
      className: 'flxpt-nowrap',
      render: (r) => (r.lastDay ? r.lastOrderUrl ? <a href={r.lastOrderUrl}>{r.lastDay}</a> : r.lastDay : '—'),
    },
    { id: 'note', label: t('Note'), className: 'flxpt-block', render: (r) => (manage ? <NoteInput t={t} row={r} tell={tell} onSaved={reload} /> : r.note || '—') },
  ];

  return (
    <>
      {manage && (
        <PageActions>
          <Button type="button" variant="outline" disabled={exporting} onClick={() => void exportCsv()}>
            <Download aria-hidden="true" />
            {t('Download CSV')}
          </Button>
          <Button type="button" variant="outline" disabled={rebuild.isPending || progress !== ''} onClick={() => void runRebuild()}>
            <RefreshCw aria-hidden="true" />
            {t('Rebuild')}
          </Button>
        </PageActions>
      )}
      {progress && <Note>{progress}</Note>}
      {manage && counts && !counts.built && (
        <Note kind="warn">
          <strong>{t('Older orders are not scanned yet.')}</strong> {t('The list fills itself with new orders. To add older orders, press "Rebuild"; the scan runs in batches of 100.')}
        </Note>
      )}
      <StatGroup>
        <Kpi lang={lang} icon={<Users aria-hidden="true" />} label={t('Customers')} value={num(counts?.all ?? 0)} />
        <Kpi lang={lang} icon={<RefreshCw aria-hidden="true" />} label={t('Repeat buyers')} value={num(counts?.repeat ?? 0)} hint={counts?.all ? t('%s%%', num(Math.round((counts.repeat / counts.all) * 100))) : undefined} />
        <Kpi lang={lang} icon={<Coins aria-hidden="true" />} label={t('Spend per customer')} value={moneyShort(counts?.ltv?.amount ?? 0, list.data?.flxCommerceMoneyFormat, t)} />
        <Kpi lang={lang} icon={<Clock aria-hidden="true" />} label={t('No order in 90 days')} value={num(counts?.lapsed ?? 0)} />
      </StatGroup>
      <DataTable<Row, Sort>
        id="flxcm-customers"
        label={t('Customers')}
        rows={rows}
        rowId={(r) => r.id}
        columns={columns}
        features={['search', 'filters', 'sorting', 'resizing', 'reordering']}
        busy={list.isFetching}
        searchActive={search !== ''}
        filtersActive={segment !== 'ALL'}
        sort={{
          key: orderby,
          direction: order,
          onChange: (col) => {
            setOrder(orderby === col ? (order === 'DESC' ? 'ASC' : 'DESC') : col === 'NAME' ? 'ASC' : 'DESC');
            setOrderby(col);
            first();
          },
        }}
        toolbar={(visible) => (
          <ListFilters
            id="flxcm-customers"
            search={
              visible.search && {
                label: t('Search customers'),
                placeholder: t('Name, e-mail, phone, city'),
                value: typed,
                onChange: setTyped,
                onSubmit: () => find(),
                ...(typed ? { onClear: () => find('') } : {}),
              }
            }
            chips={
              visible.filters && (
                <Segmented
                  aria-label={t('Customers')}
                  value={segment}
                  onValueChange={(v) => {
                    setSegment(v);
                    first();
                  }}
                  options={SEGMENTS.map((value) => ({ value, label: <Counted label={labels[value][0]} n={labels[value][1]} num={num} /> }))}
                />
              )
            }
          />
        )}
        status={
          list.isLoading ? (
            <Loading />
          ) : list.error ? (
            <Failed t={t} error={list.error} />
          ) : rows.length === 0 ? (
            <EmptyBox icon={Users} title={search ? t('No customer matches the search.') : t('No customers.')} />
          ) : undefined
        }
      />
      <CursorPages
        prev={t('Previous')}
        next={t('Next')}
        note={t('Page %s', num(cursors.length)) + (conn?.totalCount != null ? ` · ${num(conn.totalCount)}` : '')}
        onPrev={cursors.length > 1 ? () => setCursors((prev) => prev.slice(0, -1)) : undefined}
        onNext={next ? () => setCursors((prev) => [...prev, next]) : undefined}
      />
    </>
  );
}

const nameOf = (r: { name: string; email: string }) => r.name.trim() || r.email;

/** Name of a filter with how many records it has. */
export function Counted({ label, n, num }: { label: string; n: number | undefined; num: (n: number) => string }) {
  return (
    <>
      {label}
      {n !== undefined && <small className="flxpt-tabular">{num(n)}</small>}
    </>
  );
}

/** Store note of a row; saved when the field is left. */
function NoteInput({ t, row, tell, onSaved }: { t: TabProps['t']; row: Row; tell: TabProps['tell']; onSaved: () => void }) {
  const save = useFlxMutation(FlxCommerceCustomerNote, {
    onSuccess: (res) => {
      const msg = payloadErr(res.flxCommerceCustomerNote?.errors);
      if (msg) return tell('bad', msg);
      onSaved();
    },
    onError: (e) => tell('bad', errText(e, t)),
  });
  return (
    <Input
      type="text"
      className={'flxcm-note' + (save.isSuccess ? ' is-saved' : '')}
      defaultValue={row.note}
      maxLength={2000}
      placeholder={t('Add a note…')}
      aria-label={`${t('Note')} — ${nameOf(row)}`}
      onBlur={(e) => {
        const note = e.currentTarget.value;
        if (note !== row.note) save.mutate({ input: { id: row.id, note } });
      }}
    />
  );
}
