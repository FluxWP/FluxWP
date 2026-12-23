// CRM › Settings: sync, sources, roles, scoring, AI & MCP, recent AI changes.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BadgeCheck, ChartLine, CircleCheck, Clock, Link2, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmChatCleanup, FlxCrmChatCleanupRun, FlxCrmScoreRun, FlxCrmSettings, FlxCrmSettingsSave, FlxCrmSyncStep } from '@fluxwp/graphql/operations';
import type { FlxCrmSettingsQuery } from '@fluxwp/graphql/types';
import { Check, DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, ColorField, Field, Input, SaveBar, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ConfirmDialog, EmptyBox, Note, Section, StatusBadge, useLeaveGuard } from '../parts';
import { Failed, Head, ItemList, errText, useCrm } from './ui';
import { runSync } from './sync';

type S = FlxCrmSettingsQuery['flxCrmSettings'];
type Source = S['sources'][number];
type Tool = FlxCrmSettingsQuery['flxCrmAi']['tools'][number];
type LogRow = FlxCrmSettingsQuery['flxCrmAiLog'][number];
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

  const dirty = useMemo(() => !!d && !!q.data && JSON.stringify(d) !== JSON.stringify(draftOf(q.data.flxCrmSettings)), [d, q.data]);
  useLeaveGuard(dirty);

  if (!can) return <Note kind="bad">{t('You are not allowed to do this.')}</Note>;
  if (q.isError) return <Failed error={q.error} />;
  if (!d || !q.data) return <Loading />;
  const s = q.data.flxCrmSettings;
  const ai = q.data.flxCrmAi;
  const busy = progress !== '' || save.isPending;
  const reload = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCrmSettings) });
    void qc.invalidateQueries({ queryKey: [scope, 'gql'] });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dirty) return;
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

  const setSource = (key: string, p: Partial<{ enabled: boolean; role: string }>) => set({ sources: { ...d.sources, [key]: { enabled: false, role: '', ...d.sources[key], ...p } } });
  const sourceColumns: DataTableColumn<Source>[] = [
    {
      id: 'source',
      label: t('Source'),
      locked: true,
      minPreset: 'simple',
      className: 'flxpt-block',
      render: (x) => (
        <div className="flxpt-cell">
          <span className="flxpt-row">
            <strong>{x.label}</strong>
            {!x.installed && <StatusBadge>{t('not installed')}</StatusBadge>}
          </span>
          <small>{x.description}</small>
        </div>
      ),
    },
    { id: 'on', label: t('On'), locked: true, minPreset: 'simple', render: (x) => <Check switch checked={d.sources[x.key]?.enabled ?? false} onChange={(on) => setSource(x.key, { enabled: on })} aria-label={x.label} /> },
    {
      id: 'role',
      label: t('Role for new contacts'),
      locked: true,
      minPreset: 'simple',
      render: (x) =>
        x.hasRole ? (
          <SelectField className="flxcrm-pick" aria-label={x.label + ' · ' + t('Role')} value={d.sources[x.key]?.role ?? ''} onValueChange={(role) => setSource(x.key, { role })}>
            <SelectOption value="">{t('— no role —')}</SelectOption>
            {s.roles.map((r) => (
              <SelectOption key={r.key} value={r.key}>
                {r.label}
              </SelectOption>
            ))}
          </SelectField>
        ) : (
          '—'
        ),
    },
  ];
  const toolColumns: DataTableColumn<Tool>[] = [
    {
      id: 'tool',
      label: t('Tool'),
      locked: true,
      minPreset: 'simple',
      className: 'flxpt-block',
      render: (x) => (
        <div className="flxpt-cell">
          <strong>{x.title}</strong>
          <code>{x.name}</code>
        </div>
      ),
    },
    { id: 'type', label: t('Type'), minPreset: 'simple', render: (x) => <StatusBadge tone={x.kind === 'read' ? 'info' : x.kind === 'write' ? 'ok' : 'warn'}>{x.kindLabel}</StatusBadge> },
  ];
  const logColumns: DataTableColumn<LogRow>[] = [
    { id: 'when', label: t('When'), minPreset: 'simple', className: 'flxpt-nowrap', render: (r) => r.at.relative },
    {
      id: 'who',
      label: t('Who'),
      minPreset: 'simple',
      render: (r) => (
        <span className="flxpt-row">
          {r.who ?? '—'} <StatusBadge>{r.channelLabel}</StatusBadge>
        </span>
      ),
    },
    {
      id: 'action',
      label: t('Action'),
      locked: true,
      minPreset: 'simple',
      render: (r) => (
        <div className="flxpt-cell">
          <span>{r.action}</span>
          {r.target && <small>{r.target}</small>}
        </div>
      ),
    },
    {
      id: 'result',
      label: t('Result'),
      minPreset: 'simple',
      render: (r) =>
        r.ok ? (
          <StatusBadge tone="ok">{t('done')}</StatusBadge>
        ) : (
          <StatusBadge tone="bad" title={r.error ?? ''}>
            {t('error')}
          </StatusBadge>
        ),
    },
  ];
  const log = q.data.flxCrmAiLog;

  return (
    <>
      <Head title={t('CRM settings')} lead={t('Where contacts come from, which role they get and how scoring works.')} />
      <Section
        title={t('Sync')}
        icon={RefreshCw}
        description={s.syncedAt ? t('Last full sync: %s', s.syncedAt.label) : t('Not synced yet')}
      >
        <p>{t('New donations, orders, forms and chats are linked to contacts straight away. Sync everything to import past records, or to relink after switching a source on or off. Existing contacts and notes are kept, and nothing is added twice.')}</p>
        <div className="flxpt-row">
          <Button variant="outline" type="button" disabled={busy} onClick={() => void syncAll()}>
            {t('Sync everything')}
          </Button>
          <Button variant="outline" type="button" disabled={busy} onClick={() => void recalc()}>
            {t('Recalculate scores')}
          </Button>
        </div>
        {progress && <Note>{progress}</Note>}
      </Section>

      <form className="flxpt-stack flxcrm-form" onSubmit={(e) => void submit(e)}>
        <DataTable<Source>
          id="flxcrm-sources"
          label={t('Sources')}
          locale={crm.lang}
          header={
            <h2 className="flxpt-head flxpt-row">
              <Link2 size={16} aria-hidden="true" />
              {t('Sources')}
            </h2>
          }
          rows={s.sources}
          rowId={(x) => x.key}
          columns={sourceColumns}
          features={['resizing']}
        />
        <p className="flxpt-muted">{t('WhatsApp chats become contacts only for connections with "Import contacts to CRM" switched on (Flux Mail › Connections, off by default). Chat messages are never copied here: a contact card reads them from Flux Chat by phone number.')}</p>
        <p className="flxpt-muted">{t('The role is given once a payment completes (donor, customer). The "Lead" role drops off by itself when the contact gets another role.')}</p>

        <Section title={t('Roles')} icon={BadgeCheck} description={t("The contact's relationship with you. A contact can have several roles, e.g. donor and volunteer.")}>
          <ul className="flxcrm-roles">
            {s.roles.map((r) => {
              const v = d.roles[r.key];
              if (!v) return null;
              const edit = (p: Partial<typeof v>) => set({ roles: { ...d.roles, [r.key]: { ...v, ...p } } });
              return (
                <li key={r.key}>
                  <ColorField swatchOnly value={v.color} aria-label={t('Colour') + ' · ' + r.label} onValueChange={(color) => edit({ color })} />
                  <Input type="text" value={v.label} maxLength={40} aria-label={t('Role') + ' · ' + r.key} onChange={(e) => edit({ label: e.currentTarget.value })} />
                  <code>{r.key}</code>
                  {!r.builtin && (
                    <Check checked={v.del} onChange={(del) => edit({ del })}>
                      {t('Delete')}
                    </Check>
                  )}
                </li>
              );
            })}
            <li>
              <ColorField swatchOnly value={d.newColor} aria-label={t('Colour') + ' · ' + t('New role')} onValueChange={(newColor) => set({ newColor })} />
              <Input type="text" value={d.newLabel} maxLength={40} placeholder={t('New role: Sponsor, Philanthropist, Dealer…')} aria-label={t('New role')} onChange={(e) => set({ newLabel: e.currentTarget.value })} />
            </li>
          </ul>
        </Section>

        <Section title={t('Scoring')} icon={ChartLine}>
          <div className="flxpt-fields">
            <Field label={t('Churn risk threshold (%)')} help={t('Contacts above this value go to the "Reach out" list. Risk follows each person\'s own rhythm: a monthly donor is at risk after 45 days, a yearly one is not.')}>
              <Input type="number" min={10} max={100} value={d.riskThreshold} onChange={(e) => set({ riskThreshold: e.currentTarget.value })} />
            </Field>
            <Field label={t('Active window (days)')} help={t('A contact with any activity within this many days counts as active.')}>
              <Input type="number" min={7} max={730} value={d.activeDays} onChange={(e) => set({ activeDays: e.currentTarget.value })} />
            </Field>
            <Field label={t('Reporting currency')} help={t("Empty means the store currency. Payments in other currencies don't count towards value unless a rate is given.")}>
              <Input type="text" maxLength={3} value={d.baseCurrency} placeholder={s.currency} onChange={(e) => set({ baseCurrency: e.currentTarget.value })} />
            </Field>
          </div>
        </Section>

        <Section
          title={t('AI & MCP')}
          icon={Sparkles}
          description={t("Everything in the CRM (contacts, fields, roles, tags, consents, timeline, segments, settings) can be read and edited from the Flux AI chat and over MCP (Claude, ChatGPT, Cursor…). Tools run with the user's own CRM permissions.")}
        >
          <ItemList
            items={[
              {
                key: 'ai',
                title: <strong>Flux AI &amp; MCP</strong>,
                sub: t('CRM tools in the admin chat. Every tool that changes something waits on an approval card.'),
                side: ai.aiInstalled ? <StatusBadge tone="ok">{t('connected')}</StatusBadge> : <StatusBadge>{t('not installed')}</StatusBadge>,
              },
              {
                key: 'mcp',
                title: <strong>MCP</strong>,
                sub: (
                  <>
                    {ai.mcpEnabled && (
                      <>
                        <code>{ai.mcpUrl}</code>
                        <br />
                      </>
                    )}
                    {t('Delete, merge, bulk actions and sending return only a preview on the first call; they run when called again with the approval token.')}{' '}
                    {ai.mcpAdminUrl && <a href={ai.mcpAdminUrl}>{t('MCP keys')}</a>}
                  </>
                ),
                side: ai.mcpEnabled ? <StatusBadge tone="ok">{t('on')}</StatusBadge> : ai.mcpInstalled ? <StatusBadge tone="warn">{t('off')}</StatusBadge> : <StatusBadge>{t('Flux AI & MCP is not installed')}</StatusBadge>,
              },
            ]}
          />
          <Check switch checked={d.aiTools} onChange={(aiTools) => set({ aiTools })}>
            {t('AI and MCP tools on')}
          </Check>
          <Check switch checked={d.aiWrite} onChange={(aiWrite) => set({ aiWrite })}>
            {t('Editing: contacts, tags, segments, notes, settings')}
          </Check>
          <Check switch checked={d.aiDestructive} onChange={(aiDestructive) => set({ aiDestructive })}>
            {t('Approval actions: delete, merge, bulk actions, sending messages')}
          </Check>
          <details>
            <summary>{t('Tools: %1$d / %2$d on', ai.toolsOn, ai.tools.length)}</summary>
            <DataTable<Tool> id="flxcrm-tools" label={t('Tool')} locale={crm.lang} rows={ai.tools} rowId={(x) => x.name} columns={toolColumns} features={['resizing']} rowClassName={(x) => (x.enabled ? '' : 'is-off')} />
          </details>
        </Section>

        <SaveBar label={t('Save settings')} busy={busy} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
      </form>

      <Section title={t('WhatsApp clean-up')} icon={Trash2} description={t('Removes what the old WhatsApp sync left here: contacts whose only trace is a WhatsApp chat (no donation, certificate, order, form, site account, tag, note or consent) and chat messages copied to timelines. Messages in Flux Chat are not touched.')}>
        {!pre ? (
          <Loading />
        ) : pre.contacts === 0 && pre.messageEvents === 0 ? (
          <EmptyBox icon={CircleCheck} title={t('Nothing to clean up.')} />
        ) : (
          <>
            <ItemList
              items={[
                {
                  key: 'contacts',
                  title: t('Contacts that exist only because of a WhatsApp chat'),
                  sub: pre.names.length > 0 ? pre.names.join(', ') + (pre.contacts > pre.names.length ? '…' : '') : undefined,
                  side: <strong className="flxpt-tabular">{num(pre.contacts)}</strong>,
                },
                { key: 'messages', title: t('Chat messages copied to timelines'), side: <strong className="flxpt-tabular">{num(pre.messageEvents)}</strong> },
              ]}
            />
            <div>
              <Button variant="destructive" type="button" disabled={busy} onClick={() => setClean({ contacts: pre.contacts > 0, events: pre.messageEvents > 0 })}>
                {t('Review and delete…')}
              </Button>
            </div>
          </>
        )}
      </Section>

      {clean && pre && (
        <ConfirmDialog
          title={t('Delete WhatsApp leftovers')}
          text={t('This cannot be undone. Chats and messages in Flux Chat stay. Contacts with donations, certificates, orders or forms are never deleted.')}
          cancel={t('Cancel')}
          action={t('Delete')}
          disabled={!clean.contacts && !clean.events}
          onConfirm={() => void cleanNow()}
          onClose={() => setClean(null)}
        >
          <Check checked={clean.contacts} disabled={pre.contacts === 0} onChange={(contacts) => setClean({ ...clean, contacts })}>
            {t('Delete %s contacts', num(pre.contacts))}
          </Check>
          <Check checked={clean.events} disabled={pre.messageEvents === 0} onChange={(events) => setClean({ ...clean, events })}>
            {t('Delete %s copied messages from timelines', num(pre.messageEvents))}
          </Check>
        </ConfirmDialog>
      )}

      <DataTable<LogRow>
        id="flxcrm-ailog"
        label={t('Recent changes made with AI')}
        locale={crm.lang}
        header={<h2 className="flxpt-head">{t('Recent changes made with AI')}</h2>}
        rows={log}
        rowId={(r) => String(log.indexOf(r))}
        columns={logColumns}
        features={['resizing', 'reordering']}
        status={log.length === 0 ? <EmptyBox icon={Clock} title={t('No changes yet. Every change made with Flux AI or MCP shows up here.')} /> : undefined}
      />
    </>
  );
}
