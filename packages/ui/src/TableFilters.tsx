import { useState, type ReactNode } from 'react';
import { Ban, Check, ChevronDown, Copy, EllipsisVertical, Filter, FolderPlus, Plus, Trash2, X } from 'lucide-react';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Input,
  Popover, PopoverContent, PopoverTrigger, SelectField, SelectOption } from './reui';
import { tableText } from './table-text';
import { emptyGroup, newRule, operators, ruleCount, textKey, valueFree, type FilterField, type Operator, type Rule, type RuleGroup } from './table-rules';
import './table-filters.css';

type Labels = ReturnType<typeof tableText>;
type Option = { value: string; label: string };
export interface TableFiltersProps {
  fields: readonly FilterField[];
  value: RuleGroup;
  onChange: (value: RuleGroup) => void;
  locale?: string;
  mode?: 'inline' | 'advanced';
}
type Context = { fields: readonly FilterField[]; locale: string; s: Labels };
type Node = RuleGroup | Rule;

// Searchable ReUI popover for both field names and option values.
function Choices({ locale, options, selected = [], multiple, choose, children, label }: {
  locale: string; options: readonly Option[]; selected?: string[]; multiple?: boolean;
  choose: (value: string) => void; children: ReactNode; label: string;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const s = tableText(locale);
  const list = options.filter(x => textKey(x.label, locale).includes(textKey(term, locale)));
  return (
    <Popover open={open} onOpenChange={v => { setOpen(v); setTerm(''); }}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="flx-choice" aria-label={label} align="start">
        <Input type="search" aria-label={s.search} placeholder={s.search + '…'} value={term} onChange={e => setTerm(e.target.value)} />
        {!list.length && <span role="status">{s.emptyRows}</span>}
        {list.map(opt => (
          <Button type="button" key={opt.value} variant="ghost" size="sm" aria-pressed={selected.includes(opt.value)}
            onClick={() => { choose(opt.value); if (!multiple) { setOpen(false); setTerm(''); } }}>
            {opt.label}{selected.includes(opt.value) && <Check aria-hidden />}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function RuleActions({ node, replace, duplicate, remove, s, depth }: {
  node: Node; replace: (next: Node) => void; duplicate: () => void; remove: () => void; s: Labels; depth: number;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={s.tools} aria-pressed={!!node.negate}>
          {node.negate ? <Ban aria-hidden /> : <EllipsisVertical aria-hidden />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={duplicate}><Copy />{s.duplicate}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => replace({ ...node, negate: !node.negate })}><Ban />{s.negate}{node.negate && <Check />}</DropdownMenuItem>
        {depth < 3 && !('items' in node) && <DropdownMenuItem onSelect={() => replace({ join: 'and', items: [node] })}><FolderPlus />{s.wrap}</DropdownMenuItem>}
        <DropdownMenuItem variant="destructive" onSelect={remove}><Trash2 />{s.remove}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Condition({ ctx, rule, change, actions }: {
  ctx: Context; rule: Rule; change: (rule: Rule) => void; actions: ReactNode;
}) {
  const { fields, s, locale } = ctx;
  const field = fields.find(f => f.id === rule.field);
  if (!field) return <div>{actions}</div>;
  const multi = rule.op === 'any' || rule.op === 'none';
  const values = rule.values;
  const picked = field.options?.filter(opt => values.includes(opt.value)).map(opt => opt.label);
  return (
    <div className="flx-rule" data-negated={!!rule.negate}>
      <SelectField value={field.id} aria-label={s.field} onValueChange={id => change({ ...newRule(fields.find(f => f.id === id)!), negate: !!rule.negate })}>
        {fields.map(f => <SelectOption key={f.id} value={f.id}>{f.label}</SelectOption>)}
      </SelectField>
      <SelectField value={rule.op} aria-label={s.operator} onValueChange={key => {
        const op = key as Operator;
        change({ ...rule, op, values: valueFree(op) ? [] : op === 'any' || op === 'none' ? values : values.slice(0, 1) });
      }}>
        {operators(field).map(op => <SelectOption key={op} value={op}>{s[op]}</SelectOption>)}
      </SelectField>
      {!valueFree(rule.op) && (field.type === 'option' ? (
        <Choices label={s.value} locale={locale} selected={values} options={field.options ?? []} multiple={multi}
          choose={v => change({ ...rule, values: !multi ? [v] : values.includes(v) ? values.filter(x => x !== v) : [...values, v] })}>
          <Button type="button" variant="ghost" size="sm" aria-label={s.value} title={picked?.join(', ')}>
            <span>{picked?.length ? picked.join(', ') : s.value}</span>
          </Button>
        </Choices>
      ) : (
        <Input aria-label={s.value} type={field.type} step={field.type === 'number' ? 'any' : undefined}
          placeholder={s.value} value={values[0] ?? ''} onChange={e => change({ ...rule, values: [e.target.value] })} />
      ))}
      {actions}
    </div>
  );
}

function Add({ ctx, onAdd, children }: { ctx: Context; onAdd: (rule: Rule) => void; children: ReactNode }) {
  return <Choices label={ctx.s.field} locale={ctx.locale} options={ctx.fields.map(f => ({ value: f.id, label: f.label }))}
    choose={id => onAdd(newRule(ctx.fields.find(f => f.id === id)!))}>{children}</Choices>;
}

function Group({ ctx, group, onChange, depth = 0, inline = false }: {
  ctx: Context; group: RuleGroup; onChange: (group: RuleGroup) => void; depth?: number; inline?: boolean;
}) {
  const { s } = ctx;
  const { items } = group;
  const edit = (index: number, ...updates: Node[]) => {
    const next = items.slice();
    next.splice(index, 1, ...updates);
    onChange({ ...group, items: next });
  };
  const append = (node: Node) => onChange({ ...group, items: [...items, node] });
  const rules = items.map((node, i) => {
    const replace = (value: Node) => edit(i, value);
    const actions = <RuleActions node={node} s={s} depth={depth} replace={replace}
      duplicate={() => edit(i, node, node)} remove={() => edit(i)} />;
    return (
      <div className="flx-rule-line" key={i}>
        {i === 1 && <Button type="button" size="sm" variant="outline" className="flx-rule-join"
          onClick={() => onChange({ ...group, join: group.join === 'and' ? 'or' : 'and' })}>
          {s[group.join]}<ChevronDown aria-hidden />
        </Button>}
        {i > 1 && <span className="flx-rule-join">{s[group.join]}</span>}
        {'items' in node ? (
          <div className="flx-subgroup" data-negated={!!node.negate}>
            {actions}<Group ctx={ctx} group={node} onChange={replace} depth={depth + 1} />
          </div>
        ) : <Condition ctx={ctx} rule={node} change={replace} actions={actions} />}
      </div>
    );
  });
  if (inline) return <div className="flx-rule-chips">{rules}</div>;
  return (
    <div className="flx-rule-group">
      {rules.length ? rules : <div className="flx-rules-empty"><Filter aria-hidden />{s.noRules}</div>}
      <div className="flx-rule-buttons">
        <Add ctx={ctx} onAdd={append}>
          <Button type="button" variant="outline" size="sm"><Plus />{s.add}</Button>
        </Add>
        {depth < 3 && <Button type="button" variant="outline" size="sm" onClick={() => append(emptyGroup())}><FolderPlus />{s.group}</Button>}
      </div>
    </div>
  );
}

export function TableFilters({ fields, value, onChange, locale = 'en', mode = 'inline' }: TableFiltersProps) {
  const s = tableText(locale);
  const ctx = { s, fields, locale };
  const [advanced, setAdvanced] = useState(mode === 'advanced');
  const [open, setOpen] = useState(false);
  const grouped = value.items.some(item => 'items' in item);
  const panel = advanced || grouped;
  const count = ruleCount(value);
  const trigger = (
    <Button type="button" variant="outline" size="sm" aria-label={s.filters} title={s.filters} className="flx-rules-toggle">
      <Filter aria-hidden /><span className="flx-data__tool-label">{s.filters}</span>
      {count > 0 && <span className="flx-filters__count">{count.toLocaleString(locale.replace('_', '-'))}</span>}
    </Button>
  );
  const change = (group: RuleGroup) => {
    if (!panel && group.items.some(item => 'items' in item)) { setAdvanced(true); setOpen(true); }
    onChange(group);
  };
  return (
    <div className="flx-rules">
      {!panel && value.items.length > 0 && <Group inline ctx={ctx} group={value} onChange={change} />}
      {!panel ? <Add ctx={ctx} onAdd={r => change({ ...value, items: [...value.items, r] })}>{trigger}</Add> : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent className="flx-rule-popup" align="start" aria-label={s.advanced}>
            <Group ctx={ctx} group={value} onChange={change} />
            <div className="flx-rule-buttons">
              <Button type="button" variant="ghost" size="sm" onClick={() => change(emptyGroup())}>{s.clear}</Button>
              <Button type="button" size="sm" onClick={() => setOpen(false)}>{s.done}</Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
      {!grouped && <Button type="button" size="icon-sm" variant="ghost" aria-label={advanced ? s.inline : s.advanced}
        title={advanced ? s.inline : s.advanced} onClick={() => { setAdvanced(!advanced); setOpen(!advanced); }}>
        {advanced ? <Filter /> : <FolderPlus />}
      </Button>}
      {value.items.length > 0 && <Button variant="ghost" type="button" size="sm" aria-label={s.clear} onClick={() => change(emptyGroup())}>
        <X /><span className="flx-data__tool-label">{s.clear}</span>
      </Button>}
    </div>
  );
}
