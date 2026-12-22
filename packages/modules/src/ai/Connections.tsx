// Flux AI › Connections: external MCP servers this site uses (add, change, sign in, test, per-tool permissions).
// Everything goes over the flxAiConnection* operations. Secrets are write-only:
// the form only shows whether one is saved, and an empty field keeps it.
import { useQueryClient } from '@tanstack/react-query';
import { Plug, Plus } from 'lucide-react';
import { useState } from 'react';
import {
  FlxAiConnectionDelete,
  FlxAiConnectionPermissions,
  FlxAiConnectionRefresh,
  FlxAiConnections,
  FlxAiConnectionSave,
  FlxAiConnectionSignIn,
  FlxAiConnectionSignOut,
} from '@fluxwp/graphql/operations';
import type { FlxAiConnectionFieldsFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Check, DataTable, Empty, Loading, PageActions, type DataTableColumn } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Button, Field, Input, SaveBar, Segmented, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { BackLink, ConfirmDialog, Failed, Lead, NoticeBar, Section, errText, firstError, useAi, useLeaveGuard, type AiT, type Notice } from './common';

type Conn = FlxAiConnectionFieldsFragment;
type Screen = { roles: ReadonlyArray<{ id: string; label: string }>; callbackUrl: string; connections: ReadonlyArray<Conn> };

/** The OAuth return and some links pass the screen and a message in the address. */
function fromUrl(t: AiT['t']): { edit: string | null; notice: Notice | null } {
  const p = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
  const edit = p.get('edit');
  const err = p.get('flxai_err');
  const ok = p.get('flxai_ok');
  const msgs: Record<string, string> = {
    saved: t('Saved.'),
    deleted: t('Connection deleted.'),
    refreshed: t('Tool list updated.'),
    connected: t("Signed in. The server's tools are listed below."),
    signedout: t('Signed out.'),
    needs_signin: t('Saved. Now sign in with "Connect".'),
  };
  let text = '';
  if (err) {
    try {
      text = decodeURIComponent(err);
    } catch {
      text = err;
    }
  }
  return { edit: edit || null, notice: err ? { kind: 'error', text } : ok && msgs[ok] ? { kind: 'success', text: msgs[ok] } : null };
}

export function Connections() {
  const { t } = useAi();
  const [init] = useState(() => fromUrl(t));
  const [view, setView] = useState<string | null>(init.edit); // null = list, 'new' = add form, else an id
  const [notice, setNotice] = useState<Notice | null>(init.notice);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAiConnections, {});
  const key = flxQueryKey(scope, FlxAiConnections, {});
  const upsert = (c: Conn | null | undefined) => {
    if (!c) return;
    qc.setQueryData(key, (old: { flxAiConnections: Screen } | undefined) => {
      if (!old) return old;
      const list = old.flxAiConnections.connections;
      const has = list.some((x) => x.id === c.id);
      return { flxAiConnections: { ...old.flxAiConnections, connections: has ? list.map((x) => (x.id === c.id ? c : x)) : [...list, c] } };
    });
  };
  const drop = (id: string) =>
    qc.setQueryData(key, (old: { flxAiConnections: Screen } | undefined) => (old ? { flxAiConnections: { ...old.flxAiConnections, connections: old.flxAiConnections.connections.filter((x) => x.id !== id) } } : old));

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const o = q.data.flxAiConnections;
  const conn = view && view !== 'new' ? o.connections.find((c) => c.id === view) : undefined;
  const common = { screen: o, notice, setNotice, upsert, drop, go: setView };
  return (
    <>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <Lead text={t('Connect external MCP servers (for example a CRM, a project tool or another site). Their tools become available in chat, scheduled tasks and agents. Only remote servers over HTTPS work here; local (stdio) servers need a computer that runs them.')} />
      {view === null ? (
        <List {...common} />
      ) : view === 'new' || conn ? (
        <Edit key={view} conn={conn} {...common} />
      ) : (
        <>
          <BackLink label={t('Connections')} onClick={() => setView(null)} />
          <Empty icon={<Plug size={22} aria-hidden="true" />} title={t('Connection not found.')} />
        </>
      )}
    </>
  );
}

interface Common {
  screen: Screen;
  notice: Notice | null;
  setNotice: (n: Notice | null) => void;
  upsert: (c: Conn | null | undefined) => void;
  drop: (id: string) => void;
  go: (v: string | null) => void;
}

function StatusBadge({ c }: { c: Conn }) {
  const { t } = useAi();
  if (c.status === 'off') return <Badge variant="secondary">{t('Off')}</Badge>;
  if (c.status === 'error')
    return (
      <Badge variant="destructive-light" title={c.error}>
        {t('Error')}
      </Badge>
    );
  if (c.status === 'signin') return <Badge variant="warning-light">{t('Sign-in needed')}</Badge>;
  return <Badge variant="success-light">{t('Connected')}</Badge>;
}

