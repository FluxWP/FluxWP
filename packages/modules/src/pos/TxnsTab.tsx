import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxPosAccounts, FlxPosTxnRefund, FlxPosTxns } from '@fluxwp/graphql/operations';
import type { FlxPosTxnStatus } from '@fluxwp/graphql/types';
import { DataTable, ListFilters, Loading, usePageHead, type DataTableColumn } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ChevronLeft, ChevronRight, Receipt, RotateCcw } from 'lucide-react';
import { ConfirmDialog, EmptyBox, Note, StatusBadge, useTyped, type Tone } from '../parts';
import { Amount, Failed, msg, payloadError } from './components';
import type { Translate } from './i18n';
import type { TabProps, Txn } from './types';

const STATUSES: FlxPosTxnStatus[] = ['PAID', 'PENDING', 'FAILED', 'REFUNDED', 'PARTIAL', 'VOIDED', 'REVIEW'];

export function TxnsTab({ t, say }: TabProps) {
  usePageHead(undefined, t('Search card payments and manage refunds.'));
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const initial = typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('s') ?? '') : '';
  const [status, setStatus] = useState<FlxPosTxnStatus | ''>('');
  const [account, setAccount] = useState('');
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [typed, setTyped, search, find] = useTyped(initial, () => setCursors([null]));
  const [refund, setRefund] = useState<Txn | null>(null);

  const vars = {
    first: 25,
    after: cursors[cursors.length - 1] ?? null,
    status: status || null,
    account: account || null,
    search: search || null,
  };
  const q = useFlxQuery(FlxPosTxns, vars);
  const accounts = useFlxQuery(FlxPosAccounts, {});
  const labels: Record<FlxPosTxnStatus, string> = {
    PAID: t('Paid'),
    PENDING: t('Pending'),
    FAILED: t('Failed'),
    REFUNDED: t('Refunded'),
    PARTIAL: t('Partly refunded'),
    VOIDED: t('Voided'),
    REVIEW: t('Check needed'),
  };
  const tone: Partial<Record<FlxPosTxnStatus, Tone>> = { PAID: 'ok', FAILED: 'bad', REFUNDED: 'warn', PARTIAL: 'warn', REVIEW: 'bad' };
  const rows = q.data?.flxPosTxns.nodes ?? [];
  const info = q.data?.flxPosTxns.pageInfo;
  const active = Number(status !== '') + Number(account !== '');
  const columns: DataTableColumn<Txn>[] = [
    { id: 'date', label: t('Date'), render: (x) => <span title={x.created.label}>{x.created.relative || x.created.label}</span> },
    { id: 'order', label: t('Order'), minPreset: 'simple', render: (x) => (x.orderId ? <a href={x.orderUrl}>#{x.orderNumber}</a> : '—') },
    {
      id: 'pos',
      label: t('POS'),
      render: (x) => (
        <span className="flxpt-row">
          {x.accountName}
          {x.test && <StatusBadge tone="warn">{t('test')}</StatusBadge>}
        </span>
      ),
    },
    {
      id: 'card',
      label: t('Card'),
      render: (x) => (
        <div className="flxpt-cell">
          <code>{x.card || '—'}</code>
          <small>{x.installment > 1 ? t('%d installments', x.installment) : t('single payment')}</small>
        </div>
      ),
    },
    {
      id: 'amount',
      label: t('Amount'),
      minPreset: 'simple',
      className: 'flxpt-num',
      render: (x) => (
        <div className="flxpt-cell">
          <Amount>{x.amount.formatted}</Amount>
          {x.refunded.amount > 0 && <small className="flxpt-tabular">{t('refunded %s', x.refunded.formatted)}</small>}
        </div>
      ),
    },
    {
      id: 'result',
      label: t('Result'),
      minPreset: 'simple',
      className: 'flxpt-block',
      render: (x) => (
        <div className="flxpt-cell">
          <StatusBadge tone={tone[x.status]}>{labels[x.status]}</StatusBadge>
          <small>
            <code>{x.bankRef || x.ref}</code>
          </small>
          {x.message && <small>{x.message}</small>}
        </div>
      ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (x) =>
        x.refundable && (
          <Button type="button" variant="outline" size="sm" onClick={() => setRefund(x)}>
            <RotateCcw aria-hidden="true" />
            {t('Refund')}
          </Button>
        ),
    },
  ];
  return (
    <>
      <DataTable<Txn>
        id="flxpos-txns"
        label={t('Transactions')}
        rows={rows}
        rowId={(x) => String(x.databaseId)}
        columns={columns}
        features={['search', 'filters', 'resizing', 'reordering']}
        busy={q.isFetching}
        searchActive={search !== ''}
        filtersActive={active > 0}
        toolbar={(visible) => (
          <ListFilters
            id="flxpos-txns"
            search={
              visible.search && {
                label: t('Reference, order number, card or message'),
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
                    setStatus('');
                    setAccount('');
                    setCursors([null]);
                  },
                }
              : {})}
          >
            {visible.filters && (
              <>
                <Field label={t('Status')}>
                  <SelectField
                    value={status}
                    onValueChange={(v) => {
                      setStatus(v as FlxPosTxnStatus | '');
                      setCursors([null]);
                    }}
                  >
                    <SelectOption value="">{t('All results')}</SelectOption>
                    {STATUSES.map((s) => (
                      <SelectOption key={s} value={s}>
                        {labels[s]}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Field>
                <Field label={t('POS account')}>
                  <SelectField
                    value={account}
                    onValueChange={(v) => {
                      setAccount(v);
                      setCursors([null]);
                    }}
                  >
                    <SelectOption value="">{t('All accounts')}</SelectOption>
                    {(accounts.data?.flxPosAccounts ?? []).map((a) => (
                      <SelectOption key={a.id} value={a.id}>
                        {a.name}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Field>
              </>
            )}
          </ListFilters>
        )}
        status={
          q.isLoading ? <Loading /> : q.isError ? <Failed t={t} error={q.error} /> : rows.length === 0 ? <EmptyBox icon={Receipt} title={t('No transactions.')} /> : undefined
        }
      />
      {(cursors.length > 1 || info?.hasNextPage) && (
        <div className="flxpt-row is-end">
          <Button type="button" variant="outline" size="sm" disabled={cursors.length < 2} onClick={() => setCursors(cursors.slice(0, -1))}>
            <ChevronLeft aria-hidden="true" className="flxpt-flip" />
            {t('Newer')}
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={!info?.hasNextPage} onClick={() => setCursors([...cursors, info?.endCursor ?? null])}>
            {t('Older')}
            <ChevronRight aria-hidden="true" className="flxpt-flip" />
          </Button>
        </div>
      )}
      {refund && (
        <RefundDialog
          t={t}
          txn={refund}
          onClose={() => setRefund(null)}
          onDone={() => {
            setRefund(null);
            void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxPosTxns, vars) });
            say({ kind: 'ok', text: t('The refund was sent to the provider.') });
          }}
        />
      )}
    </>
  );
}

function RefundDialog({ t, txn, onClose, onDone }: { t: Translate; txn: Txn; onClose: () => void; onDone: () => void }) {
  const left = Math.round((txn.amount.amount - txn.refunded.amount) * 100) / 100;
  const [amount, setAmount] = useState(String(left));
  const [err, setErr] = useState('');
  const m = useFlxMutation(FlxPosTxnRefund, {
    onSuccess: (r) => {
      const p = r.flxPosTxnRefund;
      const error = payloadError(p, t);
      if (error) return setErr(error);
      onDone();
    },
    onError: (e) => setErr(msg(e, t)),
  });
  const n = Number(amount.replace(',', '.'));
  return (
    <ConfirmDialog
      title={t('Refund')}
      cancel={t('Cancel')}
      action={m.isPending ? t('Refunding…') : t('Refund')}
      icon={RotateCcw}
      busy={m.isPending}
      disabled={!(n > 0 && n <= left)}
      error={err}
      onConfirm={() => {
        setErr('');
        m.mutate({ input: { id: txn.databaseId, amount: n } });
      }}
      onClose={onClose}
    >
      <Note kind="warn">
        {t('Order #%1$s · paid %2$s. The money goes back to the card; it cannot be undone.', txn.orderNumber, txn.amount.formatted)}
      </Note>
      <Field label={t('Amount to refund (%s)', txn.amount.currency)}>
        <Input inputMode="decimal" className="flxpos-money" value={amount} onChange={(e) => setAmount(e.currentTarget.value)} />
      </Field>
    </ConfirmDialog>
  );
}
