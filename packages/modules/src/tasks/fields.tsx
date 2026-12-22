// Ortak parçaların taslak nesnesine yazan biçimleri. Formlar her tuşta çizilmez: değer burada tutulur, değişince bildirilir.
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Check } from '@fluxwp/ui';
import { ColorField, SelectField, SelectOption } from '@fluxwp/ui/reui';

type ChoiceProps = Omit<ComponentProps<typeof SelectField>, 'value' | 'onValueChange' | 'children'> & {
  initial: string | number;
  /** `[değer, ad]` satırları; gruplu listede doğrudan içerik (`children`). */
  options?: readonly (readonly [string | number, string])[];
  children?: ReactNode;
  onPick: (v: string) => void;
};
export function Choice({ initial, options, children, onPick, ...rest }: ChoiceProps) {
  const [v, setV] = useState(String(initial));
  return (
    <SelectField {...rest} value={v} onValueChange={(x) => (setV(x), onPick(x))}>
      {children ??
        options?.map(([value, label]) => (
          <SelectOption key={value} value={value}>
            {label}
          </SelectOption>
        ))}
    </SelectField>
  );
}

export function Toggle({ initial, onPick, ...rest }: Omit<ComponentProps<typeof Check>, 'checked' | 'onChange'> & { initial: boolean; onPick: (on: boolean) => void }) {
  const [on, setOn] = useState(initial);
  return <Check {...rest} checked={on} onChange={(x) => (setOn(x), onPick(x))} />;
}

/** Renk karesi: adı aynı satırdaki metindir. */
export function Swatch({ initial, onPick, label }: { initial: string; onPick: (c: string) => void; label: string }) {
  const [v, setV] = useState(initial);
  return <ColorField swatchOnly value={v} aria-label={label} onValueChange={(x) => (setV(x), onPick(x))} />;
}