function authLabels(t: AiT['t']): Record<string, string> {
  return { none: t('None'), bearer: t('API key / token (Bearer)'), header: t('Custom header'), oauth: t('Sign in (OAuth 2.1)') };
}

function List({ screen, go }: Common) {
  const { t, num, lang } = useAi();
  const auth = authLabels(t);
  const columns: DataTableColumn<Conn>[] = [
    {
      id: 'name',
      label: t('Name'),
      minPreset: 'simple',
      render: (c) => (
        <div className="flxai-cell">
          <Button type="button" variant="link" size={null} className="flxai-title" onClick={() => go(c.id)}>
            {c.name}
          </Button>
          <small>
            <code>{c.prefix}</code> {c.scope === 'shared' ? t('Shared') : t('Personal')}
          </small>
        </div>
      ),
    },
    { id: 'address', label: t('Address'), render: (c) => <code className="flxai-break">{c.url}</code> },
    { id: 'signin', label: t('Sign-in'), render: (c) => auth[c.auth] ?? c.auth },
    { id: 'tools', label: t('Tools'), render: (c) => t('%1$s of %2$s', num(c.toolsOn), num(c.tools.length)) },
    {
      id: 'status',
      label: t('Status'),
      minPreset: 'simple',
      render: (c) => (
        <div className="flxai-cell">
          <StatusBadge c={c} />
          {c.checked && <small>{c.checked.label}</small>}
        </div>
      ),
    },
  ];
  return (
    <>
      <PageActions>
        <Button type="button" onClick={() => go('new')}>
          <Plus aria-hidden="true" /> {t('Add connection')}
        </Button>
      </PageActions>
      <DataTable<Conn>
        id="flxai-connections"
        label={t('MCP servers')}
        locale={lang}
        rows={screen.connections}
        rowId={(c) => c.id}
        columns={columns}
        features={['resizing', 'reordering']}
        status={screen.connections.length === 0 ? <Empty icon={<Plug size={22} aria-hidden="true" />} title={t('No connections yet.')} /> : undefined}
      />
    </>
  );
}

const formOf = (conn?: Conn) => ({
  name: conn?.name ?? '',
  url: conn?.url ?? '',
  auth: conn?.auth ?? 'none',
  header: conn?.header ?? '',
  secret: '',
  scope: conn?.scope ?? 'personal',
  roles: [...(conn?.roles ?? [])],
  enabled: conn?.enabled ?? true,
  clientId: conn?.clientId ?? '',
  clientSecret: '',
});

