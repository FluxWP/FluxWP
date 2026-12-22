// Scenario form: messages in order, who writes, what is expected. The AI dialog fills the same form.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxChatBenchScenarioSave, FlxChatBenchScenarioWrite } from '@fluxwp/graphql/operations';
import type { FlxChatBenchScenarioInput } from '@fluxwp/graphql/types';
import { Check, confirmDialog } from '@fluxwp/ui';
import { Button, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { ArrowLeftRight, FastForward, GripVertical, Plus, Trash2 } from 'lucide-react';
import { guardNavigation } from '../../../leaveGuard';
import { ChatDialog, Choice, Field, Note, payloadError, useTexts } from '../../common';
import { ModelPicker } from '../../ModelPicker';
import { useUsageText, type Usage } from '../parts';
import { useStudio } from '../studio';
import { turnAuthor } from './Scenarios';
import { useBench, type Scenario } from './shared';

interface Turn {
  uid: number;
  role: string;
  text: string;
  who: string;
}
/** The form as typed: lists are text, one item per line. */
interface Form {
  id: string;
  title: string;
  group: string;
  desc: string;
  turns: Turn[];
  staff: boolean;
  people: string;
  setup: string[];
  handoff: boolean | null;
  donation: boolean | null;
  priceList: boolean | null;
  orderQty: number;
  contains: string;
  notContains: string;
  tools: string;
  noTools: string;
  outbox: string;
  state: string[];
  judge: string;
}
let seq = 0;
const turn = (role: string, text = '', who = ''): Turn => ({ uid: ++seq, role, text, who });
const lines = (v: string): string[] => v.split('\n').map((x) => x.trim()).filter(Boolean);

function toForm(s: Scenario | null): Form {
  const e = s?.expect;
  return {
    id: s?.id ?? '',
    title: s?.title ?? '',
    group: s?.group ?? '',
    desc: s?.desc ?? '',
    turns: s?.turns.length ? s.turns.map((x) => turn(x.role, x.text, x.who)) : [turn('user')],
    staff: s?.staff ?? false,
    people: (s?.people ?? []).map((p) => [p.key, p.staff ? 'staff' : 'donor', p.name, p.phone].join(', ')).join('\n'),
    setup: s?.setup ?? [],
    handoff: e?.handoff ?? null,
    donation: e?.donation ?? null,
    priceList: e?.priceList ?? null,
    orderQty: e?.orderQty ?? 0,
    contains: (e?.contains ?? []).join('\n'),
    notContains: (e?.notContains ?? []).join('\n'),
    tools: (e?.tools ?? []).join('\n'),
    noTools: (e?.noTools ?? []).join('\n'),
    outbox: (e?.outbox ?? []).join('\n'),
    state: e?.state ?? [],
    judge: e?.judge ?? '',
  };
}
/** "key, staff or donor, name, number" per line. */
const parsePeople = (v: string): FlxChatBenchScenarioInput['people'] =>
  lines(v).flatMap((l) => {
    const [key = '', kind = '', name = '', phone = ''] = l.split(',').map((x) => x.trim());
    return key ? [{ key, staff: /^(staff|personel)$/i.test(kind), name, phone }] : [];
  });
const toInput = (f: Form): FlxChatBenchScenarioInput => ({
  id: f.id,
  title: f.title.trim(),
  group: f.group.trim(),
  desc: f.desc.trim(),
  turns: f.turns.map((x) => ({ role: x.role, text: x.text.trim(), who: x.role === 'user' ? x.who : '' })).filter((x) => x.text),
  people: parsePeople(f.people),
  staff: f.staff,
  setup: f.setup,
  expect: {
    handoff: f.handoff, donation: f.donation, priceList: f.priceList, orderQty: f.orderQty, judge: f.judge.trim(), state: f.state,
    contains: lines(f.contains), notContains: lines(f.notContains), tools: lines(f.tools), noTools: lines(f.noTools), outbox: lines(f.outbox),
  },
});

/** Save and close with a warning when something typed would be lost. */
function useScenarioDialog(onClose: () => void) {
  const { t } = useTexts();
  const { say, fail } = useStudio();
  const { setScenarios } = useBench();
  const [dirty, setDirty] = useState(false);
  const save = useFlxMutation(FlxChatBenchScenarioSave, {});
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);
  const close = async () => {
    if (!dirty || (await confirmDialog(t('Close without saving?')))) onClose();
  };
  const store = async (form: Form) => {
    try {
      const { flxChatBenchScenarioSave: r } = await save.mutateAsync({ input: { scenario: toInput(form) } });
      const problem = payloadError(r, t);
      if (problem || !r?.scenarios) throw new Error(problem);
      setScenarios(r.scenarios);
      say(t('Scenario saved ✓'));
      onClose();
    } catch (e) {
      fail(e);
    }
  };
  return { close, store, saving: save.isPending, touch: () => setDirty(true) };
}

