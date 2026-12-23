import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { PopupLayer } from './layer';
import { useOverlay } from './overlay';

export type SelectOption = {
  value: string;
  label: string;
  /** Başlık altında toplanır (ör. bağış türü → varyasyonları). Aynı grup ardışık gelmese de bir araya alınır. */
  group?: string;
  /** Sağda soluk küçük yazı (ör. fiyat, adet). */
  hint?: string;
  disabled?: boolean;
};

export type SelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: readonly SelectOption[];
  /** Arama kutusu: true her zaman, false hiç; varsayılan 'auto' (8'den çok seçenekte). */
  search?: boolean | 'auto';
  /** Değer seçeneklerde yoksa gösterilecek yazı. */
  placeholder?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  /** Arayüz dili (varsayılan sayfanın dili). */
  locale?: string;
};

const STR: Record<string, [search: string, none: string]> = {
  en: ['Search…', 'No results'],
  tr: ['Ara…', 'Sonuç yok'],
  de: ['Suchen…', 'Keine Treffer'],
  es: ['Buscar…', 'Sin resultados'],
  fr: ['Rechercher…', 'Aucun résultat'],
  'pt-br': ['Pesquisar…', 'Nenhum resultado'],
  ja: ['検索…', '結果がありません'],
  zh: ['搜索…', '无结果'],
  ar: ['بحث…', 'لا توجد نتائج'],
  ru: ['Поиск…', 'Ничего не найдено'],
  lv: ['Meklēt…', 'Nav rezultātu'],
};
function strings(locale: string) {
  const l = locale.toLowerCase().split(/[-_]/)[0]!;
  return STR[l === 'pt' ? 'pt-br' : l] ?? STR.en!;
}
const docLocale = () => (typeof document !== 'undefined' && document.documentElement.lang) || 'en';

