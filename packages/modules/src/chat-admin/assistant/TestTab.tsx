// Test chat: talk to the assistant as any person. Nothing goes to WhatsApp and no record is created; the test state
// lives in this screen and travels with every message.
import { useEffect, useRef, useState } from 'react';
import { useFlxMutation, useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatTestSeed, FlxChatTestTurn } from '@fluxwp/graphql/operations';
import { Check } from '@fluxwp/ui';
import { Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { Contact as ContactIcon, Download, Paperclip, Plus, UserRound, UsersRound, Wrench, X } from 'lucide-react';
import { Block, ChatDialog, Choice, Field, payloadError, useTexts } from '../common';
import { MAX_FILES, maxSize, prepare } from './attachments';
import { BackgroundBox, CacheSelect, StateText, toState, UsageLine, UsagePanel } from './parts';
import { addLine, deliver, newPerson, newRoom, nextId, patchPerson, resetRoom, setDonation, tail10, takeShared, turnState, withUsage, type Attachment, type Call, type Contact, type Line, type Person, type Room } from './people';
import { useFullText } from './PromptTab';
import { useStudio, versionLabel } from './studio';

// Made-up contact cards for testing how the assistant reads one.
const CARDS: Contact[] = [
  { name: 'Ahmet Yılmaz', phone: '+90 532 418 29 10' },
  { name: 'Fatma Kaya', phone: '+90 541 726 35 84' },
  { name: 'Mehmet Demir', phone: '+90 555 903 14 62' },
];

export function TestTab() {
  const { t } = useTexts();
  const { data, tab, say, fail, setMonth, draft, source, setSource, textOf } = useStudio();
  const { client } = useGraphQL();
  const roleName = (role: string) => data.roles.find((r) => r.value === role)?.label ?? (role === 'staff' ? t('Staff') : t('Donor'));
  const [room, setRoom] = useState<Room>(() => newRoom(roleName('donor')));
  const [text, setText] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [pending, setPending] = useState(0);
  const [model, setModel] = useState('');
  const [cache, setCache] = useState('');
  const [call, setCall] = useState<Call | null>(null);
  const [drop, setDrop] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const full = useFullText();
  const seed = useFlxMutation(FlxChatTestSeed, {});

  const me = room.people.find((p) => p.id === room.current) ?? room.people[0];
  const lineCount = me?.lines.length ?? 0;
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [room.current, lineCount, pending]);
  useEffect(() => {
    if (tab === 'test') input.current?.focus({ preventScroll: true });
  }, [tab, room.current]);
  if (!me) return null;

  const patch = (change: Partial<Person>) => setRoom((r) => patchPerson(r, me.id, (p) => ({ ...p, ...change })));
  /** Another role or registered person starts this tab's chat again. */
  const restart = (p: Partial<Person> & { label: string }) =>
    setRoom((r) => {
      const next = newPerson({ think: me.think, trace: me.trace, ...p });
      return { ...r, people: r.people.map((x) => (x.id === me.id ? next : x)), current: next.id };
    });
  const select = (id: number) => setRoom((r) => ({ ...patchPerson(r, id, (p) => ({ ...p, unread: 0 })), current: id }));
  const close = (id: number) =>
    setRoom((r) => {
      const at = r.people.findIndex((p) => p.id === id);
      const people = r.people.filter((p) => p.id !== id);
      return { ...r, people, current: r.current === id ? (people[Math.min(at, people.length - 1)]?.id ?? 0) : r.current };
    });
  const instructions = async (): Promise<string> => (source === 'draft' ? (draft?.text ?? '') : source.startsWith('v:') ? textOf(source.slice(2)) : '');

  const addFiles = (list: FileList | null) => {
    let count = files.length;
    for (const file of list ?? []) {
      if (count >= MAX_FILES) return say(t('Up to 5 files can be attached.'), true);
      if (file.size > maxSize(file) * 1048576) {
        say(t('{f} is too large (max {n} MB).', { f: file.name, n: maxSize(file) }), true);
        continue;
      }
      count++;
      const id = nextId();
      setFiles((now) => [...now, { id, name: file.name, mime: file.type, data: '', thumb: '' }]);
      prepare(file).then(
        (ready) => setFiles((now) => now.map((f) => (f.id === id ? { ...f, ...ready } : f))),
        (e: unknown) => {
          setFiles((now) => now.filter((f) => f.id !== id));
          fail(e);
        },
      );
    }
  };

  const send = async (words: string, contact?: Contact) => {
    const v = words.trim();
    if (pending || (!contact && !v && !files.length)) return;
    if (files.some((f) => !f.data)) return say(t('Preparing files, one moment…'));
    const sent = files;
    const who = me;
    const content = contact ? '[' + t('Contact card') + '] ' + contact.name + ' · Tel: ' + contact.phone + (v ? '\n' + v : '') : v;
    const line: Line = { id: nextId(), role: 'user', content, show: v, files: sent, ...(contact && { contact }) };
    const lines = [...who.lines, line];
    setFiles([]);
    setText('');
    setPending(who.id);
    setRoom((r) => patchPerson(r, who.id, (p) => ({ ...p, lines: [...p.lines, line] })));
    try {
      const { flxChatTestTurn: r } = await client.request(FlxChatTestTurn, {
        input: {
          history: lines.filter((x) => x.role !== 'trace' && !x.local).map((x) => ({ role: x.role, content: x.content })),
          state: turnState(who, room.shared, data.sharedKeys),
          text: await instructions(),
          model,
          cache,
          files: sent.map((f) => ({ name: f.name, data: f.data })),
        },
      });
      const problem = payloadError(r, t);
      if (problem || !r) throw new Error(problem);
      if (r.month) setMonth(r.month);
      const state = toState(r.state);
      const turn = who.turn + 1;
      const calls: Call[] = (r.calls ?? []).map((c) => ({ turn, tool: c.tool, args: c.args, result: c.result, ok: c.ok }));
      const answers: Omit<Line, 'id'>[] = [];
      const replies = r.replies ?? [];
      if (!replies.length) {
        answers.push({ role: 'assistant', content: r.reaction ? t('(no text, reacted to the message: {e})', { e: r.reaction }) : state.closed ? t('(no text: the chat is completed, stayed silent)') : t('(no reply)'), calls });
      } else if (r.reaction) answers.push({ role: 'assistant', content: t('(reacted to the message: {e})', { e: r.reaction }), auto: true });
      replies.forEach((x, i) => answers.push({ role: 'assistant', content: x.text, auto: x.auto, image: x.image, ...(i === 0 && { calls }) }));
      const last = answers.at(-1);
      if (last) {
        if (r.files?.length) last.downloads = r.files;
        if (r.usage) last.usage = r.usage;
      }
      if (r.trace) answers.push({ role: 'trace', content: r.trace });
      setRoom((now) => {
        let next = patchPerson(now, who.id, (p) => ({
          ...p,
          state,
          turn,
          calls: [...p.calls, ...calls],
          usage: withUsage(p, r.usage),
          background: r.background ?? p.background,
          unread: now.current === p.id ? 0 : p.unread + 1,
          // The note about the files (or a read receipt) goes to the model in the next turns.
          lines: [...p.lines.map((x) => (x.id === line.id && r.userText !== null ? { ...x, content: r.userText } : x)), ...answers.map((x) => ({ ...x, id: nextId() }))],
        }));
        next = { ...next, shared: takeShared(next.shared, state, data.sharedKeys) };
        const donations = r.background?.donations;
        if (donations) next = { ...next, people: next.people.map((p) => (p.background ? { ...p, background: { ...p.background, donations } } : p)) };
        next = deliver(next, r.outbox ?? [], who.label, roleName);
        return r.handoff ? addLine(next, who.id, { role: 'assistant', content: t('— Chat handed over to the team; in a real chat the assistant stops here. —') }) : next;
      });
    } catch (e) {
      // Files that could not be sent come back, so the message can be tried again.
      if (sent.length) {
        setFiles((now) => [...sent, ...now].slice(0, MAX_FILES));
        setText((now) => now || v);
        setRoom((r) => patchPerson(r, who.id, (p) => ({ ...p, lines: p.lines.filter((x) => x.id !== line.id) })));
      }
      const message = e instanceof Error && e.message ? e.message : t('Something went wrong.');
      setRoom((r) => addLine(r, who.id, { role: 'assistant', content: '⚠ ' + message, local: true }));
    }
    setPending(0);
  };

  const runSeed = async (id: string) => {
    try {
      const { flxChatTestSeed: r } = await seed.mutateAsync({ input: { id, state: turnState(me, room.shared, data.sharedKeys) } });
      const problem = payloadError(r, t);
      if (problem) throw new Error(problem);
      setRoom((now) => {
        const people = [...now.people];
        for (const p of r?.tabs ?? []) {
          const tail = tail10(p.phone);
          if (people.some((x) => (tail ? x.tail === tail : x.role === p.role && x.label === p.label))) continue;
          people.push(newPerson({ role: p.role || 'donor', label: p.label || p.name || roleName(p.role || 'donor'), name: p.name || p.label, phone: p.phone }));
        }
        return { ...now, people, shared: { ...now.shared, ...toState(r?.shared) } };
      });
      say(r?.message || t('Sample test data loaded.'));
    } catch (e) {
      fail(e);
    }
  };

  const actions = data.actions.filter((a) => a.role === me.role || a.role === '*');
  const placeholder = me.userId ? t('Write as the staff member…') : me.role !== 'donor' ? t('Write as {r}…', { r: roleName(me.role) }) : t('Write like a donor…');
  return (
    <div className="flxca-cols">
      <Block
        title={t('Test chat')}
        className={'flxca-chatbox flxca-drop' + (drop ? ' is-drop' : '')}
        actions={<Button type="button" variant="outline" size="sm" disabled={pending > 0} onClick={() => setRoom(resetRoom)}>{t('Reset')}</Button>}
      >
        <UsagePanel usage={me.usage} model={model} onModel={setModel} fallback={data.model} extra={data.hasClaude && <CacheSelect value={cache} onChange={setCache} />} />
        <div className="flxca-people-tabs" role="group" aria-label={t('Who are you writing as?')}>
          {room.people.map((p) => (
            <span key={p.id} className={p.id === me.id ? 'is-on' : undefined}>
              <Button type="button" variant="ghost" size="sm" aria-pressed={p.id === me.id} onClick={() => select(p.id)}>
                {p.userId || p.role !== 'donor' ? <UsersRound size={14} aria-hidden="true" /> : <UserRound size={14} aria-hidden="true" />}
                {p.label}
                {p.unread > 0 && <Badge variant="success">{p.unread}</Badge>}
              </Button>
              {room.people.length > 1 && p.id !== pending && (
                <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Close tab') + ': ' + p.label} onClick={() => close(p.id)}><X size={12} /></Button>
              )}
            </span>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setRoom((r) => {
                const next = newPerson({ label: roleName('donor') + ' ' + (r.people.filter((p) => !p.userId && p.role === 'donor').length + 1) });
                return { ...r, people: [...r.people, next], current: next.id };
              })
            }
          >
            <Plus size={14} aria-hidden="true" />
            {t('Contact')}
          </Button>
        </div>
        <div
          onDragOver={(e) => {
            if (![...e.dataTransfer.types].includes('Files')) return;
            e.preventDefault();
            setDrop(true);
          }}
          onDragLeave={(e) => {
            if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setDrop(false);
          }}
          onDrop={(e) => {
            setDrop(false);
            if (!e.dataTransfer.files.length) return;
            e.preventDefault();
            addFiles(e.dataTransfer.files);
          }}
        >
          <div className="flxca-log is-chat" ref={log} role="log" aria-label={t('Test chat')} tabIndex={0}>
            {!me.lines.length && <p className="flxca-hint">{t('Nothing you write here goes to WhatsApp and no records are created. The assistant replies with the real model and the selected instructions.')}</p>}
            {me.lines.map((x) => (
              <TestLine key={x.id} line={x} onCall={setCall} />
            ))}
            {pending === me.id && <div className="flxca-msg is-out is-wait"><p>{t('typing…')}</p></div>}
          </div>
          {drop && <div className="flxca-drop__text">{t('Drop files here')}</div>}
          {files.length > 0 && (
            <ul className="flxca-files">
              {files.map((f) => (
                <li key={f.id} aria-busy={!f.data}>
                  <FileView file={f} />
                  <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Remove') + ': ' + f.name} onClick={() => setFiles((now) => now.filter((x) => x.id !== f.id))}><X size={12} /></Button>
                </li>
              ))}
            </ul>
          )}
          {actions.length > 0 && (
            <div className="flxca-chips">
              {actions.map((a, i) => (
                <Button key={i} type="button" variant="outline" size="xs" disabled={pending > 0} onClick={() => void send(a.text)}>{(a.icon ? a.icon + ' ' : '') + a.label}</Button>
              ))}
            </div>
          )}
          <form className="flxca-composer" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
            <input ref={picker} type="file" multiple hidden accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv" onChange={(e) => { addFiles(e.currentTarget.files); e.currentTarget.value = ''; }} />
            <Button type="button" variant="outline" size="icon" title={t('Attach file (photo, PDF, document)')} aria-label={t('Attach file')} onClick={() => picker.current?.click()}><Paperclip size={16} /></Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="icon" title={t('Send sample contact card')} aria-label={t('Send sample contact card')} disabled={pending > 0}><ContactIcon size={16} /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuLabel>{t('Send sample contact card')}</DropdownMenuLabel>
                {CARDS.map((c) => (
                  <DropdownMenuItem key={c.phone} onSelect={() => void send(text, c)}>
                    <span className="flxca-cardpick"><b>{c.name}</b><small>{c.phone}</small></span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Textarea
              ref={input}
              rows={1}
              value={text}
              placeholder={placeholder}
              aria-label={placeholder}
              onChange={(e) => setText(e.currentTarget.value)}
              onPaste={(e) => {
                if (!e.clipboardData.files.length) return;
                e.preventDefault();
                addFiles(e.clipboardData.files);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(text);
                }
              }}
            />
            <Button type="submit" disabled={pending > 0 || (!text.trim() && !files.length)} aria-busy={pending > 0}>{t('Send')}</Button>
          </form>
        </div>
      </Block>

      <Block title={t('Who are you writing as?')}>
        <Who me={me} roleName={roleName} onChange={patch} onRestart={restart} />
        <p className="flxca-small">{t('Each tab is one person. Records are shared between tabs; a message sent to someone lands in their tab.')}</p>
        {data.seeds.length > 0 && (
          <>
            <h3>{t('Test data')}</h3>
            <div className="flxca-chips">
              {data.seeds.map((s) => (
                <Button key={s.id} type="button" variant="outline" size="sm" title={s.desc} disabled={seed.isPending} onClick={() => void runSeed(s.id)}>{(s.icon ? s.icon + ' ' : '') + (s.label || s.id)}</Button>
              ))}
            </div>
          </>
        )}
        <h3>{t('Thinking')}</h3>
        <SelectField value={'=' + me.think} aria-label={t('Thinking')} onValueChange={(v) => patch({ think: v.slice(1) })}>
          <SelectOption value="=role">{t('Role default')}</SelectOption>
          {data.thinkLevels.map((l) => (
            <SelectOption key={l.value} value={'=' + l.value}>{l.label}</SelectOption>
          ))}
        </SelectField>
        <Check checked={me.trace} onChange={(trace) => patch({ trace })}>{t('Trace message after each turn (not sent to the model)')}</Check>
        <h3>{t('Instructions')}</h3>
        <SelectField value={source} aria-label={t('Instructions')} onValueChange={setSource}>
          <SelectOption value="live">{t('Live instructions')}</SelectOption>
          {draft && <SelectOption value="draft">{draft.label || t('Draft')}</SelectOption>}
          {data.prompt.versions.map((v) => (
            <SelectOption key={v.id} value={'v:' + v.id}>{versionLabel(v, t)}</SelectOption>
          ))}
        </SelectField>
        <Button type="button" variant="link" size="sm" disabled={full.busy} onClick={() => void instructions().then((x) => full.show(x || null, turnState(me, room.shared, data.sharedKeys)), fail)}>{t('Show full text')}</Button>
        <h3>{t('What the assistant knows')}</h3>
        <StateText state={me.state} />
        <BackgroundBox value={me.background} onDonation={(i, status) => setRoom((r) => setDonation(r, i, status))} />
        <Calls calls={me.calls} onOpen={setCall} />
      </Block>
      {call && <CallDialog call={call} onClose={() => setCall(null)} />}
      {full.dialog}
    </div>
  );
}

function Who({ me, roleName, onChange, onRestart }: { me: Person; roleName: (role: string) => string; onChange: (c: Partial<Person>) => void; onRestart: (p: Partial<Person> & { label: string }) => void }) {
  const { t } = useTexts();
  const { data } = useStudio();
  const roles = data.roles.map((r): [string, string] => [r.value, r.label]);
  for (const role of ['staff', 'donor']) if (!roles.some(([v]) => v === role)) roles.unshift([role, roleName(role)]);
  roles.sort((a, b) => Number(b[0] === 'donor') - Number(a[0] === 'donor'));
  const fixed = me.userId > 0;
  return (
    <div className="flxca-grid">
      {data.staff.length > 0 && (
        <Choice
          label={t('Registered person')}
          value={String(me.userId || '')}
          options={[['', t('None · custom person')], ...data.staff.map((u): [string, string] => [String(u.databaseId), u.name])]}
          onChange={(id) => {
            const u = data.staff.find((x) => String(x.databaseId) === id);
            if (u) onRestart({ role: 'staff', userId: u.databaseId, label: u.short || u.name, name: u.short || u.name, phone: u.phone, tail: u.tail });
            else onRestart({ role: me.role, label: roleName(me.role) });
          }}
        />
      )}
      <Choice label={t('Role')} value={me.role} disabled={fixed} options={roles} onChange={(role) => onRestart({ role, label: me.name || roleName(role), name: me.name, phone: me.phone })} />
      <Field label={t('Name')}>
        {(id) => <Input id={id} value={me.name} disabled={fixed} placeholder={t('E.g. Ahmet Yılmaz')} onChange={(e) => onChange({ name: e.currentTarget.value, label: e.currentTarget.value.trim() || roleName(me.role) })} />}
      </Field>
      <Field label={t('Phone')}>
        {(id) => <Input id={id} type="tel" value={me.phone} disabled={fixed} placeholder={t('E.g. +90 532 123 45 67')} onChange={(e) => onChange({ phone: e.currentTarget.value, tail: tail10(e.currentTarget.value) })} />}
      </Field>
      {data.staff.length > 0 && <p className="flxca-small is-wide">{t('If you pick a person, their role, name and phone are used. Otherwise choose any role and enter any name and phone.')}</p>}
    </div>
  );
}

function useToolName(): (tool: string) => string {
  const { t } = useTexts();
  return (tool) => (tool === 'receipt_ai' ? t('receipt pre-check') : tool);
}

function FileView({ file }: { file: Attachment }) {
  return file.thumb ? <img src={file.thumb} alt={file.name} /> : <span className="flxca-file"><b>{file.mime === 'application/pdf' ? 'PDF' : '📄'}</b> {file.name}</span>;
}

function TestLine({ line: x, onCall }: { line: Line; onCall: (c: Call) => void }) {
  const { t } = useTexts();
  const toolName = useToolName();
  const note = x.role === 'trace' ? t('Trace · not sent to the model') : x.auto ? (x.from ? t('Automation · from the {p} tab', { p: x.from }) : t('System message')) : '';
  const words = x.show ?? x.content;
  return (
    <div className={'flxca-msg ' + (x.role === 'user' ? 'is-in' : 'is-out') + (x.role === 'trace' ? ' is-trace' : '')}>
      {note && <small>{note}</small>}
      <div>
        {x.files?.map((f) => <FileView key={f.id} file={f} />)}
        {x.contact && <span className="flxca-card-in"><UserRound size={18} aria-hidden="true" /><span><b>{x.contact.name}</b><small>{x.contact.phone}</small></span></span>}
        {x.image?.startsWith('data:image/png;base64,') ? <img src={x.image} alt={t('Image')} /> : words && <p>{words}</p>}
        {x.downloads?.map((d, i) => (
          <a key={i} href={d.data} download={d.name}><Download size={14} aria-hidden="true" /> {d.name || t('Download')}</a>
        ))}
      </div>
      {x.calls && x.calls.length > 0 && (
        <div className="flxca-tools">
          {x.calls.map((c, i) => (
            <Button key={i} type="button" variant={c.ok ? 'outline' : 'destructive'} size="xs" title={t('Details')} onClick={() => onCall(c)}>
              <Wrench size={12} aria-hidden="true" />
              {toolName(c.tool) + (c.ok ? '' : ' ✕')}
            </Button>
          ))}
        </div>
      )}
      {x.usage && <UsageLine usage={x.usage} />}
    </div>
  );
}

function Calls({ calls, onOpen }: { calls: Call[]; onOpen: (c: Call) => void }) {
  const { t } = useTexts();
  const toolName = useToolName();
  const count = new Map<string, number>();
  for (const c of calls) count.set(c.tool, (count.get(c.tool) ?? 0) + 1);
  return (
    <>
      <h3>{t('Tool calls')}{calls.length > 0 && ' (' + calls.length + ')'}</h3>
      {!calls.length ? (
        <p className="flxca-small">{t('No tools called yet. Calls are listed here; click one to see what was sent and what came back.')}</p>
      ) : (
        <>
          <p className="flxca-badges">{[...count].map(([tool, n]) => <Badge key={tool} variant="secondary">{toolName(tool)} ×{n}</Badge>)}</p>
          <ul className="flxca-calls">
            {[...calls].reverse().map((c, i) => (
              <li key={i}>
                <Button type="button" variant="ghost" size="sm" onClick={() => onOpen(c)}>
                  <small>#{c.turn}</small>
                  <span>{toolName(c.tool)}</span>
                  <Badge variant={c.ok ? 'success-light' : 'destructive-light'}>{c.ok ? '✓' : '✕'}</Badge>
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

const pretty = (v: unknown): string => (Array.isArray(v) && !v.length ? '{}' : (JSON.stringify(v, null, 2) ?? ''));

function CallDialog({ call: c, onClose }: { call: Call; onClose: () => void }) {
  const { t } = useTexts();
  const toolName = useToolName();
  const receipt = c.tool === 'receipt_ai';
  return (
    <ChatDialog title={t('Turn {n} · {t}', { n: c.turn, t: toolName(c.tool) })} className="is-wide" onClose={onClose}>
      <h3>{receipt ? t('File read') : t('Sent by the AI (arguments)')}</h3>
      <pre className="flxca-pre">{pretty(c.args)}</pre>
      <h3>{receipt ? t('Pre-check result') : t('Returned by the system (result)')}</h3>
      <pre className="flxca-pre">{pretty(c.result)}</pre>
    </ChatDialog>
  );
}
