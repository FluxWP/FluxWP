import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxPaymentAccountDelete, FlxPaymentAccounts, FlxPaymentAccountsSheet } from '@fluxwp/graphql/operations';
import { Check, DataTable, ListFilters, Loading, PageActions, usePageHead, type DataTableColumn } from '@fluxwp/ui';
import { Button, DropdownMenuItem, Field, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Download, FileSpreadsheet, Pencil, Plus, Tags, Trash2, Upload, Wallet } from 'lucide-react';
import { ConfirmDialog, EmptyBox, RowMenu, StatusBadge } from '../parts';
import { Amount, Failed, msg, payloadError } from './components';
import { LedgerEditor } from './LedgerEditor';
import { LedgerImport } from './LedgerImport';
import { LedgerKinds } from './LedgerKinds';
import { saveBase64 } from './ledger-files';
import { fold } from './ledger-text';
import type { LedgerAccount, TabProps } from './types';

type Group = '' | 'owner' | 'bank' | 'kind' | 'currency';
/** The first row of a group carries its heading. */
type Row = LedgerAccount & { heading?: { label: string; count: number } };

const groupOf = (a: LedgerAccount, by: Group) =>
  by === 'owner' ? [a.ownerTypeLabel, a.ownerName].filter(Boolean).join(' · ') : by === 'bank' ? a.bank : by === 'kind' ? a.kindLabel : a.currency;