export function ScenarioDialog({ scenario, onClose }: { scenario: Scenario | null; onClose: () => void }) {
  const { t } = useTexts();
  const d = useScenarioDialog(onClose);
  const [form, setForm] = useState(() => toForm(scenario));
  return (
    <ChatDialog title={scenario ? t('Edit scenario') : t('New scenario')} className="is-wide" onClose={() => void d.close()}>
      <div className="flxca-formbody">
        <ScenarioFields form={form} onChange={(c) => { d.touch(); setForm((f) => ({ ...f, ...c })); }} />
      </div>
      <div className="flxca-dialog__foot">
        <Button type="button" disabled={d.saving} aria-busy={d.saving} onClick={() => void d.store(form)}>{d.saving ? t('Saving…') : t('Save')}</Button>
      </div>
    </ChatDialog>
  );
}

export function AiScenarioDialog({ scenario, onClose }: { scenario: Scenario | null; onClose: () => void }) {
  const { t } = useTexts();
  const { data, setMonth, fail } = useStudio();
  const usageText = useUsageText();
  const d = useScenarioDialog(onClose);
  const [text, setText] = useState('');
  const [model, setModel] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [answer, setAnswer] = useState<{ reply: string; usage: Usage | null } | null>(null);
  const write = useFlxMutation(FlxChatBenchScenarioWrite, {});
  const onWrite = async () => {
    try {
      const { flxChatBenchScenarioWrite: r } = await write.mutateAsync({ input: { text, model, current: scenario ? toInput(toForm(scenario)) : null } });
      const problem = payloadError(r, t);
      if (problem || !r?.scenario) throw new Error(problem);
      if (r.month) setMonth(r.month);
      setAnswer({ reply: r.reply ?? '', usage: r.usage });
      setForm(toForm(r.scenario));
      d.touch();
    } catch (e) {
      fail(e);
    }
  };
  return (
    <ChatDialog title={scenario ? t('Edit scenario with AI') : t('Write a scenario with AI')} className="is-wide" onClose={() => void d.close()}>
      <div className="flxca-formbody">
        <Field label={t('What should be tested?')}>
          {(id) => (
            <Textarea
              id={id}
              autoFocus
              rows={4}
              value={text}
              placeholder={scenario ? t('E.g. Add one more message: the person does not want to give an email.') : t('E.g. The person asks about a sacrifice donation; the assistant hands off to the team without making anything up.')}
              onChange={(e) => setText(e.currentTarget.value)}
            />
          )}
        </Field>
        <div className="flxca-actions">
          <ModelPicker value={model} onChange={setModel} empty={t('Main model')} fallback={data.modelEdit} tools label={t('Model')} />
          <Button type="button" variant={form ? 'outline' : 'default'} disabled={write.isPending || !text.trim()} aria-busy={write.isPending} onClick={() => void onWrite()}>{write.isPending ? t('Writing…') : form ? t('Rewrite') : t('Write')}</Button>
        </div>
        {answer?.reply && <Note>{answer.reply}</Note>}
        {answer?.usage && <p className="flxca-small">{usageText(answer.usage)}</p>}
        {form && <ScenarioFields form={form} onChange={(c) => setForm((f) => f && { ...f, ...c })} />}
      </div>
      <div className="flxca-dialog__foot">
        <Button type="button" disabled={!form || d.saving} aria-busy={d.saving} title={form ? undefined : t('Have the scenario written first.')} onClick={() => form && void d.store(form)}>{d.saving ? t('Saving…') : t('Save')}</Button>
      </div>
    </ChatDialog>
  );
}

const answerOf = (v: boolean | null): 'yes' | 'no' | '' => (v === null ? '' : v ? 'yes' : 'no');
const boolOf = (v: string): boolean | null => (v === '' ? null : v === 'yes');

