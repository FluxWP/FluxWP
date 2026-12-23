import { tableText } from './table-text';
import { textKey } from './table-rules';
import { Fragment, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { clampWidth, ColumnMenu, ColumnResize, moveColumn } from './column-controls';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, ListFilter, SlidersHorizontal } from 'lucide-react';
import { ListPages, type ListPagesProps } from './List';
import {
  Button, Card, Input, Popover, PopoverContent, PopoverTrigger,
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
  group?: string;
  filter?: ReactNode;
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
    allowed?: (row: Row) => boolean;
    actions?: ReactNode;
    className?: string;
  };
  pagination?: Omit<ListPagesProps, 'id' | 'locale'>;
  header?: ReactNode;
  summary?: readonly { label: string; value: ReactNode; note?: ReactNode; onClick?: () => void; active?: boolean }[];
  rowClassName?: (row: Row) => string;
  /** The whole row opens its record. The row still needs a link or a button: this is only the larger target for a mouse. */
  onRowClick?: (row: Row, event: MouseEvent<HTMLTableRowElement>) => void;
  expand?: { label: (row: Row) => string; available?: (row: Row) => boolean; render: (row: Row) => ReactNode };
  columnFilters?: { count: number; clear: () => void };
  status?: ReactNode;
  busy?: boolean;
  cardClassName?: string;
  tableClassName?: string;
}

/** Clicks that belong to something inside the row (its links and controls, a window opened from it). */
const ROW_CONTROLS = 'a, button, input, label, select, textarea, [role="menuitem"], .flx-data__check';
const isRowClick = (e: MouseEvent<HTMLTableRowElement>) =>
  e.button === 0 && !e.defaultPrevented && e.target instanceof Element && e.currentTarget.contains(e.target) && !e.target.closest(ROW_CONTROLS);

