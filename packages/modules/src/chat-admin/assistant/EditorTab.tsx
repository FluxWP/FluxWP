// Edit with AI: saved sessions, an agent that asks before it reads a chat, its own test, and a draft that waits for approval.
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatEditorSession, FlxChatEditorSessionDelete, FlxChatEditorSessions, FlxChatEditorSessionUpdate, FlxChatEditorStep, FlxChatPromptSave } from '@fluxwp/graphql/operations';
import type { FlxChatEditorFilter, FlxChatEditorSessionFieldsFragment, FlxChatEditorSessionUpdateInput, FlxChatEditorStepInput } from '@fluxwp/graphql/types';
import { confirmDialog, Loading } from '@fluxwp/ui';
import { Badge, Button, Input, Segmented, Textarea } from '@fluxwp/ui/reui';
import { AlertTriangle, CheckCircle2, FileEdit, Plus, Wrench } from 'lucide-react';
import { Note, Section } from '../../parts';
import { errorText, payloadError, useTexts } from '../common';
import { AskDialog, BackgroundBox, DiffView, noUsage, UsagePanel } from './parts';
import { useStudio } from './studio';

type Session = FlxChatEditorSessionFieldsFragment;
/** The server does one thing per request; this many requests may follow one message. */
const MAX_STEPS = 40;