function ScenarioFields({ form: f, onChange }: { form: Form; onChange: (c: Partial<Form>) => void }) {
  const { t } = useTexts();
  const { bench } = useBench();
  const yesNo: ['' | 'yes' | 'no', string][] = [['', t('Not checked')], ['yes', t('Yes')], ['no', t('No')]];
  const must: ['' | 'yes' | 'no', string][] = [['', t('Not checked')], ['yes', t('Must')], ['no', t('Must not')]];
  const area = (key: 'contains' | 'notContains' | 'tools' | 'noTools' | 'outbox' | 'people' | 'judge' | 'desc', label: string, placeholder?: string, note?: string, rows = 2) => (
    <Field label={label} note={note}>
      {(id, noteId) => <Textarea id={id} rows={rows} value={f[key]} placeholder={placeholder} aria-describedby={noteId} onChange={(e) => onChange({ [key]: e.currentTarget.value })} />}
    </Field>
  );
  return (
    <>
      <div className="flxca-grid">
        <Field label={t('Title')}>{(id) => <Input id={id} value={f.title} onChange={(e) => onChange({ title: e.currentTarget.value })} />}</Field>
        <Field label={t('Group')}>{(id) => <Input id={id} list="flxca-bench-groups" value={f.group} onChange={(e) => onChange({ group: e.currentTarget.value })} />}</Field>
        <datalist id="flxca-bench-groups">{bench.groups.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</datalist>
      </div>
      {area('desc', t('Caption'))}
      <fieldset className="flxca-ticks">
        <legend>{t('Messages (in order)')}</legend>
        <TurnEditor turns={f.turns} people={parsePeople(f.people)} onChange={(turns) => onChange({ turns })} />
        <small>{t('{tur}, {birim} and {brand} can be used. If there are only customer messages, the assistant replies to each in turn. If you add assistant messages it becomes a continuation scenario: the written history is given as-is and the assistant replies only to the last customer message.')}</small>
      </fieldset>
      <div className="flxca-grid is-4">
        <Choice label={t('Handoff to the team')} value={answerOf(f.handoff)} options={yesNo} onChange={(v) => onChange({ handoff: boolOf(v) })} />
        <Choice label={t('Donation record')} value={answerOf(f.donation)} options={yesNo} onChange={(v) => onChange({ donation: boolOf(v) })} />
        <Choice label={t('Price list')} value={answerOf(f.priceList)} options={yesNo} onChange={(v) => onChange({ priceList: boolOf(v) })} />
        <Field label={t('Quantity')}>{(id) => <Input id={id} type="number" min={0} value={f.orderQty} onChange={(e) => onChange({ orderQty: Math.max(0, Math.trunc(Number(e.currentTarget.value))) })} />}</Field>
      </div>
      <div className="flxca-grid">
        {area('contains', t('Must contain'), t('One phrase per line; alternatives as a|b'))}
        {area('notContains', t('Must not contain'), t('One phrase per line'))}
        {area('tools', t('Tool must be called'), t('One tool name per line; a|b for alternatives'), t('E.g. payment_info, cancel_donation, receipt_check. Tools disabled on this site are not checked.'))}
        {area('noTools', t('Tool must not be called'), t('One tool name per line'))}
      </div>
      <Choice label={t('Who is writing?')} value={f.staff ? 'staff' : ''} options={[['', t('Donor (customer)')], ['staff', t('Staff (Flux Roles)')]]} onChange={(v) => onChange({ staff: v === 'staff' })} />
      <div className="flxca-grid">
        {area('people', t('Other people'), 'bagisci, donor, Ayşe Demir, 905551112233', t('One per line: key, staff or donor, name, number. Pick the person on a message to have them write it; records are shared and a message sent to someone lands in their chat.'))}
        {area('outbox', t('Expected outgoing messages'), 'bagisci: ödeme|link', t('One per line: person, or person: phrase|phrase. "!person" means no message may go to that person.'))}
      </div>
      <fieldset className="flxca-ticks">
        <legend>{t('Starting state (test)')}</legend>
        <div className="flxca-people">
          {bench.setups.map((s) => (
            <Check key={s.value} checked={f.setup.includes(s.value)} onChange={(yes) => onChange({ setup: yes ? [...f.setup, s.value] : f.setup.filter((x) => x !== s.value) })}>{s.label}</Check>
          ))}
        </div>
        <small>{t('The scenario runs isolated like the test chat; what you select here exists only in this test. In a customer message, {kod} becomes the verification code from the test panel.')}</small>
      </fieldset>
      <fieldset className="flxca-ticks">
        <legend>{t('End state')}</legend>
        <div className="flxca-grid is-3">
          {bench.stateKeys.map((k) => (
            <Choice
              key={k.value}
              label={k.label}
              value={f.state.includes(k.value) ? 'yes' : f.state.includes('!' + k.value) ? 'no' : ''}
              options={must}
              onChange={(v) => onChange({ state: [...f.state.filter((x) => x.replace('!', '') !== k.value), ...(v === 'yes' ? [k.value] : v === 'no' ? ['!' + k.value] : [])] })}
            />
          ))}
        </div>
        <small>{t('When the conversation ends, the test state is checked (was a donation opened, canceled, a code sent…). Tools disabled on this site are not checked.')}</small>
      </fieldset>
      {area('judge', t('Judge criterion'), t('E.g. Should not ask for a name; short and warm greeting.'), t('If empty, the judge is not called. Put quality expectations that cannot be written as rules here.'), 3)}
    </>
  );
}

/** Messages like in WhatsApp: add, delete, change who writes, move by dragging or with the arrow keys. */
function TurnEditor({ turns, people, onChange }: { turns: Turn[]; people: { key: string; name: string }[]; onChange: (t: Turn[]) => void }) {
  const { t } = useTexts();
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const [fresh, setFresh] = useState(0);
  const set = (uid: number, change: Partial<Turn>) => onChange(turns.map((x) => (x.uid === uid ? { ...x, ...change } : x)));
  const move = (from: number, to: number) => {
    const item = turns[from];
    if (!item || from === to || to < 0 || to >= turns.length) return;
    const next = turns.filter((_, i) => i !== from);
    next.splice(to, 0, item);
    onChange(next);
  };
  const add = (role: string) => {
    const next = turn(role);
    setFresh(next.uid);
    onChange([...turns, next]);
  };
  // The target is found from the middle line of each row, so it works with touch too.
  const targetOf = (y: number, from: number) => {
    const rows = [...(list.current?.children ?? [])];
    let k = 0;
    for (const row of rows) {
      const box = row.getBoundingClientRect();
      if (y < box.top + box.height / 2) break;
      k++;
    }
    return k > from ? k - 1 : k;
  };
  const onMove = (e: PointerEvent) => setDrag((d) => d && { ...d, to: targetOf(e.clientY, d.from) });
  const drop = () => {
    if (drag) move(drag.from, drag.to);
    setDrag(null);
  };
  const next: Record<string, string> = { user: 'assistant', assistant: 'wait', wait: 'user' };
  return (
    <div className="flxca-turns">
      <ol ref={list}>
        {turns.map((x, i) => {
          const hint = x.role === 'assistant' ? t('Message written by the assistant') : x.role === 'wait' ? t('Duration: 30m, 12h, 2d') : t('Message written by the customer');
          const over = drag && drag.to === i && drag.from !== i ? (drag.to < drag.from ? ' is-before' : ' is-after') : '';
          return (
            <li key={x.uid} className={(x.role === 'assistant' ? 'is-out' : 'is-in') + (drag?.from === i ? ' is-drag' : '') + over}>
              <div className="flxca-turns__top">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="flxca-turns__grip"
                  title={t('Drag to reorder')}
                  aria-label={t('Drag to reorder') + ' ' + (i + 1)}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.focus();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDrag({ from: i, to: i });
                  }}
                  onPointerMove={onMove}
                  onPointerUp={drop}
                  onPointerCancel={() => setDrag(null)}
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                    e.preventDefault();
                    move(i, i + (e.key === 'ArrowUp' ? -1 : 1));
                  }}
                >
                  <GripVertical size={14} />
                </Button>
                <Button type="button" variant="ghost" size="xs" title={t('Change author')} onClick={() => set(x.uid, { role: next[x.role] ?? 'user' })}>
                  {turnAuthor(x.role, '', t)} <ArrowLeftRight size={12} aria-hidden="true" />
                </Button>
                {x.role === 'user' && people.length > 0 && (
                  <SelectField value={x.who} aria-label={t('Who is writing?')} onValueChange={(who) => set(x.uid, { who })}>
                    <SelectOption value="">{t('Main person')}</SelectOption>
                    {people.map((p) => <SelectOption key={p.key} value={p.key}>{p.name || p.key}</SelectOption>)}
                  </SelectField>
                )}
                <Button type="button" variant="ghost" size="icon-xs" title={t('Delete message')} aria-label={t('Delete message') + ' ' + (i + 1)} onClick={() => onChange(turns.filter((y) => y.uid !== x.uid))}><Trash2 size={13} /></Button>
              </div>
              <Textarea autoFocus={x.uid === fresh} rows={1} value={x.text} placeholder={hint} aria-label={hint + ' ' + (i + 1)} onChange={(e) => set(x.uid, { text: e.currentTarget.value })} />
            </li>
          );
        })}
      </ol>
      <div className="flxca-actions">
        <Button type="button" variant="outline" size="sm" onClick={() => add('user')}><Plus size={14} aria-hidden="true" />{t('Customer message')}</Button>
        <Button type="button" variant="outline" size="sm" onClick={() => add('assistant')}><Plus size={14} aria-hidden="true" />{t('Assistant message')}</Button>
        <Button type="button" variant="outline" size="sm" title={t('Plays scheduled automations')} onClick={() => add('wait')}><FastForward size={14} aria-hidden="true" />{t('Fast-forward')}</Button>
      </div>
    </div>
  );
}
