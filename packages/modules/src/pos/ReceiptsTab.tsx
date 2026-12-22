import { useState } from 'react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxPaymentReceipts } from '@fluxwp/graphql/operations';
import { DataTable, ListFilters, Loading, usePageHead, type DataTableColumn } from '@fluxwp/ui';
import { Field, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { FileCheck } from 'lucide-react';
import { EmptyBox, StatusBadge, useTyped } from '../parts';
import { Amount, Failed, PAGE_SIZE } from './components';
import type { Receipt, TabProps } from './types';

/** Payments › Receipts: every receipt sent from WhatsApp, the site or a bank statement, with repeats marked. */
export function ReceiptsTab({ t }: TabProps) {
  usePageHead(
    undefined,
    t('Receipts people sent from WhatsApp or the site. The same receipt sent again is marked; one with the same bank number as a move is tied to it.'),
  );
  const [source, setSource] = useState('');
  const [linked, setLinked] = useState('');
  const [page, setPage] = useState(1);
  const [typed, setTyped, search, find] = useTyped('', () => setPage(1));
  const q = useFlxQuery(FlxPaymentReceipts, {
    search: search || null,
    source: source || null,
    linked: linked || null,
    page,
  });
  const data = q.data?.flxPaymentReceipts;
  const [sources, setSources] = useState(data?.sources ?? []);
  // The names of the sources come with every answer: the filter keeps them while the next one loads.
  if (data && data.sources !== sources) setSources(data.sources);
  const active = Number(source !== '') + Number(linked !== '');

  const columns: DataTableColumn<Receipt>[] = [
    {
      id: 'received',
      label: t('Received'),
      render: (r) => (
        <div className="flxpt-cell">
          {r.createdAt}
          <small>{[r.sourceLabel, r.createdBy].filter(Boolean).join(' · ')}</small>
        </div>
      ),
    },
    {
      id: 'sender',
      label: t('Sender'),
      minPreset: 'simple',
      className: 'flxpt-block',
      render: (r) => (
        <div className="flxpt-cell">
          <strong>{r.payer || '—'}</strong>
          {r.recipient && <small>→ {r.recipient}</small>}
          {r.iban && (
            <small>
              <code className="flxpt-iban">{r.iban}</code>
            </small>
          )}
        </div>
      ),
    },
    {
      id: 'number',
      label: t('Receipt no'),
      render: (r) => (
        <div className="flxpt-cell">
          {r.dekontNo ? <code>{r.dekontNo}</code> : '—'}
          {r.twins > 0 && <StatusBadge tone="warn">{t('sent %d more times', r.twins)}</StatusBadge>}
          {r.date && <small>{r.date}</small>}
        </div>
      ),
    },
    { id: 'amount', label: t('Amount'), minPreset: 'simple', className: 'flxpt-num', render: (r) => <Amount>{r.amountLabel || '—'}</Amount> },
    {
      id: 'belongs',
      label: t('Belongs to'),
      minPreset: 'simple',
      render: (r) => (
        <div className="flxpt-cell">
          {r.moveRef && <StatusBadge tone="ok">{r.moveRef}</StatusBadge>}
          {r.orderLabel && <small>{r.orderUrl ? <a href={r.orderUrl}>{r.orderLabel}</a> : r.orderLabel}</small>}
          {!r.moveRef && !r.orderLabel && <span className="flxpt-muted">{t('not tied yet')}</span>}
        </div>
      ),
    },
  ];

  return (
    <DataTable<Receipt>
      id="flxpay-receipts"
      label={t('Receipts')}
      rows={data?.nodes ?? []}
      rowId={(r) => String(r.databaseId)}
      columns={columns}
      features={['search', 'filters', 'pagination', 'resizing', 'reordering']}
      busy={q.isFetching}
      searchActive={search !== ''}
      filtersActive={active > 0}
      toolbar={(visible) => (
        <ListFilters
          id="flxpay-receipts"
          search={
            visible.search && {
              label: t('Search sender, receipt no, receiver or IBAN'),
              value: typed,
              onChange: setTyped,
              onSubmit: () => find(),
              ...(typed ? { onClear: () => find('') } : {}),
            }
          }
          active={active}
          {...(active
            ? {
                onClear: () => {
                  setSource('');
                  setLinked('');
                  setPage(1);
                },
              }
            : {})}
        >
          {visible.filters && (
            <>
              <Field label={t('Source')}>
                <SelectField
                  value={source}
                  onValueChange={(v) => {
                    setSource(v);
                    setPage(1);
                  }}
                >
                  <SelectOption value="">{t('All sources')}</SelectOption>
                  {sources.map((s) => (
                    <SelectOption key={s.value} value={s.value}>
                      {s.label}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
              <Field label={t('Tied')}>
                <SelectField
                  value={linked}
                  onValueChange={(v) => {
                    setLinked(v);
                    setPage(1);
                  }}
                >
                  <SelectOption value="">{t('All receipts')}</SelectOption>
                  <SelectOption value="no">{t('Not tied to a payment yet')}</SelectOption>
                  <SelectOption value="yes">{t('Tied to a payment')}</SelectOption>
                </SelectField>
              </Field>
            </>
          )}
        </ListFilters>
      )}
      status={
        q.isLoading ? (
          <Loading />
        ) : q.isError || !data ? (
          <Failed t={t} error={q.error} />
        ) : data.nodes.length === 0 ? (
          <EmptyBox icon={FileCheck} title={t('No receipts.')} body={t('Receipts sent on WhatsApp or uploaded on the site appear here by themselves.')} />
        ) : undefined
      }
      {...(data && data.pages > 1 ? { pagination: { total: data.total, per: PAGE_SIZE, page: data.page, onPage: setPage } } : {})}
    />
  );
}