function Edit({ conn, screen, setNotice, upsert, drop, go }: Common & { conn?: Conn }) {
  const { t } = useAi();
  const [f, setF] = useState(() => formOf(conn));
  const dirty = JSON.stringify(f) !== JSON.stringify(formOf(conn));
  useLeaveGuard(dirty);
  const [fieldError, setFieldError] = useState<{ field: string; text: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const fail = (e: unknown) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) });
  const readonly = !!conn && !conn.editable;
  const done = (c: Conn | null | undefined, errors: ReadonlyArray<{ message: string; field?: string | null }> | undefined, ok: string) => {
    const e = firstError(errors);
    if (e) {
      setFieldError(e.field ? { field: e.field, text: e.text } : null);
      return setNotice({ kind: 'error', text: e.text });
    }
    setFieldError(null);
    upsert(c);
    if (c && c.error) setNotice({ kind: 'error', text: c.error });
    else setNotice({ kind: 'success', text: ok });
    return c;
  };
  const save = useFlxMutation(FlxAiConnectionSave, {
    onSuccess: (r) => {
      const c = done(r.flxAiConnectionSave?.connection, r.flxAiConnectionSave?.errors, t('Saved.'));
      if (!c) return;
      if (c.status === 'signin' && !c.error) setNotice({ kind: 'success', text: t('Saved. Now sign in with "Connect".') });
      setF(formOf(c));
      if (!conn) go(c.id);
    },
    onError: fail,
  });
  const refresh = useFlxMutation(FlxAiConnectionRefresh, { onSuccess: (r) => done(r.flxAiConnectionRefresh?.connection, r.flxAiConnectionRefresh?.errors, t('Tool list updated.')), onError: fail });
  const signOut = useFlxMutation(FlxAiConnectionSignOut, { onSuccess: (r) => done(r.flxAiConnectionSignOut?.connection, r.flxAiConnectionSignOut?.errors, t('Signed out.')), onError: fail });
  const signIn = useFlxMutation(FlxAiConnectionSignIn, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiConnectionSignIn?.errors);
      if (e) return setNotice({ kind: 'error', text: e.text });
      const url = r.flxAiConnectionSignIn?.url;
      if (url) window.location.href = url; // the provider's sign-in page; it returns to this screen
    },
    onError: fail,
  });
  const del = useFlxMutation(FlxAiConnectionDelete, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiConnectionDelete?.errors);
      setAsking(false);
      if (e) return setNotice({ kind: 'error', text: e.text });
      if (conn) drop(conn.id);
      setNotice({ kind: 'success', text: t('Connection deleted.') });
      go(null);
    },
    onError: fail,
  });
  const busy = save.isPending || refresh.isPending || signOut.isPending || signIn.isPending;
  const auth = authLabels(t);
  const submit = () =>
    save.mutate({
      input: {
        ...(conn ? { id: conn.id } : {}),
        name: f.name,
        url: f.url,
        auth: f.auth,
        header: f.header,
        secret: f.secret,
        scope: f.scope,
        roles: f.roles,
        enabled: f.enabled,
        clientId: f.clientId,
        clientSecret: f.clientSecret,
      },
    });

  const error = (field: string) => (fieldError?.field === field ? fieldError.text : undefined);

  return (
    <>
      <BackLink label={t('Connections')} onClick={() => go(null)} />
      <form
        noValidate
        className="flxai-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!readonly) submit();
        }}
      >
        <Section title={conn ? conn.name : t('Add connection')}>
          {readonly && (
            <Alert variant="warning" role="status">
              <AlertDescription>{t("This is another user's personal connection.")}</AlertDescription>
            </Alert>
          )}
          {conn && conn.serverName && <p className="flxai-note">{t('Server: %1$s %2$s · protocol %3$s', conn.serverName, conn.serverVersion, conn.serverProtocol)}</p>}
          <Field layout="row" label={t('Name')} error={error('name')}>
            <Input value={f.name} placeholder="Linear" disabled={readonly} onChange={(e) => set('name', e.target.value)} />
          </Field>
          <Field layout="row" label={t('Server address')} error={error('url')} help={t('The Streamable HTTP address the provider gives for MCP clients.')}>
            <Input type="url" value={f.url} placeholder="https://mcp.example.com/mcp" disabled={readonly} onChange={(e) => set('url', e.target.value)} />
          </Field>
          <Field layout="row" group label={t('Sign-in')}>
            {Object.entries(auth).map(([k, label]) => (
              <Check key={k} radio name="auth" checked={f.auth === k} disabled={readonly} onChange={() => set('auth', k)}>
                {label}
              </Check>
            ))}
          </Field>
          {f.auth === 'header' && (
            <Field layout="row" label={t('Header name')} error={error('header')}>
              <Input value={f.header} placeholder="X-API-Key" disabled={readonly} onChange={(e) => set('header', e.target.value)} />
            </Field>
          )}
          {(f.auth === 'bearer' || f.auth === 'header') && (
            <Field layout="row" label={t('Key / token')} error={error('secret')} help={t('Stored encrypted; never shown to the AI.')}>
              <Input type="password" autoComplete="off" value={f.secret} placeholder={conn?.hasSecret ? t('Saved (leave empty to keep)') : ''} disabled={readonly} onChange={(e) => set('secret', e.target.value)} />
            </Field>
          )}
          {f.auth === 'oauth' && (
            <Field layout="row" group label={t('OAuth client')} help={t('Leave empty: Flux AI registers itself automatically when the server allows it. Otherwise create an OAuth app at the provider with this redirect address:') + ' ' + screen.callbackUrl}>
              <Input value={f.clientId} placeholder={t('Client ID (optional)')} aria-label={t('Client ID (optional)')} disabled={readonly} onChange={(e) => set('clientId', e.target.value)} />
              <Input type="password" autoComplete="off" value={f.clientSecret} placeholder={conn?.hasClientSecret ? t('Saved (leave empty to keep)') : t('Client secret (optional)')} aria-label={t('Client secret (optional)')} disabled={readonly} onChange={(e) => set('clientSecret', e.target.value)} />
            </Field>
          )}
          <Field layout="row" group label={t('Who can use it')} help={t('Agents and scheduled tasks run as their owner, so they can use the connections that user can use.')}>
            <Check radio name="scope" checked={f.scope === 'personal'} disabled={readonly} onChange={() => set('scope', 'personal')}>
              {t('Only me (personal)')}
            </Check>
            <Check radio name="scope" checked={f.scope === 'shared'} disabled={readonly} onChange={() => set('scope', 'shared')}>
              {t('Shared: administrators and these roles')}
            </Check>
            {f.scope === 'shared' && (
              <div className="flxai-checks is-inset">
                {screen.roles.map((r) => (
                  <Check key={r.id} checked={f.roles.includes(r.id)} disabled={readonly} onChange={(v) => set('roles', v ? [...f.roles, r.id] : f.roles.filter((x) => x !== r.id))}>
                    {r.label}
                  </Check>
                ))}
              </div>
            )}
          </Field>
          <Field layout="row" group label={t('Active')}>
            <Check checked={f.enabled} disabled={readonly} onChange={(v) => set('enabled', v)}>
              {t("Offer this server's tools")}
            </Check>
          </Field>
          {!readonly && (
            <SaveBar label={t('Save')} busy={busy} dirty={dirty} dirtyLabel={t('Unsaved changes')}>
              {conn && conn.auth === 'oauth' && (
                <Button type="button" variant="outline" disabled={busy} onClick={() => signIn.mutate({ input: { id: conn.id } })}>
                  {conn.signedIn ? t('Sign in again') : t('Connect')}
                </Button>
              )}
              {conn && conn.auth === 'oauth' && conn.signedIn && (
                <Button type="button" variant="outline" disabled={busy} onClick={() => signOut.mutate({ input: { id: conn.id } })}>
                  {t('Sign out')}
                </Button>
              )}
              {conn && (
                <Button type="button" variant="outline" disabled={busy} onClick={() => refresh.mutate({ input: { id: conn.id } })}>
                  {t('Test and update tools')}
                </Button>
              )}
              {conn && (
                <Button type="button" variant="destructive" onClick={() => setAsking(true)}>
                  {t('Delete')}
                </Button>
              )}
            </SaveBar>
          )}
        </Section>
      </form>
      {conn && <ToolsCard conn={conn} readonly={readonly} upsert={upsert} setNotice={setNotice} />}
      {asking && conn && (
        <ConfirmDialog title={t('Delete')} text={t('Delete the connection "%s"? Its tools disappear from chats, tasks and agents.', conn.name)} action={t('Delete')} busy={del.isPending} onConfirm={() => del.mutate({ input: { id: conn.id } })} onClose={() => setAsking(false)} />
      )}
    </>
  );
}

