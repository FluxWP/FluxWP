// Model id input with suggestions from the model catalog. Without the catalog (the provider does not answer) the id
// can still be typed.
import { useEffect, useId, useState, type ComponentProps } from 'react';
import { FlxAiModels } from '@fluxwp/graphql/operations';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { Input } from '@fluxwp/ui/reui';

export function ModelInput({ value, onValueChange, ...input }: { value: string; onValueChange: (v: string) => void } & Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'list'>) {
  const list = useId();
  const [term, setTerm] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setTerm(value), 300);
    return () => clearTimeout(id);
  }, [value]);
  const q = useFlxQuery(FlxAiModels, { search: term, first: 20 }, { enabled: term.length > 1 });
  return (
    <>
      <Input {...input} list={list} value={value} autoComplete="off" onChange={(e) => onValueChange(e.target.value)} />
      <datalist id={list}>
        {(q.data?.flxAiModels ?? []).map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </datalist>
    </>
  );
}
