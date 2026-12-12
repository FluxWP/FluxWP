// CRM › Settings: sync, sources, roles, scoring, AI & MCP, recent AI changes.
import { Alert, Badge, Button, Input, Label, NativeSelect, NativeSelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmChatCleanup, FlxCrmChatCleanupRun, FlxCrmScoreRun, FlxCrmSettings, FlxCrmSettingsSave, FlxCrmSyncStep } from '@fluxwp/graphql/operations';
import type { FlxCrmSettingsQuery } from '@fluxwp/graphql/types';
import { Loading } from '@fluxwp/ui';
import { Modal, badgeTone, Card, Head, errText, useCrm } from './ui';
import { runSync } from './sync';

type S = FlxCrmSettingsQuery['flxCrmSettings'];
interface Draft {
  aiTools: boolean;
  aiWrite: boolean;
  aiDestructive: boolean;
  riskThreshold: string;
  activeDays: string;
  baseCurrency: string;
  sources: Record<string, { enabled: boolean; role: string }>;
  roles: Record<string, { label: string; color: string; del: boolean }>;
  newLabel: string;
  newColor: string;
}
const draftOf = (s: S): Draft => ({
  aiTools: s.aiTools,
  aiWrite: s.aiWrite,
  aiDestructive: s.aiDestructive,
  riskThreshold: String(s.riskThreshold),
  activeDays: String(s.activeDays),
  baseCurrency: s.baseCurrency ?? '',
  sources: Object.fromEntries(s.sources.map((x) => [x.key, { enabled: x.enabled, role: x.role ?? '' }])),
  roles: Object.fromEntries(s.roles.map((r) => [r.key, { label: r.label, color: r.color, del: false }])),
  newLabel: '',
  newColor: '#64748b',
});