function ToolsCard({ conn, readonly, upsert, setNotice }: { conn: Conn; readonly: boolean; upsert: Common['upsert']; setNotice: Common['setNotice'] }) {
  const { t } = useAi();
  const [perms, setPerms] = useState<Record<string, string>>(() => Object.fromEntries(conn.tools.map((x) => [x.name, x.permission])));
  const save = useFlxMutation(FlxAiConnectionPermissions, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiConnectionPermissions?.errors);
      if (e) return setNotice({ kind: 'error', text: e.text });
      upsert(r.flxAiConnectionPermissions?.connection);
      setNotice({ kind: 'success', text: t('Saved.') });
    },
    onError: (e) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  return (
    <Section title={t('Tools')}>
      {conn.error && (
        <Alert variant="warning" role="status">
          <AlertDescription>{conn.error}</AlertDescription>
        </Alert>
      )}
      {conn.tools.length === 0 ? (
        <p className="flxai-note">{t('No tools listed yet. Save the connection (and sign in) to load them.')}</p>
      ) : (
        <>
          <p className="flxai-note">{t('Allowed: runs without asking (only tools the server marks read-only). Ask first: shows an approval card. Off: never offered. Tools that change data always ask.')}</p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Tool')}</TableHead>
                <TableHead className="flxai-end">{t('Status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {conn.tools.map((x) => (
                <TableRow key={x.name}>
                  <TableCell>
                    <div className="flxai-cell">
                      <span className="flxai-row">
                        <strong>{x.title}</strong> <code>{x.toolName}</code>
                        {x.readonly ? <Badge variant="success-light">{t('Read-only')}</Badge> : x.destructive ? <Badge variant="destructive-light">{t('Destructive')}</Badge> : <Badge variant="warning-light">{t('Changes data')}</Badge>}
                      </span>
                      <small>{x.description.length > 220 ? x.description.slice(0, 220) + '…' : x.description}</small>
                    </div>
                  </TableCell>
                  <TableCell className="flxai-end">
                    <Segmented
                      size="sm"
                      value={perms[x.name] ?? 'ask'}
                      disabled={readonly}
                      onValueChange={(v) => setPerms((p) => ({ ...p, [x.name]: v }))}
                      options={[
                        { value: 'allow', label: t('Allowed'), disabled: !x.readonly },
                        { value: 'ask', label: t('Ask first') },
                        { value: 'off', label: t('Off') },
                      ]}
                      aria-label={x.title}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!readonly && (
            <div>
              <Button type="button" disabled={save.isPending} onClick={() => save.mutate({ input: { id: conn.id, permissions: conn.tools.map((x) => ({ tool: x.name, permission: perms[x.name] ?? 'ask' })) } })}>
                {t('Save permissions')}
              </Button>
            </div>
          )}
        </>
      )}
    </Section>
  );
}
