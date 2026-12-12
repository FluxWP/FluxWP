import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SelectField, SelectOption } from './reui/select-field';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './reui/tabs';
import './section-tabs.css';

export type SectionStyle = 'line' | 'segmented' | 'tiles';
/** One choice for the entire host. This only affects screens using the section navigation API. */
export const SectionStyleContext = createContext<SectionStyle>('line');

export interface Section<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: string | number | null;
  hidden?: boolean;
}

export interface SectionNavigation<T extends string> {
  label: string;
  items: readonly Section<T>[];
  current: T;
  onChange: (id: T) => void;
  /** Return from a child view to its parent by selecting the highlighted tab. */
  onReselect?: (id: T) => void;
  onIntent?: (id: T) => void;
  end?: ReactNode;
}

function reveal(node: HTMLElement) {
  // Scroll just the strip. scrollIntoView also moves the admin page and its enclosing portals.
  const list = node.parentElement;
  if (!list || list.scrollWidth <= list.clientWidth) return;
  const box = list.getBoundingClientRect();
  const tab = node.getBoundingClientRect();
  if (tab.left < box.left + 3) list.scrollLeft += tab.left - box.left - 6;
  else if (tab.right > box.right - 3) list.scrollLeft += tab.right - box.right + 6;
}

/** A local panel switcher, separate from links to other pages and filter button groups. */
export function SectionTabs<T extends string>({ items, label, current, onChange, onReselect, onIntent, end, heading, actions, children }:
  SectionNavigation<T> & { heading?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const style = useContext(SectionStyleContext);
  const visible = items.filter(item => !item.hidden);
  const hasHeading = !!heading;
  const [overflow, setOverflow] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const selected = visible.find(item => item.id === current)?.id;
  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => cancel, [selected]);
  const warm = (id: T) => {
    cancel();
    if (onIntent && id !== current) timer.current = window.setTimeout(() => onIntent(id), 135);
  };

  useLayoutEffect(() => {
    const bar = container.current;
    const strip = bar?.querySelector<HTMLElement>('[role="tablist"]');
    if (!bar || !strip) return;
    // Extend only the rule, across the host's real gutters (including a collapsed sidebar or centered page).
    const canvas = style === 'line' && hasHeading ? bar.closest<HTMLElement>('#wpcontent, .main-scroll, main') : null;
    const measure = () => {
      // Use the full bar width so the overflow picker cannot keep itself visible.
      const width = bar.clientWidth - (bar.querySelector<HTMLElement>('.flx-sections__end')?.offsetWidth ?? 0);
      setOverflow(style !== 'tiles' && strip.scrollWidth > width + 1);
      const active = strip.querySelector<HTMLElement>('[aria-selected="true"]');
      if (active) reveal(active);
      if (canvas) {
        const box = bar.getBoundingClientRect();
        const left = canvas.getBoundingClientRect().left + canvas.clientLeft;
        bar.style.setProperty('--section-rule-left', (left - box.left) + 'px');
        bar.style.setProperty('--section-rule-right', (box.right - left - canvas.clientWidth) + 'px');
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    if (canvas) observer.observe(canvas);
    observer.observe(bar);
    observer.observe(strip);
    for (const button of strip.children) observer.observe(button);
    return () => observer.disconnect();
  }, [selected, style, visible.length, hasHeading]);

  if (!selected) return <>{heading}{actions}{children}</>;
  return (
    <Tabs className="flx-sections" data-style={style} data-heading={hasHeading ? '' : undefined} dir={typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'}
      value={selected} activationMode="manual" onValueChange={(id) => {
        cancel();
        if (id !== selected) onChange(id as T);
      }}>
      {heading}
      <div ref={container} className="flx-sections__bar">
        <TabsList variant={style === 'line' ? 'line' : 'default'} aria-label={label} className="flx-sections__list">
          {visible.map(item => (
            <TabsTrigger key={item.id} value={item.id} className="flx-sections__tab"
              onMouseDown={e => {
                if (item.id === selected && e.button === 0 && !e.ctrlKey && !e.metaKey) onReselect?.(item.id);
              }}
              onKeyDown={e => {
                if (item.id === selected && !e.repeat && (e.key === 'Enter' || e.key === ' ')) onReselect?.(item.id);
              }}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') warm(item.id); }}
              onPointerLeave={cancel} onBlur={cancel}
              onFocus={(e) => { reveal(e.currentTarget); warm(item.id); }}>
              {item.icon}
              <span>{item.label}</span>
              {item.badge ? <span className="flx-tab__badge">{item.badge}</span> : null}
            </TabsTrigger>
          ))}
        </TabsList>
        {overflow && (
          <SelectField className="flx-sections__picker" iconOnly value={selected} aria-label={label} onValueChange={id => onChange(id as T)}>
            {visible.map(item => <SelectOption key={item.id} value={item.id}>{item.label}</SelectOption>)}
          </SelectField>
        )}
        {end && <div className="flx-sections__end">{end}</div>}
      </div>
      {actions}
      {visible.map(item => (
        <TabsContent key={item.id} value={item.id} className="flx-sections__panel">
          {item.id === selected ? children : null}
        </TabsContent>
      ))}
    </Tabs>
  );
}
