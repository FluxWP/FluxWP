import { useState, type CSSProperties, type ReactNode } from 'react';
import { clampWidth, ColumnMenu, ColumnResize, moveColumn } from './column-controls';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { ListPages, type ListPagesProps } from './List';
import {
  Button, Card, Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
  SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from './reui';
import './data-table.css';

const PRESETS = ['simple', 'standard', 'detailed'] as const;
const FEATURES = ['search', 'filters', 'sorting', 'selection', 'pagination', 'resizing', 'reordering'] as const;
export type DataTablePreset = (typeof PRESETS)[number];
export type DataTableFeature = (typeof FEATURES)[number];

export interface DataTableColumn<Row, Key extends string = string> {
  id: string;
  label: string;
  render: (row: Row, visible: ReadonlySet<string>) => ReactNode;
  sortKey?: Key;
  className?: string;
  /** Locked columns stay visible in their original slot. The first (identity) column is always locked. */
  locked?: boolean;
  minPreset?: DataTablePreset;
}

export interface DataTableProps<Row, Key extends string = string> {
  id: string;
  label: string;
  locale?: string;
  rows: readonly Row[];
  rowId: (row: Row) => string;
  columns: readonly DataTableColumn<Row, Key>[];
  defaultPreset?: DataTablePreset;
  /** Only supplied and allowed features can be turned on in the picker. */
  features?: readonly DataTableFeature[];
  toolbar?: (visible: { search: boolean; filters: boolean }) => ReactNode;
  searchActive?: boolean;
  filtersActive?: boolean;
  sort?: { key: Key; direction: 'ASC' | 'DESC'; onChange: (key: Key) => void };
  selection?: {
    selected: ReadonlySet<string>;
    onChange: (selected: Set<string>) => void;
    label: (row: Row) => string;
    actions?: ReactNode;
    className?: string;
  };
  pagination?: Omit<ListPagesProps, 'id' | 'locale'>;
  status?: ReactNode;
  busy?: boolean;
  cardClassName?: string;
  tableClassName?: string;
}

const TEXT = {
  en: {
    view: 'View', simple: 'Simple', standard: 'Standard', detailed: 'Detailed', columns: 'Columns', tools: 'Tools',
    search: 'Search', filters: 'Filters', sorting: 'Sorting', selection: 'Selection', pagination: 'Pagination',
    resizing: 'Resize columns', reordering: 'Move columns',
    compact: 'Compact rows', grid: 'Grid lines', reset: 'Reset', done: 'Done', all: 'Select this page',
    asc: 'Sort ascending', desc: 'Sort descending', prev: 'Previous page', next: 'Next page', empty: 'No records',
  },
  tr: {
    view: 'Görünüm', simple: 'Sade', standard: 'Standart', detailed: 'Detaylı', columns: 'Sütunlar', tools: 'Araçlar',
    search: 'Arama', filters: 'Filtreler', sorting: 'Sıralama', selection: 'Seçim', pagination: 'Sayfalama',
    resizing: 'Sütun genişliği', reordering: 'Sütun taşıma',
    compact: 'Kompakt satırlar', grid: 'Izgara çizgileri', reset: 'Sıfırla', done: 'Tamam', all: 'Sayfadakileri seç',
    asc: 'Artan sırala', desc: 'Azalan sırala', prev: 'Önceki sayfa', next: 'Sonraki sayfa', empty: 'Kayıt yok',
  },
};

type View = {
  preset: DataTablePreset;
  columns: Record<string, boolean>;
  widths: Record<string, number>;
  order: string[];
  tools: Partial<Record<DataTableFeature, boolean>>;
  compact: boolean;
  grid: boolean;
};
function presetView(preset: DataTablePreset): View {
  return {
    preset, columns: {}, widths: {}, order: [], compact: preset === 'simple', grid: preset === 'detailed',
    tools: preset === 'simple' ? { filters: false, selection: false, pagination: false, resizing: false, reordering: false } : {},
  };
}

function restore(key: string, fallback: DataTablePreset): View {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved && PRESETS.includes(saved.preset)) {
      const view = presetView(saved.preset);
      for (const [id, value] of Object.entries(saved.columns ?? {})) {
        if (typeof value === 'boolean') view.columns[id] = value;
      }
      if (Array.isArray(saved.order)) view.order = saved.order.filter((id: unknown) => typeof id === 'string');
      for (const [id, value] of Object.entries(saved.widths ?? {})) {
        if (typeof value === 'number' && Number.isFinite(value)) view.widths[id] = clampWidth(value);
      }
      for (const id of FEATURES) if (typeof saved.tools?.[id] === 'boolean') view.tools[id] = saved.tools[id];
      if (typeof saved.compact === 'boolean') view.compact = saved.compact;
      if (typeof saved.grid === 'boolean') view.grid = saved.grid;
      return view;
    }
  } catch { /* Private browsing or malformed preferences. */ }
  return presetView(fallback);
}

/** The supplied rows are already filtered, sorted and paged by the server. */
export function DataTable<Row, Key extends string = string>(props: DataTableProps<Row, Key>) {
  return <TableView key={props.id} {...props} />;
}