/** Payments › Accounts: bank accounts, cash, POS, gold and the kinds added on the screen. */
export function LedgerTab({ t, say }: TabProps) {
  usePageHead(undefined, t('Bank accounts, cash boxes, virtual POS, gold and every other place money is kept. Each IBAN belongs to one account.'));
  const { client, scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxPaymentAccounts, {});
  const [kind, setKind] = useState('');
  const [typed, setTyped] = useState('');
  const [passive, setPassive] = useState(false);
  const [group, setGroup] = useState<Group>('');
  const [edit, setEdit] = useState<LedgerAccount | 'new' | null>(null);
  const [del, setDel] = useState<LedgerAccount | null>(null);
  const [delError, setDelError] = useState('');
  const [kinds, setKinds] = useState(false);
  const [upload, setUpload] = useState(false);
  const [busy, setBusy] = useState<'' | 'all' | 'template'>('');
  const reload = () => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxPaymentAccounts, {}) });
  const done = (text: string) => {
    void reload();
    say({ kind: 'ok', text });
  };

  const remove = useFlxMutation(FlxPaymentAccountDelete, {
    onSuccess: (r) => {
      const p = r.flxPaymentAccountDelete;
      const error = payloadError(p, t);
      if (!p || error) return setDelError(error);
      setDel(null);
      done(p.message);
    },
    onError: (e) => setDelError(msg(e, t)),
  });

  const download = async (template: boolean) => {
    setBusy(template ? 'template' : 'all');
    try {
      const r = await client.request(FlxPaymentAccountsSheet, { template });
      saveBase64(r.flxPaymentAccountsSheet.filename, r.flxPaymentAccountsSheet.data);
    } catch (e) {
      say({ kind: 'bad', text: msg(e, t) });
    } finally {
      setBusy('');
    }
  };

  const items = q.data?.flxPaymentAccounts.items;
  const rows = useMemo<Row[]>(() => {
    const needle = fold(typed.trim());
    const shown = (items ?? []).filter(
      (a) =>
        (passive || a.active) &&
        (!kind || a.kind === kind) &&
        (!needle || fold([a.name, a.iban, a.ibanDisplay, a.bank, a.holder, a.ownerName, a.currency, a.note].join(' ')).includes(needle)),
    );
    if (!group) return shown;
    const by = new Map<string, LedgerAccount[]>();
    for (const a of shown) by.set(groupOf(a, group), [...(by.get(groupOf(a, group)) ?? []), a]);
    return [...by.entries()]
      .sort(([x], [y]) => x.localeCompare(y))
      .flatMap(([label, list]) => list.map((a, i) => (i ? a : { ...a, heading: { label, count: list.length } })));
  }, [items, typed, kind, passive, group]);

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed t={t} error={q.error} />;
  const d = q.data.flxPaymentAccounts;
  const inactive = d.items.filter((a) => !a.active).length;
  const usedKinds = d.kindDefs.filter((k) => k.accounts > 0 || k.active);

  const columns: DataTableColumn<Row>[] = [
    {
      id: 'account',
      label: t('Account'),
      className: 'flxpt-block',
      render: (a) => (
        <div className="flxpt-cell">
          {a.heading && (
            <strong className="flxpay-group">
              {a.heading.label || t('Not set')} <small>({a.heading.count})</small>
            </strong>
          )}
          <span className="flxpt-row">
            <strong>{a.name}</strong>
            {!a.active && <StatusBadge>{t('inactive')}</StatusBadge>}
          </span>
          {(a.bank || a.holder) && <small>{[a.bank, a.holder].filter(Boolean).join(' · ')}</small>}
          {a.source && <small>{a.source}</small>}
        </div>
      ),
    },
    {
      id: 'type',
      label: t('Type'),
      minPreset: 'simple',
      render: (a) => (
        <div className="flxpt-cell">
          <StatusBadge>{a.kindLabel}</StatusBadge>
          <small>{a.currency}</small>
        </div>
      ),
    },
    { id: 'iban', label: t('IBAN'), render: (a) => (a.ibanDisplay ? <code className="flxpt-iban">{a.ibanDisplay}</code> : '—') },
    {
      id: 'owner',
      label: t('Owner'),
      render: (a) => (
        <div className="flxpt-cell">
          {a.ownerName}
          <small>{a.ownerTypeLabel}</small>
        </div>
      ),
    },
    {
      id: 'balance',
      label: t('Balance'),
      minPreset: 'simple',
      className: 'flxpt-num',
      render: (a) => (
        <div className="flxpt-cell">
          <Amount>{a.balanceLabel}</Amount>
          {a.pendingLabel && <small>{t('pending %s', a.pendingLabel)}</small>}
          {a.opening && <small>{t('opening %s', a.openingLabel) + (a.openingAt ? ' · ' + a.openingAt : '')}</small>}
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
      render: (a) => (
        <div className="flxpt-row is-tight is-end">
          <Button type="button" variant="outline" size="sm" onClick={() => setEdit(a)}>
            <Pencil aria-hidden="true" />
            {t('Edit')}
          </Button>
          <RowMenu label={t('Actions')} name={a.name}>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => {
                setDelError('');
                setDel(a);
              }}
            >
              <Trash2 aria-hidden="true" />
              {t('Delete')}
            </DropdownMenuItem>
          </RowMenu>
        </div>
      ),
    });

  return (
    <>
      {d.canManage && (
        <PageActions>
          <Button type="button" variant="outline" onClick={() => setKinds(true)}>
            <Tags aria-hidden="true" />
            {t('Account types')}
          </Button>
          <Button type="button" onClick={() => setEdit('new')}>
            <Plus aria-hidden="true" />
            {t('Add account')}
          </Button>
        </PageActions>
      )}
      <DataTable<Row>
        id="flxpay-accounts"
        label={t('Accounts')}
        rows={rows}
        rowId={(a) => String(a.databaseId)}
        columns={columns}
        features={['search', 'filters', 'resizing', 'reordering']}
        rowClassName={(a) => (a.active ? '' : 'is-off') + (a.heading ? ' is-first' : '')}
        header={
          <div className="flxpt-row">
            <Button type="button" variant="outline" size="sm" disabled={busy !== ''} onClick={() => void download(false)}>
              <Download aria-hidden="true" />
              {busy === 'all' ? t('Preparing…') : t('Download Excel')}
            </Button>
            {d.canManage && (
              <>
                <Button type="button" variant="outline" size="sm" disabled={busy !== ''} onClick={() => void download(true)}>
                  <FileSpreadsheet aria-hidden="true" />
                  {busy === 'template' ? t('Preparing…') : t('Download template')}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setUpload(true)}>
                  <Upload aria-hidden="true" />
                  {t('Upload Excel')}
                </Button>
              </>
            )}
          </div>
        }
        searchActive={typed.trim() !== ''}
        filtersActive={kind !== '' || group !== '' || passive}
        toolbar={(visible) => (
          <ListFilters
            id="flxpay-accounts"
            search={
              visible.search && {
                label: t('Search name, IBAN, bank or owner'),
                value: typed,
                onChange: setTyped,
                onSubmit: () => {},
                ...(typed ? { onClear: () => setTyped('') } : {}),
              }
            }
            active={Number(kind !== '') + Number(group !== '') + Number(passive)}
            {...(kind || group || passive
              ? {
                  onClear: () => {
                    setKind('');
                    setGroup('');
                    setPassive(false);
                  },
                }
              : {})}
            options={
              inactive > 0 && (
                <Check checked={passive} onChange={setPassive}>
                  {t('Show inactive accounts (%d)', inactive)}
                </Check>
              )
            }
          >
            {visible.filters && (
              <>
                <Field label={t('Account type')}>
                  <SelectField value={kind} onValueChange={setKind}>
                    <SelectOption value="">{t('All types')}</SelectOption>
                    {usedKinds.map((k) => (
                      <SelectOption key={k.key} value={k.key}>
                        {k.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Field>
                <Field label={t('Group by')}>
                  <SelectField value={group} onValueChange={(v) => setGroup(v as Group)}>
                    <SelectOption value="">{t('No grouping')}</SelectOption>
                    <SelectOption value="owner">{t('Group by owner')}</SelectOption>
                    <SelectOption value="bank">{t('Group by bank')}</SelectOption>
                    <SelectOption value="kind">{t('Group by type')}</SelectOption>
                    <SelectOption value="currency">{t('Group by currency')}</SelectOption>
                  </SelectField>
                </Field>
              </>
            )}
          </ListFilters>
        )}
        status={
          d.items.length === 0 ? (
            <EmptyBox
              icon={Wallet}
              title={t('No accounts yet')}
              body={t('Add the bank accounts and cash boxes of the site, or fill in the Excel template and upload it.')}
            />
          ) : rows.length === 0 ? (
            <EmptyBox icon={Wallet} title={t('No account matches.')} />
          ) : undefined
        }
      />
      {edit && (
        <LedgerEditor
          t={t}
          data={d}
          account={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onSaved={(text) => {
            setEdit(null);
            done(text);
          }}
        />
      )}
      {kinds && (
        <LedgerKinds
          t={t}
          kinds={d.kindDefs}
          onClose={() => setKinds(false)}
          onSaved={(text) => {
            setKinds(false);
            done(text);
          }}
        />
      )}
      {upload && (
        <LedgerImport
          t={t}
          onClose={() => setUpload(false)}
          onDone={(text) => {
            setUpload(false);
            done(text);
          }}
        />
      )}
      {del && (
        <ConfirmDialog
          title={t('Delete the account?')}
          text={t('%s will be deleted. An account with payments is switched off instead, so its history stays.', del.name)}
          cancel={t('Cancel')}
          action={t('Delete')}
          icon={Trash2}
          busy={remove.isPending}
          error={delError}
          onConfirm={() => remove.mutate({ input: { id: del.databaseId } })}
          onClose={() => setDel(null)}
        />
      )}
    </>
  );
}
