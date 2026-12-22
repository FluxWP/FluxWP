// Compositions of the Chatbot settings screen: one setting per call, made of the shared parts.
import { useId, type ReactNode } from 'react';
import { Check } from '@fluxwp/ui';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';

interface Labelled {
  label: string;
  help?: string;
}

export function TextField({ label, help, value, onChange, placeholder, type = 'text', min, max }: Labelled & { value: string | number | null; onChange: (v: string) => void; placeholder?: string; type?: 'text' | 'email' | 'number'; min?: number; max?: number }) {
  return (
    <Field label={label} help={help}>
      <Input type={type} value={value ?? ''} placeholder={placeholder} min={min} max={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function AreaField({ label, help, value, onChange, rows = 3, placeholder }: Labelled & { value: string | null; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return (
    <Field label={label} help={help}>
      <Textarea rows={rows} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function PickField<V extends string>({ label, help, value, options, onChange }: Labelled & { value: V | null; options: ReadonlyArray<readonly [V, string]>; onChange: (v: V) => void }) {
  return (
    <Field label={label} help={help}>
      <SelectField value={value ?? options[0]?.[0] ?? ''} onValueChange={(v) => onChange(v as V)}>
        {options.map(([v, l]) => (
          <SelectOption key={v} value={v}>
            {l}
          </SelectOption>
        ))}
      </SelectField>
    </Field>
  );
}

export function RangeField({ label, value, min, max, unit = 'px', onChange }: { label: string; value: number | null; min: number; max: number; unit?: string; onChange: (v: number) => void }) {
  const v = value ?? min;
  return (
    <Field label={label} aside={<output className="flxcb-out">{v + unit}</output>}>
      <input type="range" className="flxcb-range" min={min} max={max} value={v} onChange={(e) => onChange(Number(e.target.value))} />
    </Field>
  );
}

export function Toggle({ label, help, on, onChange, disabled }: Labelled & { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Check switch checked={on} disabled={disabled} onChange={onChange} note={help}>
      {label}
    </Check>
  );
}

/** One choice out of a few, each as a card with an icon and its explanation. `compact`: only as wide as the text. */
export function Choices<V extends string>({ label, value, options, onChange, compact }: { label: string; value: V | null; options: Array<{ value: V; title: string; text?: string; icon: ReactNode }>; onChange: (v: V) => void; compact?: boolean }) {
  const name = useId();
  return (
    <div className={'flxcb-choices' + (compact ? ' is-compact' : '')} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <Check key={o.value} radio name={name} value={o.value} className="flxcb-choice" checked={value === o.value} onChange={() => onChange(o.value)} note={o.text}>
          <span className="flxcb-choice__t">
            {o.icon}
            {o.title}
          </span>
        </Check>
      ))}
    </div>
  );
}

/** A titled group of settings. */
export function Block({ id, icon, title, desc, children }: { id: string; icon: ReactNode; title: string; desc?: string; children: ReactNode }) {
  return (
    <Card id={id}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2} className="flxcb-block__t">
          {icon}
          {title}
        </CardTitle>
        {desc && <CardDescription>{desc}</CardDescription>}
      </CardHeader>
      <CardContent className="flxcb-stack">{children}</CardContent>
    </Card>
  );
}