/** Aramada büyük/küçük harf ve aksan fark etmez: "sifa" → "Şifa", "kucukbas" → "Küçükbaş". */
export function foldText(s: string): string {
  return s
    .replace(/[İIı]/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

type Row = { kind: 'group'; label: string } | { kind: 'opt'; o: SelectOption; i: number };

/** Grupları bir araya toplar, aramayı uygular. Grup adı eşleşirse grubun bütün seçenekleri görünür. */
export function selectRows(options: readonly SelectOption[], query: string): Row[] {
  const q = foldText(query.trim());
  const words = q ? q.split(/\s+/) : [];
  const hit = (o: SelectOption) => {
    if (!words.length) return true;
    const hay = foldText(`${o.group ?? ''} ${o.label} ${o.hint ?? ''}`);
    return words.every((w) => hay.includes(w));
  };
  const order: string[] = [];
  const byGroup = new Map<string, SelectOption[]>();
  for (const o of options) {
    const g = o.group ?? '';
    if (!byGroup.has(g)) {
      byGroup.set(g, []);
      order.push(g);
    }
    byGroup.get(g)!.push(o);
  }
  const rows: Row[] = [];
  let i = 0;
  for (const g of order) {
    const list = byGroup.get(g)!.filter(hit);
    if (!list.length) continue;
    if (g) rows.push({ kind: 'group', label: g });
    for (const o of list) rows.push({ kind: 'opt', o, i: i++ });
  }
  return rows;
}

function themeOf(el: Element | null): 'dark' | 'light' | undefined {
  const v = el?.closest('[data-theme]')?.getAttribute('data-theme');
  if (v === 'dark' || v === 'light') return v;
  const h = document.documentElement.classList;
  return h.contains('flxa-dark') || h.contains('flxfw-dark') || h.contains('flxg-dark') || h.contains('dark') ? 'dark' : undefined;
}

const NAV_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Home', 'End', 'PageDown', 'PageUp', 'F4']);

/**
 * Ortak açılır liste: arama kutusu, gruplu seçenekler, ekrana göre önce aşağı, yer yoksa yukarı açılır.
 * Tarayıcının `<select>`'i yerine; uzun listeler ekran boyu açılmaz.
 *
 * Tetikleyici sarmalayıcısız gerçek bir `<select>` (tek seçenek: seçili değer); bulunduğu ekranın select stilini
 * (yükseklik, kenarlık, ok, genişlik, `label > select`, form `name`/`required`, fieldset disabled) aynen alır.
 *
 *   <Select value={v} onChange={setV} options={[{ value: '1|', label: 'Tüm seçenekler', group: 'Küçükbaş Kurban' }, …]} />
 */
export function Select({ value, onChange, options, search = 'auto', placeholder, id, name, disabled, required, className, style, locale = docLocale(), ...aria }: SelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxH: number; up: boolean; sheet?: boolean; bottom?: number } | null>(null);
  const sel = useRef<HTMLSelectElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const uid = useId();
  const listId = `${uid}-list`;
  const [tSearch, tNone] = strings(locale);
  const current = options.find((o) => o.value === value);
  const shown = current ? current.label : placeholder ?? (value || '—');
  const hasSearch = search === true || (search === 'auto' && options.length > 8);
  const rows = useMemo(() => selectRows(options, query), [options, query]);
  const opts = useMemo(() => rows.filter((r): r is Extract<Row, { kind: 'opt' }> => r.kind === 'opt'), [rows]);

  const isDisabled = () => !!disabled || !!sel.current?.matches(':disabled');
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    setPos(null);
    setQuery('');
    if (refocus) sel.current?.focus({ preventScroll: true });
  }, []);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const toggle = () => {
    if (open) return close(true);
    sel.current?.focus({ preventScroll: true });
    openUp();
  };
  const openUp = (seed = '') => {
    if (isDisabled()) return;
    setQuery(seed);
    setOpen(true);
  };
  useEffect(() => (open ? useOverlay.getState().pushOverlay() : undefined), [open]);

  // Açılınca seçili satır etkin; arama değişince ilk eşleşen.
  useEffect(() => {
    if (!open) return;
    const k = query ? 0 : opts.findIndex((r) => r.o.value === value);
    setActive(k >= 0 ? k : opts.findIndex((r) => !r.o.disabled));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query]);

  const place = useCallback(() => {
    const s = sel.current;
    const p = pop.current;
    if (!s || !p) return;
    const r = s.getBoundingClientRect();
    const vv = window.visualViewport;
    const vw = window.innerWidth;
    const vh = vv ? vv.height + vv.offsetTop : window.innerHeight;
    // Telefonda alttan açılan pencere (bottom sheet); klavye açılınca görünen alanın üstüne oturur.
    if (vw <= 600) {
      const vis = vv ? vv.height : window.innerHeight;
      setPos({ left: 0, top: 0, width: vw, up: false, sheet: true, maxH: Math.round(vis * 0.85), bottom: Math.max(0, window.innerHeight - vh) });
      return;
    }
    const gap = 6, edge = 8;
    const want = Math.min(p.scrollHeight, 380);
    const below = vh - r.bottom - gap - edge;
    const above = r.top - gap - edge;
    const up = below < Math.min(want, 220) && above > below;
    const maxH = Math.max(120, Math.min(380, up ? above : below));
    const width = Math.min(Math.max(r.width, 240), Math.max(r.width, 440), vw - edge * 2);
    const left = Math.min(Math.max(edge, r.left), vw - width - edge);
    const h = Math.min(want, maxH);
    setPos({ left, width, maxH, up, top: up ? r.top - gap - h : r.bottom + gap });
  }, []);
  useLayoutEffect(() => {
    if (open) place();
  }, [open, place, rows.length]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (t instanceof Element && t.classList.contains('flx-sel-shade')) return; // gölge kendi click'inde kapatır (alttakine tık geçmesin)
      if (!pop.current?.contains(t) && !sel.current?.contains(t)) close(false);
    };
    const re = (e: Event) => {
      if (e.target instanceof Node && pop.current?.contains(e.target)) return;
      place();
    };
    document.addEventListener('mousedown', down, true);
    document.addEventListener('touchstart', down, true);
    window.addEventListener('resize', re);
    window.addEventListener('scroll', re, true);
    window.visualViewport?.addEventListener('resize', re);
    return () => {
      document.removeEventListener('mousedown', down, true);
      document.removeEventListener('touchstart', down, true);
      window.removeEventListener('resize', re);
      window.removeEventListener('scroll', re, true);
      window.visualViewport?.removeEventListener('resize', re);
    };
  }, [open, close, place, hasSearch]);

  const focusPop = useCallback(() => {
    if (hasSearch && window.matchMedia?.('(pointer: fine)').matches) input.current?.focus({ preventScroll: true });
    else pop.current?.focus({ preventScroll: true });
  }, [hasSearch]);
  // Liste yerine oturunca (görünür olunca) odak: masaüstünde arama kutusu, dokunmatikte klavye açılmasın diye liste.
  const placed = pos !== null;
  useEffect(() => {
    if (open && placed) focusPop();
  }, [open, placed, focusPop]);

  useEffect(() => {
    if (!open || active < 0) return;
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, pos]);

  const pick = (o: SelectOption) => {
    if (o.disabled) return;
    close(true);
    if (o.value !== value) onChange(o.value);
  };
  const move = (d: number) => {
    if (!opts.length) return;
    let k = active;
    for (let n = 0; n < opts.length; n++) {
      k = d === Infinity ? opts.length - 1 - n : d === -Infinity ? n : (k + d + opts.length) % opts.length;
      if (!opts[k]!.o.disabled) break;
    }
    setActive(k);
  };
  const popKey = (e: RKeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'ArrowDown') move(1);
    else if (e.key === 'ArrowUp') move(-1);
    else if (e.key === 'PageDown') move(8);
    else if (e.key === 'PageUp') move(-8);
    else if (e.key === 'Home' && !query) move(-Infinity);
    else if (e.key === 'End' && !query) move(Infinity);
    else if (e.key === 'Enter') {
      const r = opts[active];
      if (r) pick(r.o);
    } else if (e.key === 'Escape') close(true);
    else if (e.key === 'Tab') close(true);
    else if (!hasSearch && e.key.length === 1) {
      // Arama kutusu yokken harfe basınca o harfle başlayan seçeneğe git.
      const ch = foldText(e.key);
      const k = opts.findIndex((r, n) => n > active && foldText(r.o.label).startsWith(ch));
      const j = k >= 0 ? k : opts.findIndex((r) => foldText(r.o.label).startsWith(ch));
      if (j >= 0) setActive(j);
      return;
    } else return;
    e.preventDefault();
  };
  const selKey = (e: RKeyboardEvent<HTMLSelectElement>) => {
    if (open) {
      // Odak select'te kaldıysa tuşlar listeye gider.
      if (hasSearch && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setQuery((q) => q + e.key);
        input.current?.focus({ preventScroll: true });
      } else popKey(e);
      return;
    }
    if (NAV_KEYS.has(e.key) || (e.altKey && e.key === 'ArrowDown')) {
      e.preventDefault();
      openUp();
    } else if (hasSearch && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      openUp(e.key);
    }
  };

  const theme = open && typeof document !== 'undefined' ? themeOf(sel.current) : undefined;
  // Pencere başlığı: aria-label ya da select'in <label>'ı ("Bağış türü ve seçeneği").
  const sheetTitle = pos?.sheet ? aria['aria-label'] || labelText(sel.current?.labels?.[0]) : '';
  const host = open && typeof document !== 'undefined' ? (sel.current?.closest('.flux-root') as HTMLElement | null) ?? document.body : null;
  const activeId = active >= 0 && opts[active] ? `${uid}-o${active}` : undefined;
  const popup =
    open && host
      ? createPortal(
          <PopupLayer ref={null} onFocus={focusPop} onClose={() => close(true)}>
          {pos?.sheet ? <div className="flx-sel-shade" data-theme={theme} onClick={() => close(true)} /> : null}
          <div
            ref={pop}
            className={'flx-sel-pop' + (pos?.up ? ' is-up' : '') + (pos?.sheet ? ' is-sheet' : '') + (hasSearch ? ' has-search' : '')}
            role={pos?.sheet ? 'dialog' : undefined}
            aria-modal={pos?.sheet ? true : undefined}
            aria-label={pos?.sheet ? aria['aria-label'] : undefined}
            data-theme={theme}
            tabIndex={-1}
            onKeyDown={popKey}
            onMouseDown={(e) => e.target !== input.current && e.preventDefault()}
            style={pos?.sheet ? { bottom: pos.bottom, maxHeight: pos.maxH } : pos ? { left: pos.left, top: pos.top, width: pos.width, maxHeight: pos.maxH } : { visibility: 'hidden', left: 0, top: 0 }}
          >
            {pos?.sheet ? (
              <div className="flx-sel-sheethead">
                <span className="flx-sel-grab" aria-hidden="true" />
                {sheetTitle ? <b>{sheetTitle}</b> : null}
              </div>
            ) : null}
            {hasSearch ? (
              <div className="flx-sel-search">
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  ref={input}
                  type="search"
                  value={query}
                  placeholder={tSearch}
                  aria-label={tSearch}
                  aria-controls={listId}
                  aria-activedescendant={activeId}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            ) : null}
            <div ref={list} className="flx-sel-list" id={listId} role="listbox" aria-label={aria['aria-label']} aria-labelledby={aria['aria-labelledby']} aria-activedescendant={hasSearch ? undefined : activeId}>
              {rows.length ? (
                rows.map((r, n) =>
                  r.kind === 'group' ? (
                    <div key={'g' + n} className="flx-sel-group" role="presentation">
                      {r.label}
                    </div>
                  ) : (
                    <div
                      key={'o' + n}
                      id={`${uid}-o${r.i}`}
                      data-i={r.i}
                      role="option"
                      aria-selected={r.o.value === value}
                      aria-disabled={r.o.disabled || undefined}
                      className={'flx-sel-opt' + (r.o.group ? ' in-group' : '') + (r.i === active ? ' is-active' : '') + (r.o.value === value ? ' is-on' : '') + (r.o.disabled ? ' is-disabled' : '')}
                      onMouseMove={() => r.i !== active && setActive(r.i)}
                      onClick={() => pick(r.o)}
                    >
                      <span className="flx-sel-opt__label">{r.o.label}</span>
                      {r.o.hint ? <span className="flx-sel-opt__hint">{r.o.hint}</span> : null}
                      {r.o.value === value ? (
                        <svg className="flx-sel-opt__tick" viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="m5 12 5 5L20 7" />
                        </svg>
                      ) : null}
                    </div>
                  ),
                )
              ) : (
                <div className="flx-sel-none">{tNone}</div>
              )}
            </div>
          </div>
          </PopupLayer>,
          host,
        )
      : null;

  return (
    <>
      <select
        ref={sel}
        id={id}
        name={name}
        value={value}
        required={required}
        disabled={disabled}
        className={['flx-sel', open ? 'is-open' : '', className ?? ''].filter(Boolean).join(' ')}
        style={style}
        aria-label={aria['aria-label']}
        aria-labelledby={aria['aria-labelledby']}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onChange={() => {}}
        onKeyDown={selKey}
        onMouseDown={(e) => {
          // Tarayıcının kendi listesi açılmasın.
          e.preventDefault();
          if (e.button !== 0) return;
          toggle();
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = t ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(e) => {
          // Dokunmatikte seçim penceresi açılmasın; kaydırma hareketi açmaz.
          const s0 = touch.current;
          const t = e.changedTouches[0];
          touch.current = null;
          e.preventDefault();
          if (s0 && t && Math.hypot(t.clientX - s0.x, t.clientY - s0.y) > 10) return;
          toggle();
        }}
      >
        <option value={value}>{shown}</option>
      </select>
      {popup}
    </>
  );
}

/** Text of the field's label without the field itself (a wrapping label also holds the select and its options). */
function labelText(label: HTMLLabelElement | undefined): string {
  if (!label) return '';
  const c = label.cloneNode(true) as HTMLElement;
  c.querySelectorAll('select,input,button,textarea').forEach((n) => n.remove());
  return (c.textContent ?? '').trim().slice(0, 80);
}
