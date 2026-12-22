// Flux AI › MCP: switch the server and OAuth, create and revoke keys (shown once), connect an assistant, recent activity.
// Everything goes over the flxAiMcp* operations.
import { useQueryClient } from '@tanstack/react-query';
import { Copy, X } from 'lucide-react';
import { useState } from 'react';
import { FlxAiMcp, FlxAiMcpKeyCreate, FlxAiMcpKeyRevoke, FlxAiMcpServerUpdate } from '@fluxwp/graphql/operations';
import type { FlxAiMcpOverviewFieldsFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Check, Loading } from '@fluxwp/ui';
import { Alert, AlertAction, AlertDescription, AlertTitle, Badge, Button, Field, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { ConfirmDialog, Failed, Lead, NoticeBar, Section, errText, firstError, useAi, useLeaveGuard, type Notice } from './common';

type Overview = FlxAiMcpOverviewFieldsFragment;
type Key = Overview['keys'][number];

export function Mcp() {
  const { t, tn, num } = useAi();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const host = useHost();
  const adminUrl = host.adminUrl ?? '';
  const q = useFlxQuery(FlxAiMcp, {});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [draft, setDraft] = useState<{ enabled: boolean; oauth: boolean } | null>(null);
  const [name, setName] = useState('');
  const [limit, setLimit] = useState<string[]>([]);
  const [fresh, setFresh] = useState('');
  const [asking, setAsking] = useState<Key | null>(null);
  const put = (o: Overview | null | undefined) => {
    if (o) qc.setQueryData(flxQueryKey(scope, FlxAiMcp, {}), { flxAiMcp: o });
  };
  const fail = (e: unknown) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) });
  const toggle = useFlxMutation(FlxAiMcpServerUpdate, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiMcpServerUpdate?.errors);
      if (e) return setNotice({ kind: 'error', text: e.text });
      put(r.flxAiMcpServerUpdate?.overview);
      setDraft(null);
      setNotice({ kind: 'success', text: t('Saved.') });
    },
    onError: fail,
  });
  const create = useFlxMutation(FlxAiMcpKeyCreate, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiMcpKeyCreate?.errors);
      if (e) return setNotice({ kind: 'error', text: e.text });
      put(r.flxAiMcpKeyCreate?.overview);
      setFresh(r.flxAiMcpKeyCreate?.key ?? '');
      setName('');
      setLimit([]);
      setNotice(null);
    },
    onError: fail,
  });
  const revoke = useFlxMutation(FlxAiMcpKeyRevoke, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiMcpKeyRevoke?.errors);
      setAsking(null);
      if (e) return setNotice({ kind: 'error', text: e.text });
      put(r.flxAiMcpKeyRevoke?.overview);
      setNotice({ kind: 'success', text: t('Key revoked.') });
    },
    onError: fail,
  });

  const server = q.data?.flxAiMcp.server;
  const dirty = !!draft && !!server && (draft.enabled !== server.enabled || draft.oauth !== server.oauth);
  useLeaveGuard(dirty);

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const o = q.data.flxAiMcp;
  const s = o.server;
  const cur = draft ?? { enabled: s.enabled, oauth: s.oauth };
  const slug = (() => {
    // Same server name as the classic screen: the site name as a slug (my-wordpress-website), else the host name.
    const byName = (host.siteName ?? '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
    if (byName) return byName;
    try {
      return new URL(s.url).hostname.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'fluxwp';
    } catch {
      return 'fluxwp';
    }
  })();
  const keyShow = fresh || t('YOUR_KEY');
  const json = JSON.stringify({ mcpServers: { [slug]: { command: 'npx', args: ['-y', 'mcp-remote', s.url, '--header', 'Authorization:Bearer ' + keyShow] } } }, null, 4);
  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).then(() => setNotice({ kind: 'success', text: t('Copied.') }));
  };
  const pick = (n: string, on: boolean) => setLimit((l) => (on ? [...l, n] : l.filter((x) => x !== n)));

  const code = (text: string) => (
    <div className="flxai-code">
      <pre>{text}</pre>
      <Button type="button" variant="ghost" size="icon-xs" title={t('Copy')} aria-label={t('Copy')} onClick={() => copy(text)}>
        <Copy aria-hidden="true" />
      </Button>
    </div>
  );

  return (
    <>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <Lead text={t('AI assistants such as Claude connect to this site over MCP (Model Context Protocol). Tools come from the installed FluxWP plugins (SEO, CRM, Mail, Speed…); Flux AI chat uses the same tools.')} />
      {s.legacy && (
        <Alert variant="warning" role="status" className="flxai-notice">
          <AlertDescription>{t('An old Flux SEO version is running its own MCP server. Update Flux SEO; keys and the setting move here automatically.')}</AlertDescription>
        </Alert>
      )}
      <Section title={t('1. Server')}>
        <Check checked={cur.enabled} onChange={(v) => setDraft({ ...cur, enabled: v })}>
          {t('MCP server enabled')}
        </Check>
        <Check checked={cur.oauth} onChange={(v) => setDraft({ ...cur, oauth: v })}>
          {t('Sign in with OAuth: assistants connect with only the URL; the user signs in to WordPress and approves each connection')}
        </Check>
        <div>
          <Button type="button" disabled={!dirty || toggle.isPending} onClick={() => toggle.mutate({ input: cur })}>
            {t('Save')}
          </Button>
        </div>
        <p className="flxai-text">
          {t('Server URL')}: <code>{s.url}</code> <Badge variant={s.enabled ? 'success-light' : 'secondary'}>{s.enabled ? t('on') : t('off')}</Badge> {s.oauthActive && <Badge variant="success-light">OAuth</Badge>}
        </p>
        {s.restUrl !== s.url && (
          <p className="flxai-note">
            {t('The same server also answers at:')} <code>{s.restUrl}</code>
          </p>
        )}
        <p className="flxai-note">
          {tn('%s tool is registered.', '%s tools are registered.', s.toolCount, num(s.toolCount))} <a href={`${adminUrl}admin.php?page=flx-ai-tools`}>{t('Tools')}</a>
        </p>
      </Section>

      <Section title={t('2. Connections and keys')}>
        <p className="flxai-note">{t('The assistant works with the permissions of the user who created the key. New content is created as a draft; deleting only moves to trash.')}</p>
        <p className="flxai-note">
          {t('Who can connect: users with the flxai_mcp capability. Roles that can edit posts have it by default, and administrators always do.')} {s.rolesUrl && <a href={s.rolesUrl}>{t('Roles and access')}</a>}
        </p>
        {fresh && (
          <Alert variant="success" role="status">
            <AlertTitle>{t('New key (shown only now, copy it):')}</AlertTitle>
            <AlertDescription>
              <code className="flxai-key">{fresh}</code>
            </AlertDescription>
            <AlertAction>
              <Button type="button" variant="outline" size="xs" onClick={() => copy(fresh)}>
                {t('Copy')}
              </Button>
              <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Close')} onClick={() => setFresh('')}>
                <X aria-hidden="true" />
              </Button>
            </AlertAction>
          </Alert>
        )}
        <Field label={t('Name')}>
          <Input className="flxai-medium" value={name} maxLength={80} placeholder={t('e.g. Claude – Alex')} onChange={(e) => setName(e.target.value)} />
        </Field>
        <details className="flxai-details">
          <summary>{t('Limit tools (optional)')}</summary>
          <p className="flxai-note">{t("If none is selected the key works with all of the user's permissions. If some are selected it only sees and runs those tools (e.g. only order_summary for a TV order board).")}</p>
          <div className="flxai-choices">
            {o.choices.map((c) => (
              <Check key={c.name} checked={limit.includes(c.name)} onChange={(v) => pick(c.name, v)}>
                <code>{c.name}</code> {c.title} {c.readonly && <Badge variant="secondary">{t('reads')}</Badge>}
              </Check>
            ))}
          </div>
        </details>
        <div>
          <Button type="button" variant="outline" disabled={create.isPending} onClick={() => create.mutate({ input: { name, tools: limit } })}>
            {t('Create new key')}
          </Button>
        </div>
        {o.keys.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Name')}</TableHead>
                <TableHead>{t('User')}</TableHead>
                <TableHead>{t('Tools')}</TableHead>
                <TableHead>{t('Created')}</TableHead>
                <TableHead>{t('Last used')}</TableHead>
                <TableHead>{t('Actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {o.keys.map((k) => (
                <TableRow key={k.id}>
                  <TableCell>
                    {k.name} {k.type === 'oauth' ? <Badge variant="secondary">OAuth</Badge> : <code>…{k.hint}</code>}
                  </TableCell>
                  <TableCell>
                    {k.userLogin || '?'} {!k.canUse && <Badge variant="destructive-light">{t('No MCP access')}</Badge>}
                  </TableCell>
                  <TableCell>{k.tools.length ? <code>{k.tools.join(', ')}</code> : t('All')}</TableCell>
                  <TableCell>{k.created.label}</TableCell>
                  <TableCell>{k.lastUsed?.label ?? '—'}</TableCell>
                  <TableCell>
                    <Button type="button" variant="destructive" size="xs" onClick={() => setAsking(k)}>
                      {t('Revoke')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      <Section title={t('3. Connect an assistant')}>
        {s.oauthActive && (
          <>
            <p className="flxai-text">
              <strong>Claude.ai, Claude Desktop, ChatGPT, Cursor, VS Code</strong> — {t('add a custom connector / MCP server with only this URL. You will sign in to WordPress and approve; no key needed:')}
            </p>
            {code(s.url)}
            <p className="flxai-note">{t('With a key instead (clients without OAuth, devices, scripts):')}</p>
          </>
        )}
        <p className="flxai-text">
          <strong>Claude Desktop / Cursor</strong> (claude_desktop_config.json › mcpServers):
        </p>
        {code(json)}
        <p className="flxai-text">
          <strong>Claude Code</strong>:
        </p>
        {code(`claude mcp add --transport http ${slug} ${s.url} --header "Authorization: Bearer ${keyShow}"`)}
        <p className="flxai-text">
          <strong>{t('Other clients')}</strong> — {t('Send the key in the Authorization: Bearer header, or in the X-MCP-Key header. Do not put the key in the URL.')}
        </p>
        {code('Authorization: Bearer ' + keyShow)}
        <p className="flxai-note">{t('On Apache or LiteSpeed, if you see "Invalid key", add SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1 to .htaccess.')}</p>
      </Section>

      {o.log.length > 0 && (
        <Section title={t('Recent activity')}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Time')}</TableHead>
                <TableHead>{t('User')}</TableHead>
                <TableHead>{t('Tool')}</TableHead>
                <TableHead>{t('Target')}</TableHead>
                <TableHead>{t('Result')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {o.log.map((l, i) => (
                <TableRow key={i}>
                  <TableCell>{l.time.label}</TableCell>
                  <TableCell>{l.userLogin || '?'}</TableCell>
                  <TableCell>
                    <code>{l.tool}</code>
                  </TableCell>
                  <TableCell>{l.target}</TableCell>
                  <TableCell>
                    <Badge variant={l.ok ? 'success-light' : 'destructive-light'}>{l.ok ? '✓' : '✗'}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>
      )}

      {asking && <ConfirmDialog title={t('Revoke')} text={t('Revoke "%s"? Assistants using it stop working.', asking.name)} action={t('Revoke')} busy={revoke.isPending} onConfirm={() => revoke.mutate({ input: { id: asking.id } })} onClose={() => setAsking(null)} />}
    </>
  );
}