function TableView<Row, Key extends string>(props: DataTableProps<Row, Key>) {
  const { id, label, rows, rowId, columns, defaultPreset = 'standard', features = FEATURES, busy, pagination, toolbar } = props;
  const locale = (props.locale || (typeof document !== 'undefined' && document.documentElement.lang) || 'en').replace('_', '-');
  const s = /^tr\b/i.test(locale) ? TEXT.tr : TEXT.en;
  const storageKey = 'flx-data-v1:' + id;
  const [view, setView] = useState(() => restore(storageKey, defaultPreset));
  const locked = (col: DataTableColumn<Row, Key>) => col === columns[0] || col.locked;
  const unlocked = columns.filter((col) => !locked(col));
  // Ignore obsolete fields, append new ones, and preserve locked slots across schema changes.
  const ids = new Set([...(features.includes('reordering') ? view.order : []), ...unlocked.map(col => col.id)]);
  const rank = new Map([...ids].map((id, index) => [id, index]));
  unlocked.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  let slot = 0;
  const ordered = columns.map(col => locked(col) ? col : unlocked[slot++]!);
  const shown = ordered.filter((col) => locked(col) || (view.columns[col.id] ?? PRESETS.indexOf(view.preset) >= PRESETS.indexOf(col.minPreset ?? 'standard')));
  const visible = new Set(shown.map((c) => c.id));
  const sortable = columns.filter((c) => c.sortKey !== undefined);
  const available = FEATURES.filter((name) => features.includes(name) && ({
    search: toolbar, filters: toolbar, sorting: props.sort && sortable.length, selection: props.selection, pagination,
    resizing: columns.length, reordering: unlocked.length > 1,
  })[name]);
  // Never strand a server-side search or filter behind a saved preference.
  const pinned = (name: DataTableFeature) => (name === 'search' && props.searchActive) || (name === 'filters' && props.filtersActive);
  const enabled = (name: DataTableFeature) => available.includes(name) && (pinned(name) || view.tools[name] !== false);
  const selection = enabled('selection') ? props.selection : undefined;
  const sort = enabled('sorting') ? props.sort : undefined;
  const movable = enabled('reordering') ? unlocked.filter(col => visible.has(col.id)).map(col => col.id) : [];
  const resizing = enabled('resizing');
  const update = (next: View, reset = false) => {
    if (selection?.selected.size && next.tools.selection === false) selection.onChange(new Set());
    setView(next);
    try {
      if (reset) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, JSON.stringify(next));
    } catch { /* The current view still works without storage. */ }
  };
  const setWidth = (id: string, width?: number) => {
    const widths = { ...view.widths };
    if (width === undefined) delete widths[id];
    else widths[id] = width;
    update({ ...view, widths });
  };
  const menu = (col: DataTableColumn<Row, Key>) => {
    const index = movable.indexOf(col.id);
    const width = resizing ? view.widths[col.id] : undefined;
    if (!(index >= 0 && movable.length > 1) && !width) return null;
    return (
      <ColumnMenu label={col.label} tr={s === TEXT.tr} width={width} onWidth={() => setWidth(col.id)}
        index={index} count={movable.length} onMove={(to) => {
          update({ ...view, order: moveColumn(ordered.map(c => c.id), movable, index, to) });
        }} />
    );
  };
  const picker = (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" className="flx-data__view" variant="outline" size="sm" aria-label={s.view} title={s.view}>
          <SlidersHorizontal aria-hidden /><span className="flx-data__tool-label">{s.view}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="flx-data__dialog">
        <DialogHeader><DialogTitle>{s.view}</DialogTitle><DialogDescription>{label}</DialogDescription></DialogHeader>
        <div className="flx-data__presets" role="group" aria-label={s.view}>
          {PRESETS.map((preset) => (
            <Button type="button" key={preset} size="sm" variant={preset === view.preset ? 'default' : 'outline'}
              aria-pressed={preset === view.preset}
              onClick={() => update({ ...presetView(preset), order: view.order, widths: view.widths })}>{s[preset]}</Button>
          ))}
        </div>
        <fieldset>
          <legend>{s.columns}</legend>
          {ordered.map((col) => (
            <div className="flx-column-option" key={col.id}>
              <label>
                <input type="checkbox" checked={visible.has(col.id)} disabled={locked(col)}
                  onChange={(e) => update({ ...view, columns: { ...view.columns, [col.id]: e.currentTarget.checked } })} />
                {col.label}
              </label>
              {visible.has(col.id) && menu(col)}
            </div>
          ))}
        </fieldset>
        <fieldset>
          <legend>{s.tools}</legend>
          {available.map((name) => (
            <label key={name}>
              <input type="checkbox" checked={enabled(name)} disabled={pinned(name)}
                onChange={(e) => update({ ...view, tools: { ...view.tools, [name]: e.currentTarget.checked } })} />
              {s[name]}
            </label>
          ))}
          {(['compact', 'grid'] as const).map((name) => (
            <label key={name}><input type="checkbox" checked={view[name]}
              onChange={(e) => update({ ...view, [name]: e.currentTarget.checked })} />{s[name]}</label>
          ))}
        </fieldset>
        <div className="flx-data__footer">
          <Button type="button" variant="ghost" onClick={() => update(presetView(defaultPreset), true)}>{s.reset}</Button>
          <DialogClose asChild><Button type="button">{s.done}</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );

  const selected = rows.filter((r) => selection?.selected.has(rowId(r))).length;
  const toggle = (changed: readonly Row[], checked: boolean) => {
    if (!selection) return;
    const next = new Set(selection.selected);
    for (const row of changed) checked ? next.add(rowId(row)) : next.delete(rowId(row));
    selection.onChange(next);
  };
  const ascending = sort?.direction === 'ASC';
  const Direction = ascending ? ArrowUp : ArrowDown;
  const pages = pagination ? Math.ceil(pagination.total / Math.max(1, pagination.per)) : 0;
  const status = props.status || (!rows.length && <p role="status">{s.empty}</p>);
  return (
    <div className="flx-data flx-reui" data-preset={view.preset} data-compact={view.compact} data-grid={view.grid}>
      <div className="flx-data__tools">
        {toolbar?.({ search: enabled('search'), filters: enabled('filters') })}
        {sort && (
          <div className="flx-data__mobile-sort" data-hidden-sort={!shown.some((c) => c.sortKey === sort.key)}>
            <SelectField value={sort.key} aria-label={s.sorting} onValueChange={value => sort.onChange(value as Key)}>
              {sortable.map((col) => <SelectOption key={col.id} value={col.sortKey!}>{col.label}</SelectOption>)}
            </SelectField>
            <Button type="button" size="icon-lg" variant="outline" aria-label={ascending ? s.desc : s.asc} onClick={() => sort.onChange(sort.key)}>
              <Direction aria-hidden />
            </Button>
          </div>
        )}
        {picker}
      </div>
      {status || (
        <>
          {selection && selection.selected.size > 0 && selection.actions}
          <Card className={'flx-data__card ' + (props.cardClassName ?? '')}>
            <Table className={'flx-data__table ' + (props.tableClassName ?? '')} aria-label={label} aria-busy={busy}>
              <TableHeader>
                <TableRow>
                  {selection && (
                    <TableHead scope="col" className={'flx-data__check ' + (selection.className ?? '')}>
                      <label><input type="checkbox" aria-label={s.all} disabled={busy}
                        ref={(el) => { if (el) el.indeterminate = selected > 0 && selected < rows.length; }}
                        checked={selected === rows.length} onChange={(e) => toggle(rows, e.currentTarget.checked)} />
                        <span>{s.all}</span>
                      </label>
                    </TableHead>
                  )}
                  {shown.map((col) => {
                    const key = col.sortKey;
                    const current = sort && sort.key === key;
                    const Icon = current ? Direction : ArrowUpDown;
                    const width = features.includes('resizing') ? view.widths[col.id] : undefined;
                    return (
                      <TableHead key={col.id} scope="col" className={col.className} aria-sort={current ? (ascending ? 'ascending' : 'descending') : undefined}
                        data-sized={width} style={width ? { '--flx-size': width + 'px' } as CSSProperties : undefined}>
                        {sort && key !== undefined ? (
                          <Button className="flx-data__sort" type="button" size={null} variant="ghost" onClick={() => sort.onChange(key)}>
                            {col.label}<Icon aria-hidden />
                          </Button>
                        ) : col.label}
                        {menu(col)}
                        {resizing && <ColumnResize tr={s === TEXT.tr} label={col.label} width={width} onWidth={(value) => setWidth(col.id, value)} />}
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const key = rowId(row);
                  const checked = selection?.selected.has(key);
                  return (
                    <TableRow key={key} data-state={checked ? 'selected' : undefined}>
                      {selection && (
                        <TableCell className={'flx-data__check ' + (selection.className ?? '')}>
                          <input type="checkbox" aria-label={selection.label(row)} checked={checked} disabled={busy} onChange={(e) => toggle([row], e.currentTarget.checked)} />
                        </TableCell>
                      )}
                      {shown.map((col) => (
                        <TableCell key={col.id} className={col.className} data-column={col.id} data-label={col.label}>{col.render(row, visible)}</TableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
      {pagination && (enabled('pagination') ? <ListPages {...pagination} id={id} locale={locale} /> : pages > 1 && (
        <nav className="flx-data__pager" aria-label={s.pagination}>
          <Button type="button" variant="outline" size="icon-lg" disabled={pagination.page <= 1} aria-label={s.prev} onClick={() => pagination.onPage(pagination.page - 1)}><ChevronLeft /></Button>
          <span>{pagination.page} / {pages}</span>
          <Button type="button" variant="outline" size="icon-lg" disabled={pagination.page >= pages} aria-label={s.next} onClick={() => pagination.onPage(pagination.page + 1)}><ChevronRight /></Button>
        </nav>
      ))}
    </div>
  );
}