export function EditorTab() {
  const { t } = useTexts();
  const { data, setMonth, setPrompt, say, fail, testWith } = useStudio();
  const { client, scope } = useGraphQL();
  const qc = useQueryClient();
  // The page opens with an empty session; saved ones are opened from the list.
  const [cur, setCur] = useState<Session | null>(null);
  const [sent, setSent] = useState('');
  const [text, setText] = useState('');
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(false);
  const [rename, setRename] = useState(false);
  const alive = useRef(true);
  const log = useRef<HTMLDivElement>(null);
  const testLog = useRef<HTMLDivElement>(null);
  const update = useFlxMutation(FlxChatEditorSessionUpdate, {});
  const del = useFlxMutation(FlxChatEditorSessionDelete, {});
  const save = useFlxMutation(FlxChatPromptSave, {});
  const locked = busy || update.isPending || save.isPending;
  const refreshList = () => void qc.invalidateQueries({ queryKey: [scope, 'gql', FlxChatEditorSessions.name] });

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
    testLog.current?.scrollTo({ top: testLog.current.scrollHeight });
  }, [cur, sent, busy]);

  const open = async (id: number) => {
    if (busy) return;
    try {
      const { flxChatEditorSession: s } = await client.request(FlxChatEditorSession, { id });
      setCur(s);
      setSent('');
    } catch (e) {
      fail(e);
    }
  };
  const change = async (input: Omit<FlxChatEditorSessionUpdateInput, 'id'>, done = '') => {
    if (!cur) return;
    try {
      const { flxChatEditorSessionUpdate: r } = await update.mutateAsync({ input: { id: cur.databaseId, ...input } });
      const problem = payloadError(r, t);
      if (problem || !r?.session) throw new Error(problem);
      setCur(r.session);
      if (done) say(done);
      refreshList();
    } catch (e) {
      fail(e);
    }
  };
  /** Runs steps until the agent is done or asks for permission. */
  const run = async (first: FlxChatEditorStepInput) => {
    setBusy(true);
    let input: FlxChatEditorStepInput | null = first;
    try {
      for (let step = 0; input && step < MAX_STEPS && alive.current; step++) {
        const { flxChatEditorStep: r }: { flxChatEditorStep: { session: Session | null; done: boolean | null; month: Parameters<typeof setMonth>[0] | null; errors: { message: string }[] } | null } = await client.request(FlxChatEditorStep, { input: { ...input, model } });
        const problem = payloadError(r, t);
        if (problem || !r?.session) throw new Error(problem);
        setCur(r.session);
        setSent('');
        if (r.month) setMonth(r.month);
        if (step === 0) refreshList();
        input = r.done || r.session.pending !== null ? null : { id: r.session.databaseId };
      }
    } catch (e) {
      fail(e);
      if (first.text) setText((now) => now || (first.text ?? ''));
      setSent('');
    }
    setBusy(false);
    refreshList();
  };
  const send = () => {
    const v = text.trim();
    if (!v || locked) return;
    setText('');
    setSent(v);
    void run({ id: cur?.databaseId ?? 0, text: v });
  };
  const keep = async (publish: boolean) => {
    if (!cur?.draft) return;
    try {
      const { flxChatPromptSave: r } = await save.mutateAsync({ input: { text: cur.draft, note: cur.title.slice(0, 120), activate: publish } });
      const problem = payloadError(r, t);
      if (problem || !r?.prompt) throw new Error(problem);
      setPrompt(r.prompt);
      await change({ draft: publish ? 'PUBLISHED' : 'SAVED' }, publish ? t('New version published ✓') : t('Draft version saved ✓ (you can publish it from the Instructions tab)'));
    } catch (e) {
      fail(e);
    }
  };
  const onDelete = async () => {
    if (!cur || !(await confirmDialog(t('Delete this session? This cannot be undone.'), true))) return;
    try {
      const { flxChatEditorSessionDelete: r } = await del.mutateAsync({ input: { id: cur.databaseId } });
      const problem = payloadError(r, t);
      if (problem) throw new Error(problem);
      setCur(null);
      refreshList();
      say(t('Deleted'));
    } catch (e) {
      fail(e);
    }
  };

  const draft = cur?.draft && cur.draft !== cur.base ? cur.draft : null;
  return (
    <div className="flxca-editor">
      <Sessions current={cur?.databaseId ?? 0} busy={busy} onOpen={(id) => void open(id)} onNew={() => { setCur(null); setSent(''); }} />
      <Section
        title={cur ? cur.title || t('Untitled session') : t('New session')}
                actions={
          cur && (
            <div className="flxpt-row">
              <Button type="button" variant="link" size={null} disabled={locked} onClick={() => setRename(true)}>{t('Rename')}</Button>
              <Button type="button" variant="link" size={null} disabled={locked} onClick={() => void change({ archived: !cur.archived }, cur.archived ? t('Unarchived') : t('Archived'))}>{cur.archived ? t('Unarchive') : t('Archive')}</Button>
              <Button type="button" variant="link" size={null} className="is-danger" disabled={locked} onClick={() => void onDelete()}>{t('Delete')}</Button>
            </div>
          )
        }
      >
        <UsagePanel usage={cur?.usage ?? noUsage} model={model} onModel={setModel} fallback={data.modelEdit} />
        {cur && !cur.draft && cur.base !== data.prompt.text && <Note kind="warn">{t('The live instructions changed after this session; starting a new session is recommended.')}</Note>}
        <div className="flxca-log" ref={log} role="log" aria-label={t('Edit with AI')} tabIndex={0}>
          {!cur?.log.length && !sent && (
            <p className="flxca-hint">{t("Write what you want to change. If you mention a person's or a number's chat, the AI finds it, asks your permission to read it, updates the instructions and tries them itself in the test chat on the right. Publishing needs your approval.")}</p>
          )}
          {cur?.log.map((x, i) =>
            x.kind === 'user' || x.kind === 'ai' ? (
              <div key={i} className={'flxca-msg ' + (x.kind === 'user' ? 'is-out' : 'is-in')}><p>{x.text}</p></div>
            ) : (
              <p key={i} className={'flxca-event is-' + x.kind}>
                {x.kind === 'proposal' ? <FileEdit size={14} aria-hidden="true" /> : x.kind === 'note' ? <CheckCircle2 size={14} aria-hidden="true" /> : x.kind === 'error' ? <AlertTriangle size={14} aria-hidden="true" /> : <Wrench size={14} aria-hidden="true" />}
                {x.kind === 'proposal' ? t('Draft updated') + (x.text ? ': ' + x.text : '') : x.text}
              </p>
            ),
          )}
          {sent && <div className="flxca-msg is-out"><p>{sent}</p></div>}
          {cur && cur.pending !== null && !busy && (
            <div className="flxca-ask-card">
              <strong>{t('Permission to read a chat')}</strong>
              <p>{cur.pending}</p>
              <div className="flxpt-row">
                <Button type="button" onClick={() => void run({ id: cur.databaseId, approve: { ok: true, always: false } })}>{t('Allow')}</Button>
                <Button type="button" variant="outline" onClick={() => void run({ id: cur.databaseId, approve: { ok: true, always: true } })}>{t('Always allow in this session')}</Button>
                <Button type="button" variant="ghost" onClick={() => void run({ id: cur.databaseId, approve: { ok: false, always: false } })}>{t("Don't allow")}</Button>
              </div>
            </div>
          )}
          {cur && draft !== null && !busy && cur.pending === null && (
            <div className="flxca-ask-card">
              <strong>{t('Draft awaiting your approval')}</strong>
              <DiffView before={cur.base} after={draft} />
              <div className="flxpt-row">
                <Button type="button" disabled={locked} onClick={() => void keep(true)}>{t('Approve and publish')}</Button>
                <Button type="button" variant="outline" disabled={locked} onClick={() => void keep(false)}>{t('Save as draft version')}</Button>
                <Button type="button" variant="outline" onClick={() => testWith(draft, t('Proposed change'))}>{t('Open in test chat')}</Button>
                <Button type="button" variant="ghost" disabled={locked} onClick={() => void change({ draft: 'DISCARDED' })}>{t('Cancel')}</Button>
              </div>
            </div>
          )}
          {busy && <div className="flxca-msg is-in is-wait"><p>{t('Running…')}</p></div>}
        </div>
        <form className="flxca-composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <Textarea
            rows={2}
            value={text}
            placeholder={t("E.g. Look at Ahmet's chat and make the price answer shorter. / Hand over to the team when asked about Qurban donations.")}
            aria-label={t('What do you want to change?')}
            onChange={(e) => setText(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button type="submit" disabled={locked || !text.trim()} aria-busy={busy}>{t('Send')}</Button>
        </form>
      </Section>
      <Section
        title={t("AI's test")}
        description={t('A trial with the draft; read only.')}
                actions={<Button type="button" variant="link" size={null} disabled={!cur || locked} onClick={() => void change({ testReset: true })}>{t('Reset')}</Button>}
      >
        <div className="flxca-log" ref={testLog} role="log" aria-label={t("AI's test")} tabIndex={0}>
          {!cur?.testHistory.length && <p className="flxca-hint">{t("The AI tries the draft here itself: it writes like a person and sees the assistant's answer. Nothing is sent to WhatsApp.")}</p>}
          {cur?.testHistory.map((m, i) => (
            <div key={i} className={'flxca-msg ' + (m.role === 'user' ? 'is-in' : 'is-out')}><p>{m.content}</p></div>
          ))}
        </div>
        {cur?.background && <BackgroundBox value={cur.background} />}
      </Section>
      {rename && cur && <AskDialog title={t('Session name')} value={cur.title} onClose={() => setRename(false)} onSave={(title) => { setRename(false); void change({ title }); }} />}
    </div>
  );
}

function Sessions({ current, busy, onOpen, onNew }: { current: number; busy: boolean; onOpen: (id: number) => void; onNew: () => void }) {
  const { t } = useTexts();
  const [filter, setFilter] = useState<FlxChatEditorFilter>('ACTIVE');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(typed.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [typed]);
  const q = useFlxQuery(FlxChatEditorSessions, { filter, search }, { placeholderData: (last) => last });
  const list = q.data?.flxChatEditorSessions;
  const filters: { value: FlxChatEditorFilter; label: string }[] = [{ value: 'ACTIVE', label: t('Active') }, { value: 'ARCHIVED', label: t('Archive') }, { value: 'ALL', label: t('All') }];
  return (
    <Section className="flxca-sessions">
      <Button type="button" disabled={busy} onClick={onNew}><Plus size={16} />{t('New session')}</Button>
      <Input type="search" value={typed} placeholder={t('Search sessions…')} aria-label={t('Search sessions…')} onChange={(e) => setTyped(e.currentTarget.value)} />
      <Segmented size="sm" full options={filters} value={filter} onValueChange={setFilter} aria-label={t('Archive')} />
      {!list ? (
        q.isError ? <Note kind="bad">{errorText(q.error, t)}</Note> : <Loading />
      ) : !list.length ? (
        <p className="flxpt-muted">{search ? t('No matching session.') : t('No saved sessions yet. A session is saved automatically with your first message.')}</p>
      ) : (
        <ul>
          {list.map((s) => (
            <li key={s.databaseId}>
              <Button type="button" variant="ghost" size={null} className="flxca-item" disabled={busy} aria-current={s.databaseId === current || undefined} onClick={() => onOpen(s.databaseId)}>
                <b>{s.title || t('Untitled session')}</b>
                <small>
                  {s.updated} {s.hasDraft && <Badge variant="warning-light">{t('Draft')}</Badge>} {s.archived && <Badge variant="secondary">{t('Archive')}</Badge>}
                </small>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
