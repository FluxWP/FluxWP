// Application › OAuth clients: list, add (with an optional client secret shown once), delete, connection details.
import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAppAdminClientCreate, FlxAppAdminClientDelete, FlxAppAdminClients } from '@fluxwp/graphql/operations';
import type { FlxAppAdminClientsQuery } from '@fluxwp/graphql/types';
import { Check, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Field, Input, Textarea } from '@fluxwp/ui/reui';
import { Section } from '../panelParts';
import { List, LoadError, Meta, payloadError, Secret, useScreen } from './common';

type Client = FlxAppAdminClientsQuery['flxAppAdminClients']['clients'][number];

export function ClientsTab() {
  const { t, told, fail, ask } = useScreen();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAppAdminClients, {});
  const [name, setName] = useState('');
  const [uris, setUris] = useState('');
  const [secretOn, setSecretOn] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAppAdminClients) });

  const create = useFlxMutation(FlxAppAdminClientCreate, {
    onSuccess: (r) => {
      const p = r.flxAppAdminClientCreate;
      const err = payloadError(p?.errors);
      if (!p || err) return fail(err ? new Error(err) : null);
      setName('');
      setUris('');
      setSecretOn(false);
      setShown(p.secret && p.client ? p.client.id + '\n' + p.secret : null);
      void refresh();
      told(t('Saved.'));
    },
    onError: fail,
  });
  const remove = useFlxMutation(FlxAppAdminClientDelete, {
    onSuccess: (r) => {
      const err = payloadError(r.flxAppAdminClientDelete?.errors);
      if (err || !r.flxAppAdminClientDelete?.ok) return fail(err ? new Error(err) : null);
      void refresh();
      told(t('Saved.'));
    },
    onError: fail,
  });

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <LoadError error={q.error} />;
  const d = q.data.flxAppAdminClients;
  const kindLabel = (k: string, secret: boolean) => {
    const base = k === 'BUILTIN' ? t('Built-in') : k === 'DYNAMIC' ? t('Self-registered (MCP)') : t('Added manually');
    return secret ? base + ' · ' + t('with secret') : base;
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate({ input: { name: name.trim(), redirectUris: uris.split(/[\r\n]+/).map((u) => u.trim()).filter(Boolean), confidential: secretOn } });
  };

  const columns: DataTableColumn<Client>[] = [
    { id: 'name', label: t('Application'), minPreset: 'simple', render: (c) => <strong>{c.name}</strong> },
    { id: 'client', label: 'client_id', minPreset: 'simple', render: (c) => <span className="flxpp-code">{c.id}</span> },
    {
      id: 'uris',
      label: t('Redirect URIs'),
      className: 'flxas-col-uris',
      render: (c) => (
        <span className="flxas-uris">
          {c.redirectUris.map((u) => (
            <span key={u}>{u}</span>
          ))}
        </span>
      ),
    },
    { id: 'kind', label: t('Type'), render: (c) => kindLabel(c.kind, c.hasSecret) },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      minPreset: 'simple',
      className: 'flxas-col-end',
      render: (c) =>
        c.kind !== 'BUILTIN' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => ask({ text: t('Delete the application and all of its sessions?'), action: t('Delete'), run: () => remove.mutate({ input: { id: c.id } }) })}
          >
            {t('Delete')}
          </Button>
        ),
    },
  ];

  return (
    <>
      {shown && <Secret title={t('Copy it now; it will not be shown again.')} value={shown} onClose={() => setShown(null)} />}
      <List<Client> id="flxas-clients" title={t('OAuth clients')} rows={d.clients} rowId={(c) => c.id} columns={columns} empty={t('Nothing here yet.')} />

      <form onSubmit={submit}>
        <Section title={t('Add application')}>
          <Field layout="row" id="flxas-cn" label={t('Name')}>
            <Input required maxLength={80} value={name} onChange={(e) => setName(e.currentTarget.value)} />
          </Field>
          <Field layout="row" id="flxas-cu" label={t('Redirect URIs (one per line)')}>
            <Textarea rows={3} required className="flxpp-mono" placeholder="https://ornek.com/oauth/callback" value={uris} onChange={(e) => setUris(e.currentTarget.value)} />
          </Field>
          <Check checked={secretOn} onChange={setSecretOn}>
            {t('Generate a client secret (for server-side apps; not needed for desktop/mobile)')}
          </Check>
          <div className="flxpp-row">
            <Button type="submit" disabled={create.isPending}>
              {t('Add')}
            </Button>
          </div>
        </Section>
      </form>

      <Section title={t('Connection details')}>
        <Meta rows={d.connection.map((c): [string, string[]] => [c.key, [c.label]])} />
      </Section>
    </>
  );
}
