// Flux AI › Awaiting approval: the actions the assistant prepared in chats and scheduled tasks, and open change
// requests. Nothing changes on the site until the user approves; the input can be edited first.
import { useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { FlxAiApprovalDecide, FlxAiApprovals, FlxAiChangeDecide } from '@fluxwp/graphql/operations';
import type { FlxAiApprovalQueueFieldsFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { DataTable, Empty, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Failed, Lead, NoticeBar, errText, useAi, type Notice } from './common';

type Item = FlxAiApprovalQueueFieldsFragment['items'][number];
type Change = FlxAiApprovalQueueFieldsFragment['changes'][number];

export function Approvals() {
  const { t, num, lang } = useAi();
  const host = useHost();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const q = useFlxQuery(FlxAiApprovals, {});
  const store = (queue: FlxAiApprovalQueueFieldsFragment | null | undefined) => {
    if (queue) qc.setQueryData(flxQueryKey(scope, FlxAiApprovals, {}), { flxAiApprovals: queue });
  };
  const fail = (e: unknown) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) });
  const decide = useFlxMutation(FlxAiApprovalDecide, {
    onSuccess: (r, vars) => {
      const p = r.flxAiApprovalDecide;
      if (!p || p.errors.length) return setNotice({ kind: 'error', text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      store(p.queue);
      const msg = !vars.input.approve ? 'Rejected; nothing was changed.' : p.state === 'continue' ? 'Approved. The assistant is still working; open the chat to follow.' : "Approved and done. The assistant's reply is in the chat.";
      setNotice({ kind: 'success', text: t(msg) });
    },
    onError: fail,
  });
  const change = useFlxMutation(FlxAiChangeDecide, {
    onSuccess: (r, vars) => {
      const p = r.flxAiChangeDecide;
      if (!p || p.errors.length) return setNotice({ kind: 'error', text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      store(p.queue);
      setNotice({ kind: 'success', text: vars.input.merge ? t('Merged; the files were changed.') : t('Rejected; nothing was changed.') });
    },
    onError: fail,
  });

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const { items, changes } = q.data.flxAiApprovals;
  const adminUrl = host.adminUrl ?? '';
  const chatUrl = (id: number, extra = '') => `${adminUrl}admin.php?page=flx-ai-chat&flxai_chat=${id}${extra}`;
  const busy = decide.isPending || change.isPending;
  const run = (it: Item, approve: boolean, withEdit = false) => decide.mutate({ input: { chatId: it.chatId, callId: it.callId, approve, args: withEdit ? edits[it.callId] ?? it.args : null } });
  const from = (r: Item | Change, title: string) => (
    <div className="flxai-cell">
      <span>{r.taskId ? <Badge variant="info-light">{t('Scheduled task')}</Badge> : <Badge variant="secondary">{t('Chat')}</Badge>}</span>
      {title}
    </div>
  );

  const changeColumns: DataTableColumn<Change>[] = [
    {
      id: 'change',
      label: t('Change request'),
      minPreset: 'simple',
      className: 'flxai-col-block',
      render: (c) => (
        <div className="flxai-cell">
          <strong>
            {t('Change request #%s', num(c.id))} · {c.title}
          </strong>
          <small>{c.created.label}</small>
        </div>
      ),
    },
    { id: 'from', label: t('Source'), render: (c) => from(c, c.taskTitle) },
    {
      id: 'files',
      label: t('Files'),
      minPreset: 'simple',
      className: 'flxai-col-block',
      locked: true,
      render: (c) => (
        <ul className="flxai-files">
          {c.files.map((f) => (
            <li key={f.path}>
              <Badge variant={f.op === 'add' ? 'success-light' : f.op === 'delete' ? 'destructive-light' : 'secondary'}>{f.op === 'add' ? t('added') : f.op === 'delete' ? t('deleted') : t('changed')}</Badge>
              <code>{f.path}</code>
              <span className="flxai-diffcount">
                <b>+{num(f.add)}</b> <i>−{num(f.del)}</i>
              </span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      minPreset: 'simple',
      locked: true,
      render: (c) => (
        <div className="flxai-row is-end">
          <Button type="button" size="sm" disabled={busy} onClick={() => change.mutate({ input: { id: c.id, merge: true } })}>
            {t('Merge')}
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => change.mutate({ input: { id: c.id, merge: false } })}>
            {t('Reject')}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href={chatUrl(c.chatId, `&flxai_ws=${c.id}`)}>{t('Review the diff')}</a>
          </Button>
        </div>
      ),
    },
  ];

  // The input stays in view: nobody approves what they have not seen.
  const itemColumns: DataTableColumn<Item>[] = [
    {
      id: 'tool',
      label: t('Tool'),
      minPreset: 'simple',
      className: 'flxai-col-block',
      render: (it) => (
        <div className="flxai-cell">
          <strong>{it.title}</strong>
          <code>{it.tool}</code>
          <small>{it.time.label}</small>
          {it.note && <span className="flxai-prewrap">{it.note}</span>}
        </div>
      ),
    },
    { id: 'from', label: t('Source'), render: (it) => from(it, it.taskId ? it.taskTitle : it.chatTitle || t('New chat')) },
    {
      id: 'input',
      label: t('Input'),
      minPreset: 'simple',
      locked: true,
      className: 'flxai-col-input',
      render: (it) =>
        it.callId in edits ? (
          <div className="flxai-stack">
            <Textarea className="flxai-mono" aria-label={t('Input')} rows={Math.min(18, Math.max(5, it.args.split('\n').length + 2))} spellCheck={false} value={edits[it.callId]} onChange={(e) => setEdits((s) => ({ ...s, [it.callId]: e.target.value }))} />
            <p className="flxai-note">{t('Change the values (JSON) and approve; the action runs with your version.')}</p>
            <Button type="button" size="sm" disabled={busy} onClick={() => run(it, true, true)}>
              {t('Approve with changes')}
            </Button>
          </div>
        ) : (
          <pre className="flxai-pre">{it.args.slice(0, 4000)}</pre>
        ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      minPreset: 'simple',
      locked: true,
      render: (it) => (
        <div className="flxai-row is-end">
          <Button type="button" size="sm" disabled={busy} onClick={() => run(it, true)}>
            {t('Approve')}
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => run(it, false)}>
            {t('Reject')}
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} aria-expanded={it.callId in edits} onClick={() => setEdits((e) => (it.callId in e ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== it.callId)) : { ...e, [it.callId]: it.args }))}>
            {t('Edit and approve')}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href={chatUrl(it.chatId)}>{t('Open in chat')}</a>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <Lead text={t('Actions the assistant prepared in your chats and scheduled tasks. Nothing changes on the site until you approve. You can edit the input before approving.')} />
      {!items.length && !changes.length && <Empty icon={<ShieldCheck size={22} aria-hidden="true" />} title={t('Nothing is waiting for approval.')} body={t('When the assistant or a scheduled task wants to change something (create a draft, update a setting, send a message), it appears here.')} />}
      {changes.length > 0 && <DataTable<Change> id="flxai-changes" label={t('Change request')} locale={lang} rows={changes} rowId={(c) => String(c.id)} columns={changeColumns} features={['resizing', 'reordering']} busy={busy} />}
      {items.length > 0 && <DataTable<Item> id="flxai-approvals" label={t('Awaiting approval')} locale={lang} rows={items} rowId={(it) => it.callId} columns={itemColumns} features={['resizing', 'reordering']} busy={busy} />}
    </>
  );
}