type View = {
  preset: DataTablePreset;
  columns: Record<string, boolean>;
  widths: Record<string, number>;
  order: string[];
  tools: Partial<Record<DataTableFeature, boolean>>;
  compact: boolean;
  grid: boolean;
  stripes: boolean;
  summary: boolean;
};
function presetView(preset: DataTablePreset): View {
  return {
    preset, summary: false, stripes: false, columns: {}, widths: {}, order: [], compact: preset === 'simple', grid: preset === 'detailed',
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
      if (typeof saved.summary === 'boolean') view.summary = saved.summary;
      if (typeof saved.stripes === 'boolean') view.stripes = saved.stripes;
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
  const s = tableText(locale);
  const [settings, setSettings] = useState(false);
  const [filterRow, setFilterRow] = useState(false);
  const [expanded, setExpanded] = useState<string>();
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('');
  const grouped = columns.some(col => col.group);
  const groups = [...new Set(columns.map(c => c.group || s.details))];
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
      <ColumnMenu label={col.label} locale={locale} width={width} onWidth={() => setWidth(col.id)}
        index={index} count={movable.length} onMove={(to) => {
          update({ ...view, order: moveColumn(ordered.map(c => c.id), movable, index, to) });
        }} />
    );
  };
  const options = ordered.filter(c => term ? textKey(c.label, locale).includes(textKey(term, locale))
    : !category || (c.group || s.details) === category);
  const checkboxes = options.map(col => (
    <div className="flx-column-option" key={col.id}>
      <label>
        <input type="checkbox" checked={visible.has(col.id)} disabled={locked(col)}
          onChange={e => update({ ...view, columns: { ...view.columns, [col.id]: e.currentTarget.checked } })} />
        {col.label}
      </label>
      {visible.has(col.id) && menu(col)}
    </div>
  ));
  const picker = (
    <div className="flx-data__actions">
      {props.columnFilters && <Button type="button" variant="outline" size="icon" title={s.row} aria-label={s.row}
        aria-expanded={filterRow} className="flx-data__rowtoggle" onClick={() => setFilterRow(!filterRow)}>
        <ListFilter />{props.columnFilters.count > 0 && <span>{props.columnFilters.count.toLocaleString(locale)}</span>}
      </Button>}
      {grouped && <Popover onOpenChange={() => { setTerm(''); setCategory(''); }}>
        <PopoverTrigger asChild>
          <Button variant="outline" type="button" aria-label={s.columns} title={s.columns} className="flx-data__columns">
            <Columns3 /><span className="flx-data__tool-label">{s.columns}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="flx-data__chooser flx-data__dialog" aria-label={s.columns}>
          <div className="flx-data__column-search">
            {category && <Button type="button" variant="ghost" size="icon-sm" aria-label={s.back} onClick={() => { setCategory(''); setTerm(''); }}><ChevronLeft /></Button>}
            <Input type="search" aria-label={s.search} placeholder={s.search + '…'} value={term} onChange={e => setTerm(e.target.value)} />
          </div>
          {category && !term && <strong>{category}</strong>}
          {category || term ? (checkboxes.length ? checkboxes : <span role="status">{s.emptyRows}</span>) : groups.map(group => (
            <Button key={group} type="button" variant="ghost" size="sm" onClick={() => setCategory(group)}>
              {group}<span>{ordered.filter(c => (c.group || s.details) === group && visible.has(c.id)).length.toLocaleString(locale)}</span><ChevronRight />
            </Button>
          ))}
        </PopoverContent>
      </Popover>}
      <Popover open={settings} onOpenChange={setSettings}>
      <PopoverTrigger asChild>
        <Button type="button" className="flx-data__view" variant="outline" aria-label={s.view} title={s.view}>
          <SlidersHorizontal aria-hidden /><span className="flx-data__tool-label">{s.view}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flx-data__dialog" align="end" aria-label={s.view}>
        <strong>{s.view} · {label}</strong>
        <div className="flx-data__presets" role="group" aria-label={s.view}>
          {PRESETS.map((preset) => (
            <Button type="button" key={preset} size="sm" variant={preset === view.preset ? 'default' : 'outline'}
              aria-pressed={preset === view.preset}
              onClick={() => update({ ...presetView(preset), summary: view.summary, order: view.order, widths: view.widths })}>{s[preset]}</Button>
          ))}
        </div>
        {!grouped && <fieldset><legend>{s.columns}</legend>{checkboxes}</fieldset>}
        <fieldset>
          <legend>{s.tools}</legend>
          {available.map((name) => (
            <label key={name}>
              <input type="checkbox" checked={enabled(name)} disabled={pinned(name)}
                onChange={(e) => update({ ...view, tools: { ...view.tools, [name]: e.currentTarget.checked } })} />
              {s[name]}
            </label>
          ))}
          {!!props.summary?.length && <label>
            <input type="checkbox" checked={view.summary} onChange={e => update({ ...view, summary: e.currentTarget.checked })} />
            {s.overview}
          </label>}
          {(['compact', 'grid', 'stripes'] as const).map((name) => (
            <label key={name}><input type="checkbox" checked={view[name]}
              onChange={(e) => update({ ...view, [name]: e.currentTarget.checked })} />{s[name]}</label>
          ))}
        </fieldset>
        <div className="flx-data__footer">
          <Button type="button" variant="ghost" onClick={() => update(presetView(defaultPreset), true)}>{s.reset}</Button>
          <Button type="button" onClick={() => setSettings(false)}>{s.done}</Button>
        </div>
            </PopoverContent>
      </Popover>
    </div>
  );

  const eligible = selection?.allowed ? rows.filter(selection.allowed) : rows;
  const selected = eligible.filter((r) => selection?.selected.has(rowId(r))).length;
  const toggle = (changed: readonly Row[], checked: boolean) => {
    if (!selection) return;
    const next = new Set(selection.selected);
    for (const row of changed) checked ? next.add(rowId(row)) : next.delete(rowId(row));
    selection.onChange(next);
  };
  const ascending = sort?.direction === 'ASC';
  const Direction = ascending ? ArrowUp : ArrowDown;
  const tools = toolbar?.({ search: enabled('search'), filters: enabled('filters') });
  // Without a search and filters a titled table has one line above its columns, not two.
  const titled = !!props.header && !tools;
  const pages = pagination ? Math.ceil(pagination.total / Math.max(1, pagination.per)) : 0;
  const status = props.status || (!rows.length && <p role="status">{s.emptyRows}</p>);
  return (
    <div className="flx-data flx-reui" data-preset={view.preset} data-compact={view.compact} data-grid={view.grid} data-stripes={view.stripes}>
      {titled ? <div className="flx-data__header" data-tools><div>{props.header}</div>{picker}</div>
        : props.header && <div className="flx-data__header">{props.header}</div>}
      {view.summary && !!props.summary?.length && <div className="flx-data__summary">{props.summary.map(item => {
        const body = <><span>{item.label}</span><strong>{item.value}</strong>{item.note && <small>{item.note}</small>}</>;
        return item.onClick ? <button key={item.label} type="button" onClick={item.onClick} aria-pressed={item.active}>{body}</button>
          : <div key={item.label}>{body}</div>;
      })}</div>}
      {(!titled || sort) && <div className="flx-data__tools">
        {tools}
        {sort && (
          <div className="flx-data__mobile-sort" data-hidden-sort={!shown.some((c) => c.sortKey === sort.key)}>
            <SelectField value={sort.key} aria-label={s.sorting} onValueChange={value => sort.onChange(value as Key)}>
              {sortable.map((col) => <SelectOption key={col.id} value={col.sortKey!}>{col.label}</SelectOption>)}
            </SelectField>
            <Button type="button" size="icon" variant="outline" aria-label={ascending ? s.desc : s.asc} onClick={() => sort.onChange(sort.key)}>
              <Direction aria-hidden />
            </Button>
          </div>
        )}
        {!titled && picker}
      </div>}
      {props.columnFilters && filterRow && <div className="flx-data__mobile-fields">
        {ordered.map(col => col.filter && <label key={col.id}>{col.label}{col.filter}</label>)}
        <Button type="button" variant="ghost" onClick={props.columnFilters.clear}>{s.clear}</Button>
      </div>}
      {status && !(props.columnFilters && filterRow) ? status : (
        <>
          {selection && selection.selected.size > 0 && selection.actions}
          <Card className={'flx-data__card ' + (props.cardClassName ?? '')}>
            <Table className={'flx-data__table ' + (props.tableClassName ?? '')} aria-label={label} aria-busy={busy}>
              <TableHeader>
                <TableRow>
                  {selection && (
                    <TableHead scope="col" className={'flx-data__check ' + (selection.className ?? '')}>
                      <label><input type="checkbox" aria-label={s.all} disabled={busy || !eligible.length}
                        ref={(el) => { if (el) el.indeterminate = selected > 0 && selected < eligible.length; }}
                        checked={!!eligible.length && selected === eligible.length} onChange={(e) => toggle(eligible, e.currentTarget.checked)} />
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
                        {resizing && <ColumnResize locale={locale} label={col.label} width={width} onWidth={(value) => setWidth(col.id, value)} />}
                      </TableHead>
                    );
                  })}
                </TableRow>
                {props.columnFilters && filterRow && <TableRow className="flx-data__filter-row">
                  {selection && <TableCell />}
                  {shown.map((col, i) => <TableCell key={col.id}>
                    <div>{col.filter}{i === 0 && <Button type="button" size="sm" variant="ghost" onClick={props.columnFilters!.clear}>{s.clear}</Button>}</div>
                  </TableCell>)}
                </TableRow>}
              </TableHeader>
              <TableBody>
                {status ? <TableRow>
                  <TableCell colSpan={shown.length + Number(!!selection)}>{status}</TableCell>
                </TableRow> : rows.map((row) => {
                  const key = rowId(row);
                  const checked = selection?.selected.has(key);
                  const expandable = props.expand && (props.expand.available?.(row) ?? true);
                  const open = expandable && expanded === key;
                  return (
                    <Fragment key={key}>
                    <TableRow className={props.rowClassName?.(row)} data-state={checked ? 'selected' : undefined}
                      data-link={props.onRowClick ? true : undefined}
                      onClick={props.onRowClick && ((e) => isRowClick(e) && props.onRowClick!(row, e))}>
                      {selection && (
                        <TableCell className={'flx-data__check ' + (selection.className ?? '')}>
                          {(!selection.allowed || selection.allowed(row)) && <input type="checkbox" aria-label={selection.label(row)} checked={checked} disabled={busy} onChange={(e) => toggle([row], e.currentTarget.checked)} />}
                        </TableCell>
                      )}
                      {shown.map((col) => (
                        <TableCell key={col.id} className={col.className} data-column={col.id} data-label={col.label}>
                          {expandable && col === shown[0] ? (
                            <div className="flx-data__identity">
                              <Button type="button" variant="ghost" size="icon-xs" aria-label={s.expand + ' · ' + props.expand!.label(row)}
                                aria-expanded={!!open} onClick={() => setExpanded(open ? undefined : key)}><ChevronRight /></Button>
                              {col.render(row, visible)}
                            </div>
                          ) : col.render(row, visible)}
                        </TableCell>
                      ))}
                    </TableRow>
                    {open && <TableRow className="flx-data__expanded">
                      <TableCell colSpan={shown.length + Number(!!selection)}>{props.expand!.render(row)}</TableCell>
                    </TableRow>}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
      {pagination && (enabled('pagination') ? <ListPages {...pagination} id={id} locale={locale} /> : pages > 1 && (
        <nav className="flx-data__pager" aria-label={s.pagination}>
          <Button type="button" variant="outline" size="icon" disabled={pagination.page <= 1} aria-label={s.prev} onClick={() => pagination.onPage(pagination.page - 1)}><ChevronLeft /></Button>
          <span>{pagination.page} / {pages}</span>
          <Button type="button" variant="outline" size="icon" disabled={pagination.page >= pages} aria-label={s.next} onClick={() => pagination.onPage(pagination.page + 1)}><ChevronRight /></Button>
        </nav>
      ))}
    </div>
  );
}
