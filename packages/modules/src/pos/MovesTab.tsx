import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxPaymentAccounts, FlxPaymentMoveVoid, FlxPaymentMoves } from '@fluxwp/graphql/operations';
import { DataTable, DatePicker, ListFilters, Loading, PageActions, Select, usePageHead, type DataTableColumn } from '@fluxwp/ui';
import { Button, DropdownMenuItem, Field, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Ban, FileUp, Pencil } from 'lucide-react';
import { ConfirmDialog, EmptyBox, RowMenu, StatusBadge, useTyped, type Tone } from '../parts';
import { Amount, Failed, PAGE_SIZE, msg, payloadError } from './components';
import { MoveEditor, type MoveKind } from './MoveEditor';
import { StatementImport } from './StatementImport';
import type { Move, TabProps } from './types';

const tones: Record<string, Tone> = { confirmed: 'ok', pending: 'warn' };

/** Payments › Moves: income, expenses and transfers between accounts. */
export function MovesTab({ t, say }: TabProps) {
  usePageHead(undefined, t('Where money came from and where it went: income, expenses and transfers between accounts.'));
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [account, setAccount] = useState(0);
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [typed, setTyped, search, find] = useTyped('', () => setPage(1));
  const [edit, setEdit] = useState<{
    kind: MoveKind;
    move: Move | null;
  } | null>(null);
  const [voiding, setVoiding] = useState<Move | null>(null);
  const [voidError, setVoidError] = useState('');
  const [upload, setUpload] = useState(false);

  const accounts = useFlxQuery(FlxPaymentAccounts, {});
  const q = useFlxQuery(FlxPaymentMoves, {
    account: account || null,
    kind: kind || null,
    status: status || null,
    search: search || null,
    from: from || null,
    to: to || null,
    page,
  });
  const reload = () => {
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentMoves),
    });
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentAccounts, {}),
    });
  };
  const doVoid = useFlxMutation(FlxPaymentMoveVoid, {
    onSuccess: (r) => {
      const p = r.flxPaymentMoveVoid;
      const error = payloadError(p, t);
      if (!p || error) return setVoidError(error);
      setVoiding(null);
      reload();
      say({ kind: 'ok', text: p.message });
    },
    onError: (e) => setVoidError(msg(e, t)),
  });

  if (accounts.isLoading) return <Loading />;
  if (accounts.isError || !accounts.data) return <Failed t={t} error={accounts.error} />;
  const d = accounts.data.flxPaymentAccounts;
  const filter = (set: () => void) => {
    set();
    setPage(1);
  };
  const data = q.data?.flxPaymentMoves;
  const active = [account, kind, status, from, to].filter(Boolean).length;

  const columns: DataTableColumn<Move>[] = [
    {
      id: 'date',
      label: t('Date'),
      className: 'flxpt-nowrap',
      render: (m) => (
        <div className="flxpt-cell">
          {m.date}
          <small>
            <code>{m.ref}</code>
          </small>
        </div>
      ),
    },
    {
      id: 'move',
      label: t('Move'),
      minPreset: 'simple',
      className: 'flxpt-block',
      render: (m) => (
        <div className="flxpt-cell">
          <span className="flxpt-row">
            <strong>{m.kindLabel}</strong>
            {m.category && <StatusBadge>{m.category}</StatusBadge>}
            {m.handover && <StatusBadge tone="ok">{t('handed to accounting')}</StatusBadge>}
          </span>
          {m.party && <small>{m.party}</small>}
          {m.partyIban && (
            <small>
              <code className="flxpt-iban">{m.partyIban}</code>
            </small>
          )}
          {m.linkLabel && <small>{m.linkUrl ? <a href={m.linkUrl}>{m.linkLabel}</a> : m.linkLabel}</small>}
          {m.bankRef && (
            <small>
              {t('Bank no')} <code>{m.bankRef}</code>
            </small>
          )}
          {m.note && <small>{m.note}</small>}
        </div>
      ),
    },
    {
      id: 'accounts',
      label: t('From → To'),
      className: 'flxpt-block',
      render: (m) => (
        <>
          {m.fromName || t('outside')} → {m.toName || t('outside')}
        </>
      ),
    },
    {
      id: 'amount',
      label: t('Amount'),
      minPreset: 'simple',
      className: 'flxpt-num',
      render: (m) => (
        <div className="flxpt-cell">
          <Amount tone={m.kind === 'in' || m.kind === 'out' ? m.kind : undefined}>
            {m.kind === 'in' ? '+' : m.kind === 'out' ? '−' : ''}
            {m.amountLabel}
          </Amount>
          {m.toAmountLabel && <small>→ {m.toAmountLabel}</small>}
        </div>
      ),
    },
    {
      id: 'status',
      label: t('Status'),
      minPreset: 'simple',
      render: (m) => (
        <div className="flxpt-cell">
          <StatusBadge tone={tones[m.status]}>{m.statusLabel}</StatusBadge>
          {m.createdBy && <small>{m.createdBy}</small>}
        </div>
      ),
    },
  ];
  if (d.canManage)
    columns.push({
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (m) =>
        m.status !== 'void' && (
          <div className="flxpt-row is-tight is-end">
            <Button type="button" variant="outline" size="sm" onClick={() => setEdit({ kind: m.kind as MoveKind, move: m })}>
              <Pencil aria-hidden="true" />
              {t('Edit')}
            </Button>
            <RowMenu label={t('Actions')} name={m.ref}>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => {
                  setVoidError('');
                  setVoiding(m);
                }}
              >
                <Ban aria-hidden="true" />
                {t('Void')}
              </DropdownMenuItem>
            </RowMenu>
          </div>
        ),
    });

  return (
    <>
      {d.canManage && (
        <PageActions>
          <Button type="button" variant="outline" onClick={() => setUpload(true)}>
            <FileUp aria-hidden="true" />
            {t('Bank statement')}
          </Button>
          <Button type="button" variant="outline" onClick={() => setEdit({ kind: 'in', move: null })}>
            <ArrowDownLeft aria-hidden="true" />
            {t('Income')}
          </Button>
          <Button type="button" variant="outline" onClick={() => setEdit({ kind: 'out', move: null })}>
            <ArrowUpRight aria-hidden="true" />
            {t('Expense')}
          </Button>
          <Button type="button" onClick={() => setEdit({ kind: 'transfer', move: null })}>
            <ArrowLeftRight aria-hidden="true" />
            {t('Transfer')}
          </Button>
        </PageActions>
      )}
      <DataTable<Move>
        id="flxpay-moves"
        label={t('Moves')}
        rows={data?.nodes ?? []}
        rowId={(m) => String(m.databaseId)}
        columns={columns}
        features={['search', 'filters', 'pagination', 'resizing', 'reordering']}
        rowClassName={(m) => (m.status === 'void' ? 'is-off' : '')}
        busy={q.isFetching}
        searchActive={search !== ''}
        filtersActive={active > 0}
        toolbar={(visible) => (
          <ListFilters
            id="flxpay-moves"
            search={
              visible.search && {
                label: t('Search reference, bank no, person, IBAN or note'),
                value: typed,
                onChange: setTyped,
                onSubmit: () => find(),
                ...(typed ? { onClear: () => find('') } : {}),
              }
            }
            active={active}
            {...(active
              ? {
                  onClear: () =>
                    filter(() => {
                      setAccount(0);
                      setKind('');
                      setStatus('');
                      setFrom('');
                      setTo('');
                    }),
                }
              : {})}
          >
            {visible.filters && (
              <>
                <Field label={t('Account')}>
                  <Select
                    value={account ? String(account) : ''}
                    options={[{ value: '', label: t('All accounts') }, ...d.items.map((a) => ({ value: String(a.databaseId), label: a.name }))]}
                    onChange={(v) => filter(() => setAccount(Number(v)))}
                  />
                </Field>
                <Field label={t('Type')}>
                  <SelectField value={kind} onValueChange={(v) => filter(() => setKind(v))}>
                    <SelectOption value="">{t('All types')}</SelectOption>
                    <SelectOption value="in">{t('Income')}</SelectOption>
                    <SelectOption value="out">{t('Expense')}</SelectOption>
                    <SelectOption value="transfer">{t('Transfer')}</SelectOption>
                  </SelectField>
                </Field>
                <Field label={t('Status')}>
                  <SelectField value={status} onValueChange={(v) => filter(() => setStatus(v))}>
                    <SelectOption value="">{t('Not voided')}</SelectOption>
                    <SelectOption value="confirmed">{t('Confirmed')}</SelectOption>
                    <SelectOption value="pending">{t('Pending')}</SelectOption>
                    <SelectOption value="void">{t('Voided')}</SelectOption>
                  </SelectField>
                </Field>
                <Field label={t('From')}>
                  <DatePicker value={from} onChange={(v) => filter(() => setFrom(v))} />
                </Field>
                <Field label={t('Until')}>
                  <DatePicker value={to} onChange={(v) => filter(() => setTo(v))} />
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
            <EmptyBox
              icon={ArrowLeftRight}
              title={t('No moves.')}
              body={t('Paid orders and donations are written here by themselves; add cash, expenses and transfers with the buttons above.')}
            />
          ) : undefined
        }
        {...(data && data.pages > 1 ? { pagination: { total: data.total, per: PAGE_SIZE, page: data.page, onPage: setPage } } : {})}
      />
      {edit && (
        <MoveEditor
          t={t}
          data={d}
          kind={edit.kind}
          move={edit.move}
          onClose={() => setEdit(null)}
          onSaved={(text) => {
            setEdit(null);
            reload();
            say({ kind: 'ok', text });
          }}
        />
      )}
      {upload && (
        <StatementImport
          t={t}
          data={d}
          onClose={() => setUpload(false)}
          onDone={(text) => {
            setUpload(false);
            reload();
            say({ kind: 'ok', text });
          }}
        />
      )}
      {voiding && (
        <ConfirmDialog
          title={t('Void the move?')}
          text={t('%1$s (%2$s) stays in the list as voided and no longer counts in the balances.', voiding.ref, voiding.amountLabel)}
          cancel={t('Cancel')}
          action={t('Void')}
          icon={Ban}
          busy={doVoid.isPending}
          error={voidError}
          onConfirm={() => doVoid.mutate({ input: { id: voiding.databaseId } })}
          onClose={() => setVoiding(null)}
        />
      )}
    </>
  );
}
