import { useId, useRef, useState, type ReactNode } from 'react';
import { ListFilter, Search, X } from 'lucide-react';
import { Button } from './reui/button';
import { Input } from './reui/input';
import './list-filters.css';

export interface ListFiltersProps {
  /** Stable table id, shared with the legacy ListBar open preference. */
  id: string;
  locale?: string;
  chips?: ReactNode;
  search?: false | {
    label: string;
    placeholder?: string;
    value: string;
    onChange: (value: string) => void;
    onSubmit: () => void;
    onClear?: () => void;
  };
  /** Labelled fields, displayed together below the toolbar. */
  children?: ReactNode;
  /** Short controls such as checkbox labels in the panel footer. */
  options?: ReactNode;
  /** Count only the filters that can be cleared in the panel. */
  active?: number;
  onClear?: () => void;
}

/** A DataTable toolbar. Search and filter buttons stay in the same row as the view picker. */
export function ListFilters({ id, locale, chips, search, children, options, active = 0, onClear }: ListFiltersProps) {
  const tr = /^tr(?:$|[-_])/i.test(locale || (typeof document !== 'undefined' && document.documentElement.lang) || 'en');
  const label = tr ? 'Filtreler' : 'Filters';
  const toggleLabel = active ? label + ' (' + active + ')' : label;
  const key = 'flxa-list-' + id;
  const [open, setOpen] = useState(() => {
    try { return sessionStorage.getItem(key) === '1'; } catch { return false; }
  });
  const toggle = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const expand = (next: boolean) => {
    setOpen(next);
    try { sessionStorage.setItem(key, next ? '1' : '0'); } catch { /* Storage is optional. */ }
  };

  return (
    <>
      {chips && <div className="flx-filters__chips">{chips}</div>}
      {search && (
        <form role="search" className="flx-filters__search" onSubmit={e => { e.preventDefault(); search.onSubmit(); }}>
          <Button type="submit" variant="ghost" size="icon-sm" aria-label={search.label} title={search.label}>
            <Search aria-hidden />
          </Button>
          <Input ref={input} type="search" value={search.value} onChange={e => search.onChange(e.currentTarget.value)}
            aria-label={search.label} placeholder={search.placeholder || search.label} />
          {search.onClear && (
            <Button type="button" variant="ghost" size="icon-sm" className="flx-filters__clear-search"
              aria-label={tr ? 'Aramayı temizle' : 'Clear search'} onClick={() => { search.onClear?.(); input.current?.focus(); }}>
              <X aria-hidden />
            </Button>
          )}
        </form>
      )}
      {(children || options) && (
        <>
          <Button ref={toggle} type="button" variant="outline" size="sm" className="flx-filters__toggle"
            aria-label={toggleLabel} title={toggleLabel} aria-controls={panelId} aria-expanded={open}
            onClick={() => expand(!open)}>
            <ListFilter aria-hidden />
            <span className="flx-data__tool-label">{label}</span>
            {active > 0 && <span className="flx-filters__count" aria-hidden>{active}</span>}
          </Button>
          <div id={panelId} className="flx-filters__panel" role="group" aria-label={label} hidden={!open}
            onKeyDown={e => {
              if (e.key === 'Escape' && !e.defaultPrevented && e.target instanceof Node && e.currentTarget.contains(e.target)) {
                e.stopPropagation();
                expand(false);
                toggle.current?.focus();
              }
            }}>
            {open && children && <div className="flx-filters__fields">{children}</div>}
            {open && (options || onClear) && (
              <div className="flx-filters__options">
                {options}
                {onClear && (
                  <Button type="button" variant="ghost" size="sm" className="flx-filters__clear" onClick={onClear}>
                    <X aria-hidden />{tr ? 'Filtreleri temizle' : 'Clear filters'}
                  </Button>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
