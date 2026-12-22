// One form for every settings tab: what changed is kept here, so moving between tabs loses nothing and a save sends
// only the changed fields. Cleaning and limits are the server's; the number boxes only keep the same range.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { FlxChatSettingsFieldsFragment, FlxChatSettingsSaveInput } from '@fluxwp/graphql/types';
import { Check } from '@fluxwp/ui';
import { Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { Field, type Texts } from '../common';
import { ModelPicker } from '../ModelPicker';

export type Settings = FlxChatSettingsFieldsFragment;
export type Line = Settings['connections'][number];
type Plain = keyof Settings & keyof FlxChatSettingsSaveInput;
/** Keys whose value is of the given type. */
type KeyOf<V> = { [K in Plain]: Settings[K] extends V ? K : never }[Plain];
export type Draft = Omit<Partial<Pick<Settings, Plain>>, 'connections' | 'labels'>;

/** A line being edited. The key is only ever written; uid keeps the row while it has no id. */
export interface LineDraft {
  uid: string;
  id: string;
  label: string;
  source: string;
  baseUrl: string;
  instance: string;
  apiKey: string;
  selfChat: boolean;
  saved: Line | null;
}
export interface LabelDraft {
  uid: string;
  id: string;
  name: string;
  color: string;
}

export interface Form extends Texts {
  s: Settings;
  ctx: Settings['context'];
  draft: Draft;
  get: <K extends keyof Draft & keyof Settings>(key: K) => Settings[K];
  set: <K extends keyof Draft & keyof Settings>(key: K, value: Settings[K]) => void;
  lines: LineDraft[];
  setLines: (change: (lines: LineDraft[]) => LineDraft[]) => void;
  labels: LabelDraft[];
  setLabels: (change: (labels: LabelDraft[]) => LabelDraft[]) => void;
  /** Takes the settings a line action returned. */
  store: (s: Settings) => void;
}

const FormContext = createContext<Form | null>(null);
export const FormProvider = FormContext.Provider;
export function useForm(): Form {
  const f = useContext(FormContext);
  if (!f) throw new Error('settings form missing');
  return f;
}

type FieldKey<V> = KeyOf<V> & keyof Draft;
interface Labelled {
  label?: string;
  note?: ReactNode;
  className?: string;
}

export function Tick({ k, note, strong, children }: { k: FieldKey<boolean>; note?: ReactNode; strong?: boolean; children: ReactNode }) {
  const f = useForm();
  return (
    <Check checked={f.get(k)} note={note} onChange={(v) => f.set(k, v)}>
      {strong ? <strong>{children}</strong> : children}
    </Check>
  );
}

export function Text({ k, label, note, className, ph, type = 'text' }: Labelled & { k: FieldKey<string>; ph?: string; type?: 'text' | 'url' | 'tel' | 'time' }) {
  const f = useForm();
  return (
    <Field label={label} note={note} className={className ?? (type === 'time' ? 'is-short' : undefined)}>
      {(id, noteId) => <Input id={id} aria-describedby={noteId} type={type} value={f.get(k)} placeholder={ph} onChange={(e) => f.set(k, e.target.value)} />}
    </Field>
  );
}

export function Area({ k, label, note, className, ph, rows = 3, name }: Labelled & { k: FieldKey<string>; ph?: string; rows?: number; name?: string }) {
  const f = useForm();
  return (
    <Field label={label} note={note} className={className}>
      {(id, noteId) => <Textarea id={id} aria-describedby={noteId} aria-label={label ? undefined : name} rows={rows} value={f.get(k)} placeholder={ph} onChange={(e) => f.set(k, e.target.value)} />}
    </Field>
  );
}

/** The box keeps what is typed; the form takes it once it is a number in range, and leaving the box shows the kept value. */
export function Num({ k, label, note, className, min, max, step }: Labelled & { k: FieldKey<number>; min?: number; max?: number; step?: number }) {
  const f = useForm();
  const value = f.get(k);
  const [text, setText] = useState(String(value));
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!typing) setText(String(value));
  }, [value, typing]);
  const parse = (v: string): number | null => {
    const n = step && step < 1 ? Number.parseFloat(v.replace(',', '.')) : Number.parseInt(v, 10);
    return Number.isNaN(n) ? null : Math.min(max ?? n, Math.max(min ?? n, n));
  };
  return (
    <Field label={label} note={note} className={className ?? 'is-short'}>
      {(id, noteId) => (
        <Input
          id={id}
          aria-describedby={noteId}
          type="number"
          min={min}
          max={max}
          step={step}
          value={text}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          onChange={(e) => {
            setText(e.target.value);
            const n = parse(e.target.value);
            if (n !== null) f.set(k, n);
          }}
        />
      )}
    </Field>
  );
}

export type Choice = readonly [value: string, label: string];

export function Pick({ k, label, note, className, options }: Labelled & { k: FieldKey<string>; options: readonly Choice[] }) {
  const f = useForm();
  return (
    <Field label={label} note={note} className={className}>
      {(id, noteId) => (
        <SelectField id={id} aria-describedby={noteId} value={f.get(k)} onValueChange={(v) => f.set(k, v)}>
          {options.map(([v, l]) => (
            <SelectOption key={v} value={v}>{l}</SelectOption>
          ))}
        </SelectField>
      )}
    </Field>
  );
}

export function Model({ k, label, note, empty, fallback, tools, vision }: Labelled & { k: FieldKey<string>; label: string; empty?: string; fallback?: string; tools?: boolean; vision?: boolean }) {
  const f = useForm();
  return (
    <Field label={label} note={note} className="is-wide">
      {(id) => <ModelPicker id={id} label={label} value={f.get(k)} empty={empty} fallback={fallback} tools={tools} vision={vision} onChange={(v) => f.set(k, v)} />}
    </Field>
  );
}

/** Ticks of a list setting (donation types, content types). */
export function Ticks({ label, note, options, selected, onChange }: { label: string; note?: ReactNode; options: readonly { value: string; label: string }[]; selected: readonly string[]; onChange: (next: string[]) => void }) {
  return (
    <fieldset className="flxca-ticks">
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <Check key={o.value} checked={selected.includes(o.value)} onChange={(on) => onChange(on ? [...selected, o.value] : selected.filter((x) => x !== o.value))}>
            {o.label}
          </Check>
        ))}
      </div>
      {note && <small>{note}</small>}
    </fieldset>
  );
}
