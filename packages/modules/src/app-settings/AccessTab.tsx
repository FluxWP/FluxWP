// "All access" (administrators: every device, session and key) and "App access" (own devices, sessions, API keys,
// desktop app download). One component, `all` picks the scope.
import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAppAccess, FlxAppAccessRevoke, FlxAppDeviceRevoke, FlxAppKeyCreate } from '@fluxwp/graphql/operations';
import type { FlxAppAccessQuery } from '@fluxwp/graphql/types';
import { Loading, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Section } from '../panelParts';
import { Lead, List, LoadError, payloadError, Secret, useScreen } from './common';

type Access = FlxAppAccessQuery['flxAppAccess'];
type Row = Access['rows'][number];
type Device = Access['devices'][number];

export function AccessTab({ all }: { all: boolean }) {
  const { t, told, fail, ask, when } = useScreen();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const vars = { all };
  const q = useFlxQuery(FlxAppAccess, vars);
  const [name, setName] = useState('');
  const [days, setDays] = useState('0');
  const [shown, setShown] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAppAccess) });

  const create = useFlxMutation(FlxAppKeyCreate, {
    onSuccess: (r) => {
      const p = r.flxAppKeyCreate;
      const err = payloadError(p?.errors);
      if (!p?.key || err) return fail(err ? new Error(err) : null);
      setName('');
      setShown(p.key);
      void refresh();
    },
    onError: fail,
  });
  const revoke = useFlxMutation(FlxAppAccessRevoke, {
    onSuccess: (r) => (payloadError(r.flxAppAccessRevoke?.errors) ? fail(null) : (void refresh(), told(t('Removed.')))),
    onError: fail,
  });
  const signOut = useFlxMutation(FlxAppDeviceRevoke, {
    onSuccess: (r) => (payloadError(r.flxAppDeviceRevoke?.errors) ? fail(null) : (void refresh(), told(t('Removed.')))),
    onError: fail,
  });

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <LoadError error={q.error} />;
  const d = q.data.flxAppAccess;
  const sessions = d.rows.filter((r) => r.kind === 'SESSION');
  const keys = d.rows.filter((r) => r.kind === 'KEY');
  const win = typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) create.mutate({ input: { name: name.trim(), days: Number.parseInt(days, 10) || 0 } });
  };

  const tokenColumns: DataTableColumn<Row>[] = [
    {
      id: 'name',
      label: t('Name'),
      minPreset: 'simple',
      render: (r) => (
        <span className="flxas-name">
          <strong>{r.name}</strong>
          {r.kind === 'KEY' && <span className="flxpp-code">{'flxak_…' + r.hint}</span>}
        </span>
      ),
    },
    ...(all ? [{ id: 'user', label: t('User'), minPreset: 'simple' as const, render: (r: Row) => r.user }] : []),
    { id: 'type', label: t('Type'), render: (r) => (r.kind === 'KEY' ? t('API key') : t('App session')) },
    { id: 'created', label: t('Created'), render: (r) => when(r.created) },
    {
      id: 'used',
      label: t('Last used'),
      minPreset: 'simple',
      render: (r) => (
        <span className="flxas-name">
          {when(r.lastUsed)}
          {r.lastIp && <span className="flxpp-note">{r.lastIp}</span>}
        </span>
      ),
    },
    { id: 'expires', label: t('Expires'), render: (r) => (r.expires ? when(r.expires) : t('Never')) },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      minPreset: 'simple',
      className: 'flxas-col-end',
      render: (r) => (
        <Button type="button" variant="outline" size="sm" onClick={() => ask({ text: t('Remove this access?'), action: t('Remove'), run: () => revoke.mutate({ input: { id: r.id } }) })}>
          {t('Remove')}
        </Button>
      ),
    },
  ];
  const deviceColumns: DataTableColumn<Device>[] = [
    {
      id: 'device',
      label: t('Device'),
      minPreset: 'simple',
      render: (v) => (
        <span className="flxas-name">
          <strong>{v.name}</strong>
          <span className="flxpp-note">{v.platform}</span>
        </span>
      ),
    },
    ...(all ? [{ id: 'user', label: t('User'), minPreset: 'simple' as const, render: (v: Device) => v.user }] : []),
    {
      id: 'app',
      label: t('Application'),
      render: (v) => (
        <span className="flxpp-row">
          {v.app}
          {v.brand && <span className="flxpp-code">{v.brand}</span>}
        </span>
      ),
    },
    { id: 'push', label: t('Notifications'), render: (v) => <Badge variant={v.push ? 'success-light' : 'secondary'}>{v.push ? t('On') : t('Off')}</Badge> },
    { id: 'seen', label: t('Last seen'), minPreset: 'simple', render: (v) => v.lastSeenAgo },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      minPreset: 'simple',
      className: 'flxas-col-end',
      render: (v) => (
        <Button type="button" variant="outline" size="sm" onClick={() => ask({ text: t('Sign this device out?'), action: t('Sign out'), run: () => signOut.mutate({ input: { id: v.id } }) })}>
          {t('Sign out')}
        </Button>
      ),
    },
  ];
  const tokens = (id: string, title: string, rows: Row[]) => <List<Row> id={id} title={title} rows={rows} rowId={(r) => String(r.id)} columns={tokenColumns} empty={t('Nothing here yet.')} />;
  const devices = (title: string) => <List<Device> id={all ? 'flxas-all-devices' : 'flxas-devices'} title={title} rows={d.devices} rowId={(v) => String(v.id)} columns={deviceColumns} empty={t('No device is signed in to the app.')} />;

  if (all)
    return (
      <>
        {devices(t('Devices'))}
        {tokens('flxas-all-access', t('Sessions and keys'), d.rows)}
      </>
    );

  return (
    <>
      {shown && <Secret title={t('Copy it now; it will not be shown again.')} value={shown} onClose={() => setShown(null)} />}
      <Lead>
        {t('In the Flux Desktop app, press "Sign in": you sign in to this site in the browser and approve; the app then works with your permissions. For other tools (MCP clients, scripts) you can create a personal API key.')}
      </Lead>
      <Section title={t('Desktop app')}>
        <p>{t('Use the panel as a separate app on your Mac or Windows computer. New versions install themselves.')}</p>
        <div className="flxpp-row">
          {[
            { os: 'macos', label: t('Download for macOS'), url: d.downloads.macos, primary: !win },
            { os: 'windows', label: t('Download for Windows'), url: d.downloads.windows, primary: win },
          ]
            .sort((a, b) => Number(b.primary) - Number(a.primary))
            .map((b) => (
              <Button key={b.os} asChild variant={b.primary ? 'default' : 'outline'}>
                <a href={b.url}>{b.label}</a>
              </Button>
            ))}
        </div>
        <p className="flxpp-note">
          {t('macOS 11 or later (Apple Silicon and Intel). Windows 10 and 11 (64-bit).')} <a href={d.downloads.windowsMsi}>{t('Windows MSI package (managed deployment)')}</a>
        </p>
      </Section>
      {devices(t('My devices'))}
      {tokens('flxas-sessions', t('Connected apps'), sessions)}
      {tokens('flxas-keys', t('API keys'), keys)}
      {d.canCreateKeys && (
        <form onSubmit={submit}>
          <Section title={t('Create key')}>
            <div className="flxas-fields">
              <Field label={t('Name')}>
                <Input required maxLength={100} placeholder={t('e.g. Claude MCP')} value={name} onChange={(e) => setName(e.currentTarget.value)} />
              </Field>
              <Field label={t('Valid for')}>
                <SelectField value={days} onValueChange={setDays}>
                  <SelectOption value="0">{t('Never')}</SelectOption>
                  {[30, 90, 365].map((n) => (
                    <SelectOption key={n} value={n}>
                      {t('%d days', n)}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
            </div>
            <div className="flxpp-row">
              <Button type="submit" disabled={create.isPending}>
                {t('Create key')}
              </Button>
            </div>
            <p className="flxpp-note">{t('Usage: send Authorization: Bearer flxak_… to any REST endpoint and MCP (/wp-json/flx-mcp/v1/mcp). The key acts with your permissions.')}</p>
          </Section>
        </form>
      )}
    </>
  );
}
