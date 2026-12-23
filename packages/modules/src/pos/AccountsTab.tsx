import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxPosAccountDelete, FlxPosAccountTest, FlxPosAccounts, FlxPosMethods } from '@fluxwp/graphql/operations';
import { DataTable, Loading, PageActions, usePageHead, type DataTableColumn } from '@fluxwp/ui';
import { Button, DropdownMenuItem } from '@fluxwp/ui/reui';
import { FlaskConical, Landmark, LockKeyhole, Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog, EmptyBox, Note, RowMenu, StatusBadge } from '../parts';
import { AccountEditor } from './AccountEditor';
import { ProviderPicker, providerIcon } from './ProviderPicker';
import { Failed, msg, payloadError } from './components';
import type { Account, AccountsData, Provider, TabProps } from './types';

export function AccountsTab({ t, say }: TabProps) {
  usePageHead(undefined, t('Manage bank and payment provider connections.'));
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxPosAccounts, {});
  const [picking, setPicking] = useState(false);
  const [edit, setEdit] = useState<{ account: Account | null; provider: Provider } | null>(null);
  const [del, setDel] = useState<Account | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [tests, setTests] = useState<Record<string, { ok: boolean; text: string } | 'busy'>>({});
  const put = (accounts: Account[]) => {
    const old = qc.getQueryData<AccountsData>(flxQueryKey(scope, FlxPosAccounts, {}));
    if (old) qc.setQueryData<AccountsData>(flxQueryKey(scope, FlxPosAccounts, {}), { ...old, flxPosAccounts: accounts });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxPosMethods, {}) });
  };
  const remove = useFlxMutation(FlxPosAccountDelete, {
    onSuccess: (r) => {
      const p = r.flxPosAccountDelete;
      const error = payloadError(p, t);
      if (!p || error) return setDeleteError(error);
      put(p.accounts);
      setDel(null);
      say({ kind: 'ok', text: t('The POS account was deleted.') });
    },
    onError: (e) => setDeleteError(msg(e, t)),
  });
  const test = useFlxMutation(FlxPosAccountTest);
  const runTest = async (a: Account) => {
    setTests((current) => ({ ...current, [a.id]: 'busy' }));
    let result: { ok: boolean; text: string };
    try {
      const { flxPosAccountTest: response } = await test.mutateAsync({ input: { id: a.id } });
      const connection = response?.result;
      result = connection
        ? { ok: connection.ok, text: connection.message || (connection.ok ? t('Connection works.') : t('Connection failed.')) }
        : { ok: false, text: response?.errors[0]?.message || t('The action could not be completed.') };
    } catch (error) {
      result = { ok: false, text: msg(error, t) };
    }
    setTests((current) => ({ ...current, [a.id]: result }));
  };

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed t={t} error={q.error} />;
  const d = q.data;
  const prov = new Map(d.flxPosProviders.map((p) => [p.id, p]));

  const columns: DataTableColumn<Account>[] = [
    {
      id: 'account',
      label: t('POS account'),
      className: 'flxpt-block',
      render: (a) => {
        const Icon = providerIcon(prov.get(a.provider)?.group);
        const r = tests[a.id];
        return (
          <div className="flxpos-account">
            <Icon size={18} aria-hidden="true" />
            <div className="flxpt-cell">
              <strong>{a.name}</strong>
              <small>{a.providerName}</small>
              {r && r !== 'busy' && <Note kind={r.ok ? 'ok' : 'bad'}>{r.text}</Note>}
            </div>
          </div>
        );
      },
    },
    {
      id: 'status',
      label: t('Status'),
      minPreset: 'simple',
      render: (a) => {
        const p = prov.get(a.provider);
        const missing = a.creds.filter((c) => p?.fields.some((f) => f.key === c.key && f.secret) && !c.isSet).length;
        return (
          <span className="flxpt-row">
            <StatusBadge tone={a.enabled ? 'ok' : undefined}>{a.enabled ? t('on') : t('off')}</StatusBadge>
            <StatusBadge tone={a.test ? 'warn' : undefined}>{a.test ? t('test mode') : t('live')}</StatusBadge>
            {a.takesCard && <StatusBadge>{t('card form')}</StatusBadge>}
            {missing > 0 && <StatusBadge tone="bad">{t('%d keys missing', missing)}</StatusBadge>}
          </span>
        );
      },
    },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (a) => {
        const p = prov.get(a.provider);
        const r = tests[a.id];
        return (
          <div className="flxpt-row is-end">
            <Button type="button" variant="outline" size="sm" disabled={r === 'busy'} onClick={() => void runTest(a)}>
              <FlaskConical aria-hidden="true" />
              {r === 'busy' ? t('Testing…') : t('Test connection')}
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={!p} onClick={() => p && setEdit({ account: a, provider: p })}>
              <Pencil aria-hidden="true" />
              {t('Edit')}
            </Button>
            <RowMenu label={t('Actions')} name={a.name}>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => {
                  setDeleteError('');
                  setDel(a);
                }}
              >
                <Trash2 aria-hidden="true" />
                {t('Delete')}
              </DropdownMenuItem>
            </RowMenu>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageActions>
        <Button type="button" onClick={() => setPicking(true)}>
          <Plus aria-hidden="true" />
          {t('Add POS')}
        </Button>
      </PageActions>
      <DataTable<Account>
        id="flxpos-accounts"
        label={t('POS accounts')}
        rows={d.flxPosAccounts}
        rowId={(a) => a.id}
        columns={columns}
        features={['resizing', 'reordering']}
        status={
          d.flxPosAccounts.length === 0 ? (
            <EmptyBox
              icon={Landmark}
              title={t('No POS accounts')}
              body={t('No POS account yet. Pick your bank or payment institution and enter the keys it gave you.')}
            />
          ) : undefined
        }
      />
      <p className="flxpt-muted flxpos-keynote">
        <LockKeyhole size={16} aria-hidden="true" />
        {t('Keys are stored encrypted and never shown again; leave a key empty to keep the saved one. Try every account in test mode before going live.')}
      </p>
      {picking && (
        <ProviderPicker
          t={t}
          providers={d.flxPosProviders}
          onClose={() => setPicking(false)}
          onPick={(p) => {
            setPicking(false);
            setEdit({ account: null, provider: p });
          }}
        />
      )}
      {edit && (
        <AccountEditor
          t={t}
          account={edit.account}
          provider={edit.provider}
          settings={d.flxPosSettings}
          onClose={() => setEdit(null)}
          onSaved={(accounts, isNew) => {
            put(accounts);
            setEdit(null);
            say({ kind: 'ok', text: isNew ? t('The POS account was added. Test the connection before going live.') : t('Saved.') });
          }}
        />
      )}
      {del && (
        <ConfirmDialog
          title={t('Delete the POS account?')}
          text={t('%s will be deleted with its keys. Its transactions stay in the list.', del.name)}
          cancel={t('Cancel')}
          action={t('Delete')}
          icon={Trash2}
          busy={remove.isPending}
          error={deleteError}
          onConfirm={() => remove.mutate({ input: { id: del.id } })}
          onClose={() => setDel(null)}
        />
      )}
    </>
  );
}
