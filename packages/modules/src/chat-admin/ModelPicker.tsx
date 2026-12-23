// Model choice shared by the settings and the assistant: provider, search, families, price range, and an id typed by hand.
import { useMemo, useState, type KeyboardEvent } from 'react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxChatAiModels } from '@fluxwp/graphql/operations';
import type { FlxChatAiModelsQuery } from '@fluxwp/graphql/types';
import { Loading } from '@fluxwp/ui';
import { Badge, Button, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Check, ChevronDown } from 'lucide-react';
import { FormDialog } from '../parts';
import { errorText, useTexts, type T } from './common';

type Model = FlxChatAiModelsQuery['flxChatAiModels']['models'][number];

const LIMIT = 250;
const providerOf = (id: string) => (id.startsWith('claude:') ? 'anthropic' : 'openrouter');
const isFree = (m: Model) => m.priceIn === 0 && m.priceOut === 0;
const money = (v: number) => '$' + (v === 0 ? '0' : v < 1 ? v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') : v.toFixed(2).replace(/\.00$/, ''));
const price = (m: Model, t: T) => (isFree(m) ? t('Free') : money(m.priceIn) + ' / ' + money(m.priceOut));
const shortName = (m: Model) => (m.family && m.name.startsWith(m.family + ': ') ? m.name.slice(m.family.length + 2) : m.name || m.id);
const contextText = (n: number) => (n >= 1_000_000 ? String(Math.round(n / 100_000) / 10) + 'M' : String(Math.round(n / 1000)) + 'K');
const number = (v: string): number | null => {
  const n = Number.parseFloat(v.replace(',', '.'));
  return Number.isNaN(n) ? null : n;
};

/** The catalog, read once and kept for the page. */
export function useModels() {
  const q = useFlxQuery(FlxChatAiModels, {}, { staleTime: 600_000 });
  return { models: q.data?.flxChatAiModels.models ?? [], providers: q.data?.flxChatAiModels.providers ?? [], loading: q.isLoading, error: q.error };
}

/** Name of a model id for lists and results. */
export function useModelName(): (id: string) => string {
  const { models } = useModels();
  return useMemo(() => {
    const names = new Map(models.map((m) => [m.id, shortName(m)]));
    return (id: string) => names.get(id) ?? id;
  }, [models]);
}

interface PickerProps {
  value: string;
  onChange: (id: string) => void;
  /** Text of the empty choice. Without it a model must be picked. */
  empty?: string;
  /** Model used when the value is empty; its name is added to the empty choice. */
  fallback?: string;
  tools?: boolean;
  vision?: boolean;
  id?: string;
  'aria-describedby'?: string;
  label: string;
}

export function ModelPicker({ value, onChange, empty, fallback, tools, vision, id, label, 'aria-describedby': describedBy }: PickerProps) {
  const { t } = useTexts();
  const { models } = useModels();
  const [open, setOpen] = useState(false);
  const current = models.find((m) => m.id === value);
  const base = models.find((m) => m.id === fallback);
  const emptyText = (empty ?? t('Choose a model')) + (fallback ? ' · ' + (base ? shortName(base) : fallback) : '');
  const text = value ? (current ? shortName(current) : value) : emptyText;
  return (
    <>
      <Button id={id} type="button" variant="outline" className="flxca-model" aria-haspopup="dialog" aria-describedby={describedBy} aria-label={label + ': ' + text} title={value || undefined} onClick={() => setOpen(true)}>
        <span>{text}</span>
        {current && <Badge variant={isFree(current) ? 'success-light' : 'secondary'}>{price(current, t)}</Badge>}
        <ChevronDown size={16} aria-hidden="true" />
      </Button>
      {open && (
        <ModelDialog
          title={label}
          value={value}
          emptyText={empty ? emptyText : ''}
          provider={providerOf(value || fallback || '')}
          tools={tools ?? false}
          vision={vision ?? false}
          onClose={() => setOpen(false)}
          onPick={(next) => {
            setOpen(false);
            if (next !== value) onChange(next);
          }}
        />
      )}
    </>
  );
}

interface DialogProps {
  title: string;
  value: string;
  emptyText: string;
  provider: string;
  tools: boolean;
  vision: boolean;
  onPick: (id: string) => void;
  onClose: () => void;
}
type Option = { id: string; title: string; sub: string; right: string; free: boolean };

function ModelDialog({ title, value, emptyText, provider: first, tools, vision, onPick, onClose }: DialogProps) {
  const { t, num } = useTexts();
  const { models, providers, loading, error } = useModels();
  const [picked, setPicked] = useState(first);
  const [query, setQuery] = useState('');
  const [family, setFamily] = useState('all');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [active, setActive] = useState(-1);
  const provider = providers.some((p) => p.value === picked) ? picked : (providers[0]?.value ?? picked);
  const all = models.filter((m) => m.provider === provider && (m.id === value || ((!tools || m.tools) && (!vision || m.vision))));
  const families = useMemo(() => {
    const count = new Map<string, number>();
    for (const m of all) if (m.family) count.set(m.family, (count.get(m.family) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([f]) => f);
  }, [all]);
  const tabs = [{ id: 'all', label: t('All') }, ...(all.some(isFree) ? [{ id: 'free', label: t('Free') }] : []), ...(families.length > 1 ? families.map((f) => ({ id: 'f:' + f, label: f })) : [])];
  const tab = tabs.some((x) => x.id === family) ? family : 'all';
  const text = query.trim().toLowerCase();
  const low = number(min);
  const high = number(max);
  const rows = all
    .filter((m) => {
      if (tab === 'free' && !isFree(m)) return false;
      if (tab.startsWith('f:') && m.family !== tab.slice(2)) return false;
      if (low !== null && m.priceIn < low) return false;
      if (high !== null && m.priceIn > high) return false;
      return !text || (m.id + ' ' + m.name).toLowerCase().includes(text);
    })
    .sort((a, b) => a.priceIn + a.priceOut - b.priceIn - b.priceOut || a.name.localeCompare(b.name));

  const options: Option[] = [];
  if (emptyText && !text) options.push({ id: '', title: emptyText, sub: t('Default'), right: '', free: false });
  for (const m of rows.slice(0, LIMIT)) {
    const sub = [m.family, m.context ? t('{n} context', { n: contextText(m.context) }) : '', m.tools ? t('tools') : '', m.vision ? t('vision') : ''];
    options.push({ id: m.id, title: shortName(m), sub: sub.filter(Boolean).join(' · '), right: price(m, t), free: isFree(m) });
  }
  // An id that is not in the list (a model released today) can be typed by hand.
  const raw = query.trim().replace(/[^A-Za-z0-9._:/~@+-]/g, '');
  if (raw.length > 2 && /[/:-]/.test(raw) && !models.some((m) => m.id === raw)) {
    const id = provider === 'anthropic' && !raw.startsWith('claude:') ? 'claude:' + raw : raw;
    options.push({ id, title: t('Use: {id}', { id }), sub: t('Not in the list, ID entered manually'), right: '', free: false });
  }

  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!options.length) return;
      const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      setActive(next);
      document.getElementById('flxca-model-' + next)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const o = options[active > -1 ? active : 0];
      if (o) onPick(o.id);
    }
  };

  return (
    <FormDialog title={title} size="md" className="flxca-models" onClose={onClose}>
      <div className="flxpt-row flxca-models__find">
        {providers.length > 1 && (
          <SelectField value={provider} aria-label={t('Provider')} onValueChange={(v) => { setPicked(v); setFamily('all'); }}>
            {providers.map((p) => (
              <SelectOption key={p.value} value={p.value}>{p.label}</SelectOption>
            ))}
          </SelectField>
        )}
        <Input
          autoFocus
          type="search"
          autoComplete="off"
          value={query}
          placeholder={t('Search {n} models…', { n: num(all.length) })}
          aria-label={t('Search {n} models…', { n: num(all.length) })}
          aria-controls="flxca-model-list"
          aria-activedescendant={active > -1 ? 'flxca-model-' + active : undefined}
          onChange={(e) => { setQuery(e.target.value); setActive(-1); }}
          onKeyDown={keys}
        />
      </div>
      {tabs.length > 1 && (
        <div className="flxpt-row flxca-models__tabs" role="group">
          {tabs.map((x) => (
            <Button key={x.id} type="button" size="xs" variant={x.id === tab ? 'default' : 'outline'} aria-pressed={x.id === tab} onClick={() => setFamily(x.id)}>
              {x.label}
            </Button>
          ))}
        </div>
      )}
      <div className="flxpt-row flxca-models__price">
        <span>{t('Input price $')}</span>
        <Input inputMode="decimal" value={min} placeholder={t('min')} aria-label={t('Input price $') + ' ' + t('min')} onChange={(e) => setMin(e.target.value)} />
        <span>–</span>
        <Input inputMode="decimal" value={max} placeholder={t('max')} aria-label={t('Input price $') + ' ' + t('max')} onChange={(e) => setMax(e.target.value)} />
        {(low !== null || high !== null) && (
          <Button type="button" variant="link" size={null} onClick={() => { setMin(''); setMax(''); }}>
            {t('Clear')}
          </Button>
        )}
      </div>
      <div className="flxca-models__list" role="listbox" id="flxca-model-list" aria-label={title}>
        {loading && <Loading />}
        {!loading &&
          options.map((o, i) => (
            <Button key={o.id || 'empty'} id={'flxca-model-' + i} type="button" variant="ghost" size={null} role="option" aria-selected={o.id === value} className={'flxca-item' + (i === active ? ' is-active' : '')} onClick={() => onPick(o.id)}>
              <span>
                <b>{o.title}</b>
                {o.sub && <small>{o.sub}</small>}
              </span>
              {o.right && <Badge variant={o.free ? 'success-light' : 'secondary'}>{o.right}</Badge>}
              {o.id === value && <Check size={16} aria-hidden="true" />}
            </Button>
          ))}
        {rows.length > LIMIT && <p className="flxpt-muted">{t('{n} more models; narrow your search.', { n: num(rows.length - LIMIT) })}</p>}
        {!loading && !options.length && <p className="flxpt-muted">{error ? t('Could not load the model list:') + ' ' + errorText(error, t) : t('No matching model.')}</p>}
      </div>
      <p className="flxpt-muted">{t('Price: 1M tokens input / output')}</p>
    </FormDialog>
  );
}