export function Settings() {
  const crm = useCrm();
  const { t, num, can } = crm;
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxCrmSettings, {});
  const save = useFlxMutation(FlxCrmSettingsSave);
  const sync = useFlxMutation(FlxCrmSyncStep);
  const score = useFlxMutation(FlxCrmScoreRun);
  const [d, setD] = useState<Draft | null>(null);
  const [progress, setProgress] = useState('');
  const [clean, setClean] = useState<{ contacts: boolean; events: boolean } | null>(null);
  const cleanQ = useFlxQuery(FlxCrmChatCleanup, {});
  const cleanRun = useFlxMutation(FlxCrmChatCleanupRun);
  useEffect(() => {
    if (q.data) setD(draftOf(q.data.flxCrmSettings));
  }, [q.data]);

  if (!can) return <Alert variant="destructive" className="flxcrm-notice is-bad">{t('You are not allowed to do this.')}</Alert>;
  if (q.isLoading || !d) return <Loading />;
  if (!q.data) return <Alert variant="destructive" className="flxcrm-notice is-bad">{q.error?.message}</Alert>;
  const s = q.data.flxCrmSettings;
  const ai = q.data.flxCrmAi;
  const busy = progress !== '' || save.isPending;
  const reload = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCrmSettings) });
    void qc.invalidateQueries({ queryKey: [scope, 'gql'] });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const r = (await save.mutateAsync({
        input: {
          aiTools: d.aiTools,
          aiWrite: d.aiWrite,
          aiDestructive: d.aiDestructive,
          riskThreshold: Number.parseInt(d.riskThreshold, 10) || 70,
          activeDays: Number.parseInt(d.activeDays, 10) || 90,
          baseCurrency: d.baseCurrency,
          sources: Object.entries(d.sources).map(([key, v]) => ({ key, enabled: v.enabled, role: v.role })),
          roles: Object.entries(d.roles).map(([key, v]) => ({ key, label: v.label, color: v.color, delete: v.del })),
          newRole: d.newLabel.trim() ? { label: d.newLabel.trim(), color: d.newColor } : null,
        },
      })).flxCrmSettingsSave;
      if (!r?.settings) throw new Error(errText(r?.errors));
      crm.tell('ok', t('Settings saved.'));
      crm.reloadShell();
      reload();
    } catch (err) {
      crm.fail(err);
    }
  };
  const syncAll = async () => {
    try {
      await runSync((step, page) => sync.mutateAsync({ input: { step, page } }).then((r) => r.flxCrmSyncStep), setProgress, t);
      crm.tell('ok', t('Past data synced.'));
    } catch (e) {
      crm.fail(e);
    } finally {
      setProgress('');
      reload();
    }
  };
  const recalc = async () => {
    try {
      let done = false;
      for (let i = 0; !done && i < 200; i++) {
        const r = (await score.mutateAsync({ input: {} })).flxCrmScoreRun;
        if (!r || r.errors.length) throw new Error(errText(r?.errors));
        done = r.result?.done ?? true;
        setProgress(t('Scoring: %s of %s', num(r.result?.scored ?? 0), num(r.result?.total ?? 0)));
      }
      crm.tell('ok', t('Scores recalculated.'));
    } catch (e) {
      crm.fail(e);
    } finally {
      setProgress('');
      reload();
    }
  };
  const set = (p: Partial<Draft>) => setD({ ...d, ...p });
  const pre = cleanQ.data?.flxCrmChatCleanup;
  const cleanNow = async () => {
    if (!clean) return;
    const want = clean;
    setClean(null);
    let people = 0;
    let rows = 0;
    try {
      for (let i = 0; i < 500; i++) {
        const r = (await cleanRun.mutateAsync({ input: { contacts: want.contacts, messageEvents: want.events } })).flxCrmChatCleanupRun;
        if (!r?.result) throw new Error(errText(r?.errors));
        people += r.result.contactsDeleted;
        rows += r.result.eventsDeleted;
        setProgress(t('Cleaning up: %1$s contacts, %2$s messages removed', num(people), num(rows)));
        if (r.result.left <= 0 || (r.result.contactsDeleted === 0 && r.result.eventsDeleted === 0)) break;
      }
      crm.tell('ok', t('Clean-up done: %1$s contacts and %2$s timeline messages removed.', num(people), num(rows)));
    } catch (e) {
      crm.fail(e);
    } finally {
      setProgress('');
      void cleanQ.refetch();
      reload();
    }
  };

  return (
    <>
      <Head title={t('CRM settings')} lead={t('Where contacts come from, which role they get and how scoring works.')} />
      <Card title={t('Sync')} icon="refresh" aside={<span className="flxcrm-muted">{s.syncedAt ? t('Last full sync: %s', s.syncedAt.label) : t('Not synced yet')}</span>}>
        <p>{t('New donations, orders, forms and chats are linked to contacts straight away. Sync everything to import past records, or to relink after switching a source on or off. Existing contacts and notes are kept, and nothing is added twice.')}</p>
        <p>
          <Button type="button" disabled={busy} onClick={() => void syncAll()}>
            {t('Sync everything')}
          </Button>{' '}
          <Button variant="outline" type="button" disabled={busy} onClick={() => void recalc()}>
            {t('Recalculate scores')}
          </Button>
        </p>
        {progress && (
          <p className="flxcrm-progress" role="status">
            {progress}
          </p>
        )}
      </Card>

      <form onSubmit={(e) => void submit(e)}>
        <Card title={t('Sources')} icon="link">
          <Table className="flxcrm-table flxcrm-table--settings">
            <TableHeader>
              <TableRow>
                <TableHead>{t('Source')}</TableHead>
                <TableHead>{t('On')}</TableHead>
                <TableHead>{t('Role for new contacts')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {s.sources.map((x) => (
                <TableRow key={x.key}>
                  <TableCell data-label={t('Source')}>
                    <strong>{x.label}</strong> {!x.installed && <Badge variant="secondary" radius="full" className="flxcrm-badge">{t('not installed')}</Badge>}
                    <br />
                    <small className="flxcrm-muted">{x.description}</small>
                  </TableCell>
                  <TableCell data-label={t('On')}>
                    <Label className="flxcrm-switch">
                      <input type="checkbox" aria-label={x.label} checked={d.sources[x.key]?.enabled ?? false} onChange={(e) => set({ sources: { ...d.sources, [x.key]: { enabled: e.currentTarget.checked, role: d.sources[x.key]?.role ?? '' } } })} />
                    </Label>
                  </TableCell>
                  <TableCell data-label={t('Role')}>
                    {x.hasRole ? (
                      <NativeSelect aria-label={x.label + ' · ' + t('Role')} value={d.sources[x.key]?.role ?? ''} onChange={(e) => set({ sources: { ...d.sources, [x.key]: { enabled: d.sources[x.key]?.enabled ?? false, role: e.currentTarget.value } } })}>
                        <NativeSelectOption value="">{t('— no role —')}</NativeSelectOption>
                        {s.roles.map((r) => (
                          <NativeSelectOption key={r.key} value={r.key}>
                            {r.label}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    ) : (
                      <span className="flxcrm-muted">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="flxcrm-muted">{t('WhatsApp chats become contacts only for connections with "Import contacts to CRM" switched on (Flux Mail › Connections, off by default). Chat messages are never copied here: a contact card reads them from Flux Chat by phone number.')}</p>
          <p className="flxcrm-muted">{t('The role is given once a payment completes (donor, customer). The "Lead" role drops off by itself when the contact gets another role.')}</p>
        </Card>

        <Card title={t('Roles')} icon="badge">
          <p className="flxcrm-muted">{t("The contact's relationship with you. A contact can have several roles, e.g. donor and volunteer.")}</p>
          <div className="flxcrm-roles-edit">
            {s.roles.map((r) => {
              const v = d.roles[r.key];
              if (!v) return null;
              return (
                <div key={r.key} className="flxcrm-roles-edit__row">
                  <input type="color" value={v.color} aria-label={t('Colour')} onChange={(e) => set({ roles: { ...d.roles, [r.key]: { ...v, color: e.currentTarget.value } } })} />
                  <Input type="text" value={v.label} maxLength={40} aria-label={t('Role')} onChange={(e) => set({ roles: { ...d.roles, [r.key]: { ...v, label: e.currentTarget.value } } })} />
                  <code>{r.key}</code>
                  {!r.builtin && (
                    <Label className="flxcrm-check">
                      <input type="checkbox" checked={v.del} onChange={(e) => set({ roles: { ...d.roles, [r.key]: { ...v, del: e.currentTarget.checked } } })} /> {t('Delete')}
                    </Label>
                  )}
                </div>
              );
            })}
            <div className="flxcrm-roles-edit__row is-new">
              <input type="color" value={d.newColor} aria-label={t('Colour')} onChange={(e) => set({ newColor: e.currentTarget.value })} />
              <Input type="text" value={d.newLabel} maxLength={40} placeholder={t('New role: Sponsor, Philanthropist, Dealer…')} aria-label={t('New role')} onChange={(e) => set({ newLabel: e.currentTarget.value })} />
            </div>
          </div>
        </Card>

        <Card title={t('Scoring')} icon="chart">
          <div className="flxcrm-form flxcrm-form--grid">
            <Label>
              <span>{t('Churn risk threshold (%)')}</span>
              <Input type="number" min={10} max={100} value={d.riskThreshold} onChange={(e) => set({ riskThreshold: e.currentTarget.value })} />
              <small>{t('Contacts above this value go to the "Reach out" list. Risk follows each person\'s own rhythm: a monthly donor is at risk after 45 days, a yearly one is not.')}</small>
            </Label>
            <Label>
              <span>{t('Active window (days)')}</span>
              <Input type="number" min={7} max={730} value={d.activeDays} onChange={(e) => set({ activeDays: e.currentTarget.value })} />
              <small>{t('A contact with any activity within this many days counts as active.')}</small>
            </Label>
            <Label>
              <span>{t('Reporting currency')}</span>
              <Input type="text" maxLength={3} value={d.baseCurrency} placeholder={s.currency} onChange={(e) => set({ baseCurrency: e.currentTarget.value })} />
              <small>{t("Empty means the store currency. Payments in other currencies don't count towards value unless a rate is given.")}</small>
            </Label>
          </div>
        </Card>

        <Card title={t('AI & MCP')} icon="sparkles">
          <p className="flxcrm-muted">{t("Everything in the CRM (contacts, fields, roles, tags, consents, timeline, segments, settings) can be read and edited from the Flux AI chat and over MCP (Claude, ChatGPT, Cursor…). Tools run with the user's own CRM permissions.")}</p>
          <ul className="flxcrm-ai__status">
            <li>
              <strong>Flux AI &amp; MCP</strong> {ai.aiInstalled ? <Badge variant="success-light" radius="full" className="flxcrm-badge is-ok">{t('connected')}</Badge> : <Badge variant="secondary" radius="full" className="flxcrm-badge">{t('not installed')}</Badge>}
              <small className="flxcrm-muted">{t('CRM tools in the admin chat. Every tool that changes something waits on an approval card.')}</small>
            </li>
            <li>
              <strong>MCP</strong>{' '}
              {ai.mcpEnabled ? (
                <>
                  <Badge variant="success-light" radius="full" className="flxcrm-badge is-ok">{t('on')}</Badge>
                  <code className="flxcrm-ai__url">{ai.mcpUrl}</code>
                </>
              ) : ai.mcpInstalled ? (
                <Badge variant="warning-light" radius="full" className="flxcrm-badge is-warn">{t('off')}</Badge>
              ) : (
                <Badge variant="secondary" radius="full" className="flxcrm-badge">{t('Flux AI & MCP is not installed')}</Badge>
              )}
              <small className="flxcrm-muted">
                {t('Delete, merge, bulk actions and sending return only a preview on the first call; they run when called again with the approval token.')}{' '}
                {ai.mcpAdminUrl && <a href={ai.mcpAdminUrl}>{t('MCP keys')}</a>}
              </small>
            </li>
          </ul>
          <div className="flxcrm-switches flxcrm-ai__perms">
            <Label className="flxcrm-check">
              <input type="checkbox" checked={d.aiTools} onChange={(e) => set({ aiTools: e.currentTarget.checked })} /> {t('AI and MCP tools on')}
            </Label>
            <Label className="flxcrm-check">
              <input type="checkbox" checked={d.aiWrite} onChange={(e) => set({ aiWrite: e.currentTarget.checked })} /> {t('Editing: contacts, tags, segments, notes, settings')}
            </Label>
            <Label className="flxcrm-check">
              <input type="checkbox" checked={d.aiDestructive} onChange={(e) => set({ aiDestructive: e.currentTarget.checked })} /> {t('Approval actions: delete, merge, bulk actions, sending messages')}
            </Label>
          </div>
          <details className="flxcrm-ai__tools">
            <summary>{t('Tools: %1$d / %2$d on', ai.toolsOn, ai.tools.length)}</summary>
            <Table className="flxcrm-table flxcrm-table--settings">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('Tool')}</TableHead>
                  <TableHead>{t('Type')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ai.tools.map((x) => (
                  <TableRow key={x.name} className={x.enabled ? undefined : 'is-off'}>
                    <TableCell data-label={t('Tool')}>
                      <strong>{x.title}</strong>
                      <br />
                      <code>{x.name}</code>
                    </TableCell>
                    <TableCell data-label={t('Type')}>
                      <Badge variant={badgeTone(x.kind === 'read' ? 'info' : x.kind === 'write' ? 'ok' : 'warn')} radius="full" className={'flxcrm-badge ' + (x.kind === 'read' ? 'is-info' : x.kind === 'write' ? 'is-ok' : 'is-warn')}>{x.kindLabel}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </details>
        </Card>

        <p className="flxcrm-actions">
          <Button type="submit" disabled={busy}>
            {t('Save settings')}
          </Button>
        </p>
      </form>

      <Card title={t('WhatsApp clean-up')} icon="trash">
        <p className="flxcrm-muted">{t('Removes what the old WhatsApp sync left here: contacts whose only trace is a WhatsApp chat (no donation, certificate, order, form, site account, tag, note or consent) and chat messages copied to timelines. Messages in Flux Chat are not touched.')}</p>
        {!pre ? (
          <Loading />
        ) : pre.contacts === 0 && pre.messageEvents === 0 ? (
          <p>{t('Nothing to clean up.')}</p>
        ) : (
          <>
            <ul className="flxcrm-seclist">
              <li>
                <span>{t('Contacts that exist only because of a WhatsApp chat')}</span>
                <b>{num(pre.contacts)}</b>
                {pre.names.length > 0 && <small className="flxcrm-muted">{pre.names.join(', ')}{pre.contacts > pre.names.length ? '…' : ''}</small>}
              </li>
              <li>
                <span>{t('Chat messages copied to timelines')}</span>
                <b>{num(pre.messageEvents)}</b>
              </li>
            </ul>
            <p>
              <Button variant="destructive" type="button" disabled={busy} onClick={() => setClean({ contacts: pre.contacts > 0, events: pre.messageEvents > 0 })}>
                {t('Review and delete…')}
              </Button>
            </p>
          </>
        )}
      </Card>

      {clean && pre && (
        <Modal title={t('Delete WhatsApp leftovers')} onClose={() => setClean(null)}>
          <Label className="flxcrm-check">
            <input type="checkbox" checked={clean.contacts} disabled={pre.contacts === 0} onChange={(e) => setClean({ ...clean, contacts: e.currentTarget.checked })} /> {t('Delete %s contacts', num(pre.contacts))}
          </Label>
          <Label className="flxcrm-check">
            <input type="checkbox" checked={clean.events} disabled={pre.messageEvents === 0} onChange={(e) => setClean({ ...clean, events: e.currentTarget.checked })} /> {t('Delete %s copied messages from timelines', num(pre.messageEvents))}
          </Label>
          <p>{t('This cannot be undone. Chats and messages in Flux Chat stay. Contacts with donations, certificates, orders or forms are never deleted.')}</p>
          <div className="flxcrm-modal-actions">
            <Button variant="outline" type="button" onClick={() => setClean(null)}>
              {t('Cancel')}
            </Button>
            <Button variant="destructive" type="button" disabled={!clean.contacts && !clean.events} onClick={() => void cleanNow()}>
              {t('Delete')}
            </Button>
          </div>
        </Modal>
      )}

      <Card title={t('Recent changes made with AI')} icon="clock">
        {q.data.flxCrmAiLog.length === 0 ? (
          <p className="flxcrm-muted">{t('No changes yet. Every change made with Flux AI or MCP shows up here.')}</p>
        ) : (
          <Table className="flxcrm-table flxcrm-table--settings">
            <TableHeader>
              <TableRow>
                <TableHead>{t('When')}</TableHead>
                <TableHead>{t('Who')}</TableHead>
                <TableHead>{t('Action')}</TableHead>
                <TableHead>{t('Result')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {q.data.flxCrmAiLog.map((r, i) => (
                <TableRow key={i}>
                  <TableCell data-label={t('When')}>{r.at.relative}</TableCell>
                  <TableCell data-label={t('Who')}>
                    {r.who ?? '—'} <Badge variant="secondary" radius="full" className="flxcrm-badge">{r.channelLabel}</Badge>
                  </TableCell>
                  <TableCell data-label={t('Action')}>
                    {r.action} {r.target && <small className="flxcrm-muted">{r.target}</small>}
                  </TableCell>
                  <TableCell data-label={t('Result')}>{r.ok ? <Badge variant="success-light" radius="full" className="flxcrm-badge is-ok">{t('done')}</Badge> : <Badge variant="destructive-light" radius="full" className="flxcrm-badge is-bad" title={r.error ?? ''}>{t('error')}</Badge>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
