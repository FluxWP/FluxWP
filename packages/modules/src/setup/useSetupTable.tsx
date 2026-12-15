import { useMemo, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { TableFilters, emptyGroup, listPerPage, ruleCount, tablePredicate, tableText, type TableField } from '@fluxwp/ui';
import { Input, SelectField, SelectOption } from '@fluxwp/ui/reui';

export type SetupField<Row> = TableField<Row> & {
  compare?: (a: Row, b: Row, collator: Intl.Collator) => number;
};

type Sort = { key: string; direction: 'ASC' | 'DESC' };

/** Both tables operate on a complete collection, with independent page sizes and view preferences. */
export function useSetupTable<Row>(id: string, locale: string, fields: SetupField<Row>[], data: Row[], initial: Sort) {
  const [rules, setRules] = useState(emptyGroup);
  const [quick, setQuick] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(() => listPerPage(id, 10));
  const [sort, setSort] = useState(initial);
  const resetPage = () => setPage(1);
  const activeQuick = Object.values(quick).filter(v => v.trim()).length;
  const rows = useMemo(() => {
    const include = tablePredicate(fields, { join: 'and', items: [rules, ...fields.map(f => ({
      field: f.id, op: f.type === 'text' ? 'contains' as const : 'is' as const, values: [quick[f.id] ?? ''],
    }))] }, locale);
    const list = data.filter(include);
    const field = fields.find(f => f.id === sort.key);
    if (!field) return list;
    const collator = new Intl.Collator(locale.replace('_', '-'), { numeric: true, sensitivity: 'base' });
    const display = (r: Row) => {
      const v = String(field.read(r) ?? '');
      return field.options?.find(x => x.value === v)?.label ?? v;
    };
    const compare = field.compare ?? ((a: Row, b: Row) => collator.compare(display(a), display(b)));
    return list.sort((a, b) => (sort.direction === 'ASC' ? 1 : -1) * compare(a, b, collator));
  }, [data, fields, rules, locale, quick, sort]);
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / per)));

  function filter(field: SetupField<Row>) {
    const change = (v: string) => { setQuick({ ...quick, [field.id]: v }); resetPage(); };
    const value = quick[field.id] ?? '';
    return field.options ? (
      <SelectField aria-label={field.label} value={value} onValueChange={change}>
        <SelectOption value="">{tableText(locale).allValues}</SelectOption>
        {field.options.map(x => <SelectOption key={x.value} value={x.value}>{x.label}</SelectOption>)}
      </SelectField>
    ) : <Input type="search" aria-label={field.label} placeholder={field.label} value={value} onChange={e => change(e.target.value)} />;
  }

  function toolbar(label: string, search: string, setSearch: (v: string) => void, extra?: ReactNode) {
    const change = (v: string) => { setSearch(v); resetPage(); };
    return (tools: { search: boolean; filters: boolean }) => <div className="flxk-filter">
      {tools.search && <label className="flxk-search">
        <Search aria-hidden />
        <Input type="search" value={search} placeholder={label + '…'} aria-label={label}
          onChange={e => change(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') change(''); }} />
      </label>}
      {tools.filters && <TableFilters fields={fields} locale={locale} value={rules} onChange={next => { setRules(next); resetPage(); }} />}
      {extra}
    </div>;
  }

  return {
    rows, filter, toolbar, resetPage, filtered: !!activeQuick || !!ruleCount(rules),
    props: {
      id, locale, rows: rows.slice((current - 1) * per, current * per),
      columnFilters: { count: activeQuick, clear: () => { setQuick({}); resetPage(); } },
      sort: { ...sort, onChange: (key: string) => {
        setSort({ key, direction: sort.key === key && sort.direction === 'ASC' ? 'DESC' : 'ASC' });
        resetPage();
      } },
      pagination: { total: rows.length, per, page: current, onPage: setPage, onPer: (n: number) => { setPer(n); resetPage(); } },
      filtersActive: !!rules.items.length,
    },
  };
}
