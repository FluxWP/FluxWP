// Tracking › Board (2.49.0): one column per stage (not paid yet, paid, approved, with the partner, file sent,
// closed). A card shows how long it has been in its column (a live timer computed in the browser from `since`,
// no request), its payment, partner, target date and a "proxy consent missing" warning. Moving cards:
// - desktop: drag a card (or the selected cards: click the box, Shift+click a range, Ctrl/⌘+click one more)
//   onto a column; the transition form opens and nothing changes until it is sent (Cancel or Esc = back);
// - mobile: columns are tabs; press and hold a card to start selecting, tap to add, "Move…" picks the column;
// - every card has one button for its next step.
// The form runs every step between the two columns on the server (flxDonationTrackMove); the words come from
// the tracking labels (a preset calls the columns "Proxy given" and so on).
// Live: a Flux Realtime signal (donate.track.*) refetches at once, else it polls every 15 s (60 s hidden); cards
// that arrive in a column (moved by someone else, a payment that came in) are announced above the columns and
// glow for two minutes. A column can be folded into a narrow strip (count stays) and searched on its own.
// Big boards: the board fills the window below the filters and every column scrolls on its own (the page does
// not move); a column renders only the cards in view (@tanstack/react-virtual), cards are memoised and each
// timer ticks by itself, so hundreds of cards stay smooth. Drag and drop is @dnd-kit/core (mouse, pen, touch;
// the column under the pointer and the board edges scroll while dragging). Columns keep at least 280 px and
// scroll horizontally inside the board container when narrower; on phones or below ~600 px they turn into tabs.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import { DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { useVirtualizer } from '@tanstack/react-virtual';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateTrack, FlxDonateTrackBoard, FlxDonationTrackApply, FlxDonationTrackMove } from '@fluxwp/graphql/operations';
import type { FlxDonateTrackBoardQuery, FlxDonationTrackBoardFilter } from '@fluxwp/graphql/types';
import { Check, DatePicker, Loading, Modal, Screen, Select, type TabItem } from '@fluxwp/ui';
import { feedPoll } from '@fluxwp/runtime/src/feed';
import { useHost } from '../host';
import { Go, Ico, useDonate } from './shared';
import { Failed } from './Subscriptions';
import { ProxyLater } from './ProxyLater';
import { FileViewer, type MediaFile } from './FileSend';

const PAGE = 'admin.php?page=flxb-track';
export const COLUMNS = ['pre', 'paid', 'approved', 'sent', 'delivered', 'closed'] as const;
type Col = (typeof COLUMNS)[number];
type B = FlxDonateTrackBoardQuery['flxDonationTrackBoard'];
type Card = B['columns'][number]['items'][number];

/** The board filter of an address (s, type, place, year, late); same as FLXB_Admin::track_board_filter(). */
export function boardFilter(q: URLSearchParams): FlxDonationTrackBoardFilter {
  const f: FlxDonationTrackBoardFilter = {};
  const s = (q.get('s') ?? '').trim();
  if (s) f.search = s;
  const type = Number(q.get('type'));
  if (type > 0) f.typeId = type;
  const place = (q.get('place') ?? '').trim();
  if (place) f.place = place;
  const year = Number(q.get('year'));
  if (year > 1999 && year < 2200) f.year = year;
  const late = q.get('late') ?? '';
  if (late && late !== '0') f.late = true;
  return f;
}

function boardQuery(f: FlxDonationTrackBoardFilter): string {
  const q = new URLSearchParams({ page: 'flxb-track' });
  if (f.search) q.set('s', f.search);
  if (f.typeId) q.set('type', String(f.typeId));
  if (f.place) q.set('place', f.place);
  if (f.year) q.set('year', String(f.year));
  if (f.late) q.set('late', '1');
  return '?' + q.toString();
}

/**
 * Steps between two columns, in order (same as FLXB_Admin_Track_Service::path()); null when that way back is
 * not allowed.
 */
export function path(from: Col, to: Col): string[] | null {
  const a = COLUMNS.indexOf(from);
  const b = COLUMNS.indexOf(to);
  if (a === b) return [];
  if (b > a) {
    // Payment comes from the payment system (cannot drop into "paid"),
    // but staff can move an unpaid item directly forward to approved / sent / delivered / closed.
    if (from === 'pre') return to === 'paid' ? null : ['approve', 'assign', 'done', 'close'].slice(0, b - 1);
    return ['pay', 'approve', 'assign', 'done', 'close'].slice(a, b);
  }
  const back: Record<string, string[]> = {
    'closed>delivered': ['reopen'],
    'sent>approved': ['revoke'],
    'sent>paid': ['revoke', 'reset'],
    'sent>pre': ['revoke', 'reset'],
    'approved>paid': ['reset'],
    'approved>pre': ['reset'],
  };
  return back[from + '>' + to] ?? null;
}

/** "6d 04:12:33", "20:54:21", "42:16"; `days` formats the day part (translated "%1$dd %2$s"). */
export function clock(sec: number, days: (d: number, hms: string) => string): string {
  const s = Math.max(0, Math.floor(sec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const x = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  if (d > 0) return days(d, p(h) + ':' + p(m) + ':' + p(x));
  if (h > 0) return p(h) + ':' + p(m) + ':' + p(x);
  return p(m) + ':' + p(x);
}

/** One shared one-second tick for every timer on the board (only while the page is visible). */
const tick = (() => {
  let now = Date.now() / 1000;
  let id = 0;
  const subs = new Set<() => void>();
  return {
    sub(f: () => void) {
      subs.add(f);
      if (!id)
        id = window.setInterval(() => {
          if (document.visibilityState !== 'visible') return;
          now = Date.now() / 1000;
          subs.forEach((x) => x());
        }, 1000);
      return () => {
        subs.delete(f);
        if (!subs.size && id) {
          window.clearInterval(id);
          id = 0;
        }
      };
    },
    get: () => now,
  };
})();

/** Time in this step of one card, on the server's clock (`skew` = server − browser seconds). */
function Timer({ since, skew, late }: { since: number; skew: number; late: boolean }) {
  const { t } = useDonate();
  const now = useSyncExternalStore(tick.sub, tick.get) + skew;
  const age = now - since;
  return (
    <span className={'flxdn-timer' + (late ? ' is-late' : age > 86400 ? ' is-slow' : '')} title={t('Time in this step')}>
      ⏱ {clock(age, (n, hms) => t('%1$dd %2$s', n, hms))}
    </span>
  );
}

/** Tabs instead of columns: a phone, or a board too narrow for two columns side by side. */
const NARROW_PX = 600;
function useNarrow(el: HTMLElement | null): boolean {
  const [n, setN] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 782px)').matches);
  useEffect(() => {
    const mq = typeof matchMedia !== 'undefined' ? matchMedia('(max-width: 782px)') : null;
    const check = () => setN((mq?.matches ?? false) || (!!el && el.clientWidth < NARROW_PX));
    check();
    const ro = el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    if (ro && el) ro.observe(el);
    mq?.addEventListener('change', check);
    return () => {
      ro?.disconnect();
      mq?.removeEventListener('change', check);
    };
  }, [el]);
  return n;
}

const px = (v: string): number => parseFloat(v) || 0;

/**
 * Room the page keeps under `el`: in-flow content laid out below it (a footer) plus the bottom padding,
 * borders and margins of its ancestors. It never depends on `el`'s own height, so setting the height
 * cannot feed back into the next measurement (a min-height wrapper used to make the board shrink step
 * by step on every resize observation).
 */
function spaceBelow(el: HTMLElement): number {
  let s = 0;
  let n: HTMLElement = el;
  while (n.parentElement && n !== document.body) {
    const bottom = n.getBoundingClientRect().bottom;
    s += px(getComputedStyle(n).marginBottom);
    for (let sib = n.nextElementSibling; sib; sib = sib.nextElementSibling) {
      const c = getComputedStyle(sib);
      if (c.display === 'none' || c.position === 'absolute' || c.position === 'fixed') continue;
      const r = sib.getBoundingClientRect();
      if (r.height <= 0 || r.top < bottom - 1) continue; // beside it (a sidebar), not below
      s += r.height + px(c.marginTop) + px(c.marginBottom);
    }
    const p = n.parentElement;
    const pc = getComputedStyle(p);
    s += px(pc.paddingBottom) + px(pc.borderBottomWidth);
    n = p;
  }
  return s;
}

/** Height that fills the window below `el` (the board does not make the page scroll); null before measuring. */
function useFill(el: HTMLElement | null, deps: unknown[]): number | null {
  const [h, setH] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!el) return;
    const calc = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const next = Math.max(380, Math.floor(window.innerHeight - top - spaceBelow(el) - 4));
      setH((prev) => (prev !== null && Math.abs(prev - next) < 2 ? prev : next));
    };
    calc();
    window.addEventListener('resize', calc);
    const ro = typeof ResizeObserver !== 'undefined' && el.parentElement ? new ResizeObserver(calc) : null;
    if (ro && el.parentElement) ro.observe(el.parentElement);
    return () => {
      window.removeEventListener('resize', calc);
      ro?.disconnect();
    };
  }, [el, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return h;
}

/** Mouse and pen; touch goes to the TouchSensor (press and hold), so a swipe still scrolls the column. */
class MousePenSensor extends PointerSensor {
  static activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: ({ nativeEvent }: { nativeEvent: PointerEvent }) => nativeEvent.pointerType !== 'touch' && nativeEvent.isPrimary && nativeEvent.button === 0,
    },
  ];
}

type Move = { ids: number[]; to: Col };
/** A card that arrived in a column while the board was open. */
type Fresh = { id: number; code: string; name: string; col: Col; at: number };
const FRESH_MS = 120_000;
const FOLDED = 'flxdn-track-folded';

export function Board({ query, notice, tabs, onTab, openId = 0, onOpenItem }: { query: string; notice: ReactNode; tabs: TabItem<string>[]; onTab: (id: string) => void; openId?: number; onOpenItem?: (id: number) => void }) {
  const host = useHost();
  const wp = host.mode === 'wp';
  const { t, tn, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<FlxDonationTrackBoardFilter>(() => boardFilter(new URLSearchParams(query)));
  const [search, setSearch] = useState(filter.search ?? '');
  const [expand, setExpand] = useState<string[]>([]);
  const vars = { filter: Object.keys(filter).length ? filter : undefined, expand: expand.length ? expand : undefined };
  /** Columns whose later-dated cards (target date beyond the early window) are shown; collapsed by default. */
  const [later, setLater] = useState<Col[]>([]);
  const [colQ, setColQ] = useState<Partial<Record<Col, string>>>({});
  const [colOpen, setColOpen] = useState<Col | null>(null);
  const [serverCol, setServerCol] = useState<{ col: Col; q: string } | null>(null);
  if (serverCol) vars.filter = { ...(vars.filter ?? {}), searchColumn: serverCol.col, columnSearch: serverCol.q };
  const q = useFlxQuery(FlxDonateTrackBoard, vars, {
    placeholderData: keepPreviousData,
    refetchInterval: () => feedPoll(host.realtime, typeof document !== 'undefined' && document.hidden ? 60_000 : 15_000),
  });
  const d = q.data?.flxDonationTrackBoard;
  const [folded, setFolded] = useState<Col[]>(() => {
    const v = remember(FOLDED).split(',');
    return COLUMNS.filter((c) => v.includes(c));
  });
  const fold = (c: Col) =>
    setFolded((f) => {
      const n = f.includes(c) ? f.filter((x) => x !== c) : [...f, c];
      remember(FOLDED, n.join(','));
      return n;
    });
  const [fresh, setFresh] = useState<Fresh[]>([]);
  const seen = useRef<Map<number, string> | null>(null);
  const mine = useRef<Set<number>>(new Set());
  const [sel, setSel] = useState<number[]>([]);
  const [move, setMove] = useState<Move | null>(null);
  const [picker, setPicker] = useState(false);
  const [proxyFor, setProxyFor] = useState<number[] | null>(null);
  const [viewer, setViewer] = useState<{ id: number; f: MediaFile } | null>(null);
  const [drag, setDrag] = useState<Col | null>(null);
  const [tab, setTab] = useState<Col>('paid');
  const [picking, setPicking] = useState(false);
  const anchor = useRef<number | null>(null);
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const [wideEl, setWideEl] = useState<HTMLDivElement | null>(null);
  const narrow = useNarrow(rootEl);
  const fill = useFill(wideEl, [narrow]);
  // Server clock minus browser clock, for the timers (they tick by themselves, the board does not re-render).
  const skew = useMemo(() => (d?.now ? d.now - Date.now() / 1000 : 0), [d?.now]);
  const scrollers = useRef(new Map<Col, (id: number) => void>());
  const lists = useRef(new Map<Col, Card[]>());
  const live = useRef<CardApi | null>(null);
  const api = useMemo<CardApi>(
    () => ({
      pick: (e, x, col) => live.current?.pick(e, x, col),
      open: (id) => live.current?.open(id),
      toggle: (id) => live.current?.toggle(id),
      next: (x) => live.current?.next(x),
      proxy: (id) => live.current?.proxy(id),
      hold: (id) => live.current?.hold(id),
      media: (id, f) => live.current?.media(id, f),
    }),
    [],
  );
  const [dragIds, setDragIds] = useState<number[]>([]);
  const sensors = useSensors(useSensor(MousePenSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }));

  useEffect(() => {
    if (!wp || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-track' || u.searchParams.get('item')) return;
    const s = boardQuery(filter);
    if (u.search !== s) history.replaceState(history.state, '', u.pathname + s);
  }, [filter, wp]);

  const cards = useMemo(() => {
    const m = new Map<number, Card>();
    d?.columns.forEach((c) => c.items.forEach((x) => m.set(x.databaseId, x)));
    return m;
  }, [d]);
  // Flux Realtime: an item moved or a gift was paid somewhere: refetch now (the poll above is the safety net).
  useEffect(() => host.realtime?.on('donate.track', () => void q.refetch()), [host.realtime, q.refetch]); // eslint-disable-line react-hooks/exhaustive-deps
  // Cards that arrived in a column since the last load (not the ones this screen moved): announce them.
  useEffect(() => {
    if (!d) return;
    const cur = new Map<number, string>();
    d.columns.forEach((c) => c.items.forEach((x) => cur.set(x.databaseId, c.key)));
    const before = seen.current;
    seen.current = cur;
    if (!before) return;
    const at = Date.now();
    const got: Fresh[] = [];
    d.columns.forEach((c) =>
      c.items.forEach((x) => {
        const was = before.get(x.databaseId);
        if (was === c.key || mine.current.has(x.databaseId)) return;
        if (was === undefined && c.key === 'closed') return;
        got.push({ id: x.databaseId, code: x.code, name: x.beneficiary || x.donor, col: c.key as Col, at });
      }),
    );
    mine.current.clear();
    if (got.length) setFresh((f) => [...got, ...f.filter((o) => !got.some((g) => g.id === o.id))].slice(0, 30));
  }, [d]);
  useEffect(() => {
    if (!fresh.length) return;
    const id = window.setInterval(() => setFresh((f) => f.filter((x) => Date.now() - x.at < FRESH_MS)), 15_000);
    return () => window.clearInterval(id);
  }, [fresh.length]);
  // Search in one column: the loaded cards at once; the server too when the column has more than it shows.
  useEffect(() => {
    const open = (Object.entries(colQ) as [Col, string][]).find(([, v]) => v.trim().length >= 2);
    const h = window.setTimeout(
      () =>
        setServerCol((o) => {
          // Stays on the server once started (its own result has fewer "more"), until the box is cleared.
          const want = open && (o?.col === open[0] || d?.columns.find((c) => c.key === open[0])?.more) ? { col: open[0], q: open[1].trim() } : null;
          return o?.col === want?.col && o?.q === want?.q ? o : want;
        }),
      400,
    );
    return () => window.clearTimeout(h);
  }, [colQ]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cards that are gone (moved by someone else, filtered out) leave the selection.
  useEffect(() => setSel((s) => s.filter((id) => cards.has(id))), [cards]);
  useEffect(() => {
    if (!sel.length) setPicking(false);
  }, [sel.length]);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrackBoard) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrack) });
  };
  const result = (r: { message?: string | null; warning?: boolean | null; errors?: { message: string }[] | null } | null | undefined): boolean => {
    const err = r?.errors?.[0]?.message;
    if (err || !r?.message) {
      told({ kind: 'error', text: err || t('The action could not be completed.') });
      return false;
    }
    told({ kind: r.warning ? 'error' : 'ok', text: r.message });
    return true;
  };
  const mv = useFlxMutation(FlxDonationTrackMove, {
    onMutate: (v) => v.input.ids.forEach((id) => mine.current.add(id)),
    onSuccess: (r) => {
      if (result(r.flxDonationTrackMove)) {
        setMove(null);
        setSel([]);
      }
      refresh();
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });
  const ap = useFlxMutation(FlxDonationTrackApply, {
    onMutate: (v) => v.input.ids.forEach((id) => mine.current.add(id)),
    onSuccess: (r) => {
      result(r.flxDonationTrackApply);
      refresh();
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });

  const patch = (k: keyof FlxDonationTrackBoardFilter, v: string | number | boolean | undefined) => {
    const f: FlxDonationTrackBoardFilter = { ...filter };
    if (v === '' || v === undefined || v === false || v === 0) delete f[k];
    else (f as Record<string, unknown>)[k] = v;
    setFilter(f);
    setSel([]);
  };

  const screen = (body: ReactNode) => (
    <Screen className="flxdn" width="full" icon={host.appIcon} title={d?.title || t('Tracked items')} subtitle={t('From pre-registration to closing, every item. Drag a card or press its button.')} notice={notice} tabs={tabs} tab="board" onTab={onTab}>
      {body}
    </Screen>
  );
  if (!d) return screen(q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />);

  const label = (step: string) => d.steps.find((s) => s.value === step)?.label ?? step;
  const colOf = (id: number) => (cards.get(id)?.column ?? '') as Col | '';
  const can = d.canEdit;

  /** Click on a card: Shift = range in its column, Ctrl/⌘ = add or remove one; in picking mode a tap toggles; plain click opens the detail drawer. */
  const pick = (e: MouseEvent, c: Card, list: Card[]) => {
    const target = e.target as HTMLElement;
    if (target.closest('a, button, input, label, select, textarea')) return;
    if (can && picking) {
      toggle(c.databaseId);
      return;
    }
    if (can && e.shiftKey && anchor.current !== null) {
      const ids = list.map((x) => x.databaseId);
      const a = ids.indexOf(anchor.current);
      const b = ids.indexOf(c.databaseId);
      if (a >= 0 && b >= 0) {
        const range = ids.slice(Math.min(a, b), Math.max(a, b) + 1);
        setSel((s) => Array.from(new Set([...s, ...range])));
        e.preventDefault();
        return;
      }
    }
    if (can && (e.metaKey || e.ctrlKey)) {
      toggle(c.databaseId);
      e.preventDefault();
      return;
    }
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      onOpenItem?.(c.databaseId);
    }
  };
  const toggle = (id: number) => {
    anchor.current = id;
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  /** Ids a drag or a button carries: the selection when the card is in it, else the card alone. */
  const carry = (id: number) => (sel.includes(id) ? sel : [id]);

  const dragStart = (e: DragStartEvent) => {
    const id = Number(e.active.id);
    setDrag(colOf(id) || null);
    setDragIds(carry(id));
    if (!sel.includes(id)) setSel([]);
  };
  const dragEnd = (e: DragEndEvent) => {
    setDrag(null);
    // A drag ends with a click on the card under the pointer: swallow it so the card is not picked.
    const stop = (ev: Event) => (ev.stopPropagation(), ev.preventDefault());
    window.addEventListener('click', stop, true);
    window.setTimeout(() => window.removeEventListener('click', stop, true), 60);
    const to = e.over ? (String(e.over.id) as Col) : null;
    const ids = to ? dragIds.filter((x) => cards.has(x) && colOf(x) !== to) : [];
    setDragIds([]);
    if (to && ids.length) setMove({ ids, to });
  };

  /** One-button next step of a card. */
  const next = (c: Card): { label: string; run: () => void } | null => {
    if (!can) return null;
    const col = c.column as Col;
    if (col === 'pre' || col === 'paid') return { label: label('approve'), run: () => setMove({ ids: carry(c.databaseId), to: 'approved' }) };
    if (col === 'approved') return { label: label('assign'), run: () => setMove({ ids: carry(c.databaseId), to: 'sent' }) };
    if (col === 'sent') return { label: label('done'), run: () => setMove({ ids: carry(c.databaseId), to: 'delivered' }) };
    if (col === 'delivered' && c.status === 'done') return { label: label('delivered'), run: () => ap.mutate({ input: { ids: carry(c.databaseId), step: 'delivered', place: '', note: '' } }) };
    if (col === 'delivered') return { label: label('close'), run: () => setMove({ ids: carry(c.databaseId), to: 'closed' }) };
    return null;
  };

  const shown = narrow ? d.columns.filter((c) => c.key === tab) : d.columns;
  const isNew = (id: number) => fresh.some((f) => f.id === id);
  // The cards get one stable object of actions (memo keeps a card still while the others change).
  live.current = {
    pick: (e, x, col) => pick(e, x, lists.current.get(col) ?? []),
    toggle,
    next: (x) => next(x)?.run(),
    proxy: (id) => setProxyFor([id]),
    hold: (id) => (setPicking(true), toggle(id)),
    open: (id) => onOpenItem?.(id),
    media: (id, f) => setViewer({ id, f }),
  };
  const show = (f: Fresh) => {
    if (narrow) setTab(f.col);
    if (folded.includes(f.col)) fold(f.col);
    window.setTimeout(() => scrollers.current.get(f.col)?.(f.id), 60);
  };
  const match = (x: Card, v: string) => {
    const n = v.trim().toLocaleLowerCase();
    return !n || [x.code, x.beneficiary, x.donor, x.place, x.option].some((s) => s.toLocaleLowerCase().includes(n));
  };
  const selCols = Array.from(new Set(sel.map(colOf))).filter(Boolean) as Col[];

  return screen(
    <div ref={setRootEl} className={'flxdn-board' + (q.isPlaceholderData ? ' is-busy' : '') + (picking ? ' is-picking' : '') + (narrow ? ' is-narrow' : '')}>
      <form
        className="flxdn-bfilters"
        onSubmit={(e) => {
          e.preventDefault();
          patch('search', search.trim());
        }}
      >
        <label className="flxdn-bfilters__search">
          <Ico name="search" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('Code, name, phone, donation no…')} aria-label={t('Search')} />
        </label>
        {d.types.length ? (
          <Select value={String(filter.typeId ?? '')} onChange={(x) => patch('typeId', Number(x) || undefined)} options={[{ value: '', label: t('All types') }, ...d.types]} aria-label={t('Donation type')} />
        ) : null}
        <Select value={filter.place ?? ''} onChange={(x) => patch('place', x)} options={[{ value: '', label: `— ${d.partnerLabel} —` }, ...d.places]} aria-label={d.partnerLabel} />
        <select value={String(filter.year ?? '')} onChange={(e) => patch('year', Number(e.target.value) || undefined)} aria-label={t('Year')}>
          <option value="">{t('All years')}</option>
          {d.years.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
        <Check switch checked={!!filter.late} onChange={(x) => patch('late', x)}>
          {t('Only late ones')}
        </Check>
      </form>

      {fresh.length ? (
        <div className="flxdn-bfresh" role="status" aria-live="polite">
          <b>{t('Just arrived')}</b>
          <div className="flxdn-bfresh__list">
            {fresh.slice(0, 6).map((f) => (
              <button key={f.id} type="button" className={'flxdn-bfresh__item flxdn-bfresh__item--' + f.col} onClick={() => show(f)}>
                <i aria-hidden="true" /> {f.code}
                {f.name ? ' · ' + f.name : ''} → {d.columns.find((c) => c.key === f.col)?.label}
              </button>
            ))}
            {fresh.length > 6 ? <span className="flxdn-muted">{t('+ %d more', fresh.length - 6)}</span> : null}
          </div>
          <button type="button" className="flxdn-bfresh__x" onClick={() => setFresh([])} aria-label={t('Close')}>
            ×
          </button>
        </div>
      ) : null}

      <div ref={setWideEl} className={narrow ? 'flxdn-bnarrow' : 'flxdn-bwide'} style={fill ? { height: fill } : undefined}>
        {narrow ? (
          <div className="flxdn-btabs" role="tablist" aria-orientation="vertical">
            {d.columns.map((c) => {
              const n = fresh.filter((f) => f.col === c.key).length;
              return (
                <button key={c.key} type="button" role="tab" aria-selected={tab === c.key} className={'flxdn-btab flxdn-btab--' + c.key + (tab === c.key ? ' is-on' : '')} onClick={() => setTab(c.key as Col)}>
                  <i aria-hidden="true" />
                  <span>{c.label}</span>
                  <b>{c.count}</b>
                  {n ? <em title={t('Just arrived')}>+{n}</em> : null}
                </button>
              );
            })}
          </div>
        ) : null}

        <DndContext sensors={sensors} onDragStart={dragStart} onDragEnd={dragEnd} onDragCancel={() => (setDrag(null), setDragIds([]))} autoScroll={{ threshold: { x: 0.18, y: 0.18 } }}>
          <div className="flxdn-bcols">
            {shown.map((c) => {
              const col = c.key as Col;
              const from = drag;
              const ok = from ? path(from, col) !== null && from !== col : false;
              const cls = 'flxdn-bcol flxdn-bcol--' + c.key + (from && from !== col ? (ok ? ' is-target' : ' is-blocked') : '');
              if (!narrow && folded.includes(col)) {
                const n = fresh.filter((f) => f.col === col).length;
                return (
                  <Zone key={c.key} col={col} ok={ok} className={cls + ' is-folded'} label={c.label}>
                    <button type="button" className="flxdn-bcol__strip" onClick={() => fold(col)} title={t('Show the column')} aria-expanded="false">
                      <span className="flxdn-count">{c.count}</span>
                      {n ? <em>+{n}</em> : null}
                      <i aria-hidden="true" />
                      <span className="flxdn-bcol__vlabel">{c.label}</span>
                    </button>
                  </Zone>
                );
              }
              const qv = colQ[col] ?? '';
              const searching = colOpen === col || qv !== '';
              const all = qv.trim() ? c.items.filter((x) => match(x, qv)) : c.items;
              const fut = col === 'closed' ? [] : all.filter((x) => x.target.state === 'early');
              const futOpen = later.includes(col) || qv.trim() !== '';
              const list = fut.length && !futOpen ? all.filter((x) => x.target.state !== 'early') : all;
              lists.current.set(col, list);
              return (
                <Zone key={c.key} col={col} ok={ok} className={cls} label={c.label}>
                  <header className="flxdn-bcol__head">
                    <h3>
                      <i aria-hidden="true" /> {c.label} <span className="flxdn-count">{c.count}</span>
                    </h3>
                    <div className="flxdn-bcol__tools">
                      <button type="button" className={'flxdn-bcol__tool' + (searching ? ' is-on' : '')} onClick={() => (searching ? (setColOpen(null), setColQ((o) => ({ ...o, [col]: '' }))) : setColOpen(col))} title={t('Search in this column')} aria-label={t('Search in this column')}>
                        <Ico name="search" />
                      </button>
                      {!narrow ? (
                        <button type="button" className="flxdn-bcol__tool" onClick={() => fold(col)} title={t('Fold the column')} aria-label={t('Fold the column')} aria-expanded="true">
                          ‹
                        </button>
                      ) : null}
                    </div>
                    {searching ? (
                      <input
                        className="flxdn-bcol__search"
                        type="search"
                        autoFocus={colOpen === col}
                        value={qv}
                        onChange={(e) => setColQ((o) => ({ ...o, [col]: e.target.value }))}
                        onKeyDown={(e) => e.key === 'Escape' && (setColOpen(null), setColQ((o) => ({ ...o, [col]: '' })))}
                        placeholder={t('Search in %s…', c.label)}
                        aria-label={t('Search in this column')}
                      />
                    ) : null}
                    {c.note ? <p className={'flxdn-bcol__note' + (c.noteTone ? ' is-' + c.noteTone : '')}>{c.note}</p> : null}
                  </header>
                  <ColumnList
                    col={col}
                    list={list}
                    scrollers={scrollers.current}
                    spare={sel.length > 0}
                    card={(x) => (
                      <BoardCard
                        x={x}
                        col={col}
                        on={sel.includes(x.databaseId)}
                        open={openId === x.databaseId}
                        fresh={isNew(x.databaseId)}
                        can={can}
                        narrow={narrow}
                        next={next(x)?.label ?? ''}
                        busy={mv.isPending || ap.isPending}
                        count={sel.includes(x.databaseId) ? sel.length : 0}
                        skew={skew}
                        api={api}
                      />
                    )}
                  >
                    {!list.length ? <p className="flxdn-bcol__empty">{from && ok ? t('Drop here') : qv.trim() ? (q.isFetching ? t('Searching…') : t('No match')) : t('Nothing here')}</p> : null}
                    {fut.length ? (
                      <button type="button" className="flxdn-bcol__more" aria-expanded={futOpen} onClick={() => setLater((o) => (o.includes(col) ? o.filter((k) => k !== col) : [...o, col]))}>
                        {futOpen ? t('Hide later-dated (%d)', fut.length) : t('Later-dated (%d)', fut.length)}
                      </button>
                    ) : null}
                    {c.more ? (
                      col === 'closed' ? (
                        <Go className="flxdn-bcol__more" href={PAGE + '&view=list&status=delivered'}>
                          {t('+ %d more in the list', c.more)}
                        </Go>
                      ) : (
                        <button type="button" className="flxdn-bcol__more" onClick={() => setExpand((x) => [...x, c.key])}>
                          {t('+ %d more', c.more)}
                        </button>
                      )
                    ) : null}
                  </ColumnList>
                </Zone>
              );
            })}
          </div>
          <DragOverlay dropAnimation={null}>
            {dragIds.length && cards.get(dragIds[0]!) ? (
              <div className="flxdn-bcard is-drag">
                <div className="flxdn-bcard__top">
                  <span className="flxdn-bcard__code">{cards.get(dragIds[0]!)!.code}</span>
                  {dragIds.length > 1 ? <span className="flxdn-count">{dragIds.length}</span> : null}
                </div>
                <h4 className="flxdn-bcard__name">{cards.get(dragIds[0]!)!.beneficiary || cards.get(dragIds[0]!)!.donor || '—'}</h4>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {sel.length ? (
        <div className="flxdn-bbar" role="toolbar" aria-label={t('Selected')}>
          <b>{t('%d selected', sel.length)}</b>
          <button type="button" className="flxdn-btn flxdn-btn--sm" onClick={() => setSel([])}>
            {t('Clear selection')}
          </button>
          {selCols.length === 1 && next(cards.get(sel[0]!)!) ? (
            <button type="button" className="flxdn-btn flxdn-btn--sm" onClick={() => next(cards.get(sel[0]!)!)?.run()}>
              {next(cards.get(sel[0]!)!)?.label}
            </button>
          ) : null}
          {sel.some((id) => cards.get(id)?.consentMissing) ? (
            <button type="button" className="flxdn-btn flxdn-btn--sm" onClick={() => setProxyFor(sel.filter((id) => cards.get(id)?.consentMissing))}>
              {t('I took the proxy')}
            </button>
          ) : null}
          <button type="button" className="flxdn-btn flxdn-btn--primary flxdn-btn--sm" onClick={() => setPicker(true)}>
            {t('Move…')}
          </button>
        </div>
      ) : null}

      {picker ? <Picker d={d} ids={sel} colOf={colOf} cards={cards} onClose={() => setPicker(false)} onPick={(to) => (setPicker(false), setMove({ ids: sel.filter((id) => colOf(id) !== to), to }))} /> : null}
      {proxyFor ? (
        <Modal title={tn('Proxy of %d item', 'Proxy of %d items', proxyFor.length, proxyFor.length)} onClose={() => setProxyFor(null)}>
          <ProxyLater ids={proxyFor} onCancel={() => setProxyFor(null)} onSaved={() => (setProxyFor(null), refresh())} />
        </Modal>
      ) : null}
      {viewer ? <FileViewer itemId={viewer.id} file={viewer.f} canSend={d.canSend} myPhone={d.myPhone} onClose={() => setViewer(null)} /> : null}
      {move ? <MoveForm d={d} move={move} cards={cards} busy={mv.isPending} onClose={() => !mv.isPending && setMove(null)} onRefresh={refresh} onSend={(input) => mv.mutate({ input })} /> : null}
    </div>
  );
}

type CardApi = {
  pick: (e: MouseEvent, x: Card, col: Col) => void;
  toggle: (id: number) => void;
  next: (x: Card) => void;
  proxy: (id: number) => void;
  hold: (id: number) => void;
  open: (id: number) => void;
  media: (id: number, f: MediaFile) => void;
};

/** A column as a drop target (dnd-kit); a column the dragged cards cannot go to takes no drop. */
function Zone({ col, ok, className, label, children }: { col: Col; ok: boolean; className: string; label: string; children: ReactNode }) {
  const { setNodeRef } = useDroppable({ id: col, disabled: !ok });
  return (
    <section ref={setNodeRef} className={className} aria-label={label}>
      {children}
    </section>
  );
}

/**
 * The cards of a column, scrolling on their own: only the ones in view (and a few around) are in the page.
 * Heights are measured as the cards render, so cards with more pills take their real room.
 */
function ColumnList({ col, list, card, scrollers, spare, children }: { col: Col; list: Card[]; card: (x: Card) => ReactNode; scrollers: Map<Col, (id: number) => void>; spare: boolean; children?: ReactNode }) {
  const box = useRef<HTMLDivElement | null>(null);
  const v = useVirtualizer({
    count: list.length,
    getScrollElement: () => box.current,
    estimateSize: () => 132,
    overscan: 6,
    gap: 8,
    getItemKey: (i) => list[i]!.databaseId,
  });
  const ref = useRef(list);
  ref.current = list;
  useEffect(() => {
    scrollers.set(col, (id) => {
      box.current?.closest('.flxdn-bcol')?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      const i = ref.current.findIndex((x) => x.databaseId === id);
      if (i >= 0) v.scrollToIndex(i, { align: 'center' });
    });
    return () => void scrollers.delete(col);
  }, [col, scrollers, v]);
  return (
    <div className="flxdn-bcol__list" ref={box}>
      <div className="flxdn-bvlist" style={{ height: v.getTotalSize() }}>
        {v.getVirtualItems().map((r) => (
          <div key={r.key} data-index={r.index} ref={v.measureElement} className="flxdn-bvrow" style={{ transform: 'translateY(' + r.start + 'px)' }}>
            {card(list[r.index]!)}
          </div>
        ))}
      </div>
      {children}
      {spare ? <div className="flxdn-bcol__spare" aria-hidden="true" /> : null}
    </div>
  );
}

/** One card; memoised (the query keeps unchanged cards identical), its timer ticks on its own. */
const BoardCard = memo(function BoardCard({ x, col, on, open, fresh, can, narrow, next, busy, count, skew, api }: { x: Card; col: Col; on: boolean; open: boolean; fresh: boolean; can: boolean; narrow: boolean; next: string; busy: boolean; count: number; skew: number; api: CardApi }) {
  const { t } = useDonate();
  const drag = can && !narrow;
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: x.databaseId, disabled: !drag });
  return (
    <article
      ref={setNodeRef}
      id={'flxdn-bcard-' + x.databaseId}
      className={'flxdn-bcard' + (on ? ' is-sel' : '') + (open ? ' is-open' : '') + (x.late ? ' is-late' : '') + (fresh ? ' is-new' : '') + (drag ? ' is-grab' : '') + (isDragging ? ' is-dragging' : '')}
      onClick={(e) => api.pick(e, x, col)}
      {...(drag ? { ...listeners, ...attributes, role: undefined, tabIndex: undefined } : {})}
      {...hold(can && narrow, () => api.hold(x.databaseId))}
    >
      <div className="flxdn-bcard__top">
        {can ? <Check checked={on} onChange={() => api.toggle(x.databaseId)} aria-label={x.code} /> : null}
        <a
          className="flxdn-bcard__code"
          href={PAGE + '&item=' + x.databaseId}
          onClick={(e) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            api.open(x.databaseId);
          }}
        >
          {x.code}
        </a>
        <span className="flxdn-bcard__opt">{x.option}</span>
      </div>
      <h4 className="flxdn-bcard__name">{x.beneficiary || x.donor || '—'}</h4>
      <p className="flxdn-bcard__sub">
        {[x.place ? '→ ' + x.place : x.donor && x.beneficiary && x.beneficiary !== x.donor ? t('Donor: %s', x.donor) : '', col === 'pre' || col === 'paid' ? x.amount : x.cost].filter(Boolean).join(' · ')}
      </p>
      <div className="flxdn-bcard__pills">
        {x.consentMissing ? (
          can ? (
            <button type="button" className="flxdn-pill flxdn-pill--failed flxdn-pill--btn" title={t('I took the proxy')} onClick={() => api.proxy(x.databaseId)}>
              ⚠ {t('No proxy consent')}
            </button>
          ) : (
            <span className="flxdn-pill flxdn-pill--failed">⚠ {t('No proxy consent')}</span>
          )
        ) : null}
        {x.pay && (col === 'pre' || (col !== 'paid' && x.pay.tone !== 'ok')) ? <span className={'flxdn-pill flxdn-pill--' + x.pay.tone}>{x.pay.label}</span> : null}
        {col !== 'closed' ? <Timer since={x.since} skew={skew} late={!!x.late} /> : null}
        {x.target.date ? (
          <span className={'flxdn-pill ' + (x.target.state === 'late' ? 'flxdn-pill--failed' : x.target.state === 'window' ? 'flxdn-pill--pending' : 'flxdn-pill--muted')}>
            {x.target.state === 'late' ? t('Past target %s', x.target.date) : t('Target %s', x.target.date)}
          </span>
        ) : null}
        {x.files ? (
          <span className="flxdn-pill flxdn-pill--ok">{x.filesSent ? t('%1$d files · %2$d sent', x.files, x.filesSent) : t('%d files', x.files)}</span>
        ) : col === 'delivered' || col === 'closed' ? (
          <span className="flxdn-pill flxdn-pill--muted">{t('No file')}</span>
        ) : null}
      </div>
      {next || x.media.length ? (
        <div className="flxdn-bcard__foot">
          {x.media.length ? (
            <div className="flxdn-bcard__media">
              {x.media.map((f) => (
                <button
                  key={f.key || f.att}
                  type="button"
                  className={'flxdn-bcard__ico is-' + f.kind}
                  title={(f.kind === 'video' ? t('Video') : t('PDF')) + ': ' + f.name}
                  aria-label={(f.kind === 'video' ? t('Preview the video') : t('Preview the PDF')) + ': ' + f.name}
                  onClick={() => api.media(x.databaseId, f)}
                >
                  <Ico name={f.kind === 'video' ? 'play' : 'file'} size={15} />
                  <span>{f.kind === 'video' ? t('Video') : t('PDF')}</span>
                </button>
              ))}
            </div>
          ) : null}
          {next ? (
            <button type="button" className="flxdn-btn flxdn-btn--primary flxdn-btn--sm" disabled={busy} onClick={() => api.next(x)}>
              {next}
              {count > 1 ? ' (' + count + ')' : ''}
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
});

/** Press and hold (touch) for 450 ms: starts selecting on phones. */
function hold(on: boolean, fire: () => void) {
  if (!on) return {};
  let timer = 0;
  const stop = () => window.clearTimeout(timer);
  return {
    onTouchStart: () => {
      stop();
      timer = window.setTimeout(fire, 450);
    },
    onTouchEnd: stop,
    onTouchMove: stop,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  };
}

/** "Move…": the columns with what the move will do; the ones the selection cannot go to are greyed. */
function Picker({ d, ids, colOf, cards, onClose, onPick }: { d: B; ids: number[]; colOf: (id: number) => Col | ''; cards: Map<number, Card>; onClose: () => void; onPick: (to: Col) => void }) {
  const { t, tn } = useDonate();
  const [to, setTo] = useState<Col | ''>('');
  const froms = Array.from(new Set(ids.map(colOf))).filter(Boolean) as Col[];
  const miss = ids.filter((id) => cards.get(id)?.consentMissing).length;
  const label = (step: string) => d.steps.find((s) => s.value === step)?.label ?? step;
  return (
    <Modal title={tn('Move %d item', 'Move %d items', ids.length, ids.length)} onClose={onClose}>
      <div className="flxdn-bpick">
        {froms.length === 1 ? <p className="flxdn-muted">{t('Now: %s', d.columns.find((c) => c.key === froms[0])?.label ?? '')}</p> : null}
        {d.columns.map((c) => {
          const col = c.key as Col;
          const ways = froms.map((f) => path(f, col));
          const same = froms.length === 1 && froms[0] === col;
          const off = same || ways.every((w) => w === null || w.length === 0);
          const steps = Array.from(new Set(ways.flatMap((w) => w ?? [])));
          return (
            <label key={c.key} className={'flxdn-bpick__row' + (off ? ' is-off' : '') + (to === col ? ' is-on' : '')}>
              <input type="radio" name="flxdn-bpick" disabled={off} checked={to === col} onChange={() => setTo(col)} />
              <span>
                <b>{c.label}</b>
                <small>{same ? t('Here now') : off ? t('Not possible from here') : steps.map(label).join(' + ')}</small>
              </span>
            </label>
          );
        })}
        {miss && d.consentLock ? <p className="flxdn-notice flxdn-notice--warn">{tn('%d item has no proxy consent: it cannot go to a partner until the consent is recorded.', '%d items have no proxy consent: they cannot go to a partner until the consent is recorded.', miss, miss)}</p> : null}
      </div>
      <div className="flxdn-actions">
        <button type="button" className="flxdn-btn" onClick={onClose}>
          {t('Cancel')}
        </button>
        <button type="button" className="flxdn-btn flxdn-btn--primary" disabled={!to} onClick={() => to && onPick(to)}>
          {t('Continue')}
        </button>
      </div>
    </Modal>
  );
}

const LAST_PLACE = 'flxdn-track-place';
const remember = (k: string, v?: string): string => {
  try {
    if (v !== undefined) localStorage.setItem(k, v);
    return localStorage.getItem(k) ?? '';
  } catch {
    return '';
  }
};

/**
 * The transition form: what the move needs (partner and target date to send, consent when it is missing,
 * a reason to go back, a last word to close) and a note. Nothing changes until it is sent.
 */
function MoveForm({
  d,
  move,
  cards,
  busy,
  onClose,
  onRefresh,
  onSend,
}: {
  d: B;
  move: Move;
  cards: Map<number, Card>;
  busy: boolean;
  onClose: () => void;
  onRefresh: () => void;
  onSend: (input: { ids: number[]; to: string; place?: string; targetDate?: string; note?: string; cost?: number; costCurrency?: string }) => void;
}) {
  const { t, tn } = useDonate();
  const items = move.ids.map((id) => cards.get(id)).filter(Boolean) as Card[];
  const froms = Array.from(new Set(items.map((x) => x.column as Col)));
  const steps = Array.from(new Set(froms.flatMap((f) => path(f, move.to) ?? [])));
  const back = steps.some((s) => s === 'revoke' || s === 'reset' || s === 'reopen');
  const label = (step: string) => d.steps.find((s) => s.value === step)?.label ?? step;
  const colLabel = (k: string) => d.columns.find((c) => c.key === k)?.label ?? k;
  const [place, setPlace] = useState(() => {
    const last = remember(LAST_PLACE);
    return d.places.some((p) => p.value === last) ? last : d.places.length === 1 ? d.places[0]!.value : '';
  });
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const missing = items.filter((x) => x.consentMissing).length;
  const [taking, setTaking] = useState(false);
  const assign = steps.includes('assign');
  const reasons = [t('Partner will change'), t('Wrong record'), t('Other')];
  // The agreed price of a partner for the items' type (one type selected); a different one can be typed.
  const types = Array.from(new Set(items.map((x) => x.typeId)));
  const agreed = (ref: string) => (types.length === 1 ? d.prices.find((p) => p.place === ref && p.typeId === types[0]) : undefined);
  const cur0 = d.currencies[0] ?? 'TRY';
  const [price, setPrice] = useState('');
  const [cur, setCur] = useState(cur0);
  const [own, setOwn] = useState(false);
  useEffect(() => {
    if (own) return;
    const a = agreed(place);
    setPrice(a ? String(a.price) : '');
    setCur(a?.currency && d.currencies.includes(a.currency) ? a.currency : cur0);
  }, [place]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = agreed(place);
  const changed = own && price.trim() !== '' && (!a || Number(price.replace(',', '.')) !== a.price || cur !== a.currency);
  const noFile = items.filter((x) => !x.files).length;
  const placeName = d.places.find((p) => p.value === place)?.label ?? '';
  const send = () => {
    if (assign && place) remember(LAST_PLACE, place);
    const n = [back && reason ? reason : '', note.trim()].filter(Boolean).join(' · ');
    onSend({ ids: move.ids, to: move.to, ...(assign ? { place, targetDate: date } : {}), ...(assign && changed ? { cost: Number(price.replace(',', '.')), costCurrency: cur } : {}), note: n });
  };
  const title = (froms.length === 1 ? colLabel(froms[0]!) + ' → ' : '→ ') + colLabel(move.to);
  return (
    <Modal title={title} onClose={onClose}>
      <form
        className="flxdn-form flxdn-bform"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <p className="flxdn-muted">
          {tn('%d item', '%d items', items.length, items.length)}: {items.slice(0, 4).map((x) => x.code).join(', ')}
          {items.length > 4 ? '…' : ''}
          {steps.length > 1 ? ' · ' + steps.map(label).join(' → ') : ''}
        </p>
        {missing && assign && d.consentLock ? (
          taking ? (
            <ProxyLater ids={items.filter((x) => x.consentMissing).map((x) => x.databaseId)} onCancel={() => setTaking(false)} onSaved={() => (setTaking(false), onRefresh())} />
          ) : (
            <p className="flxdn-notice flxdn-notice--warn flxdn-plater__ask">
              <span>{tn('%d item has no proxy (vekâlet) yet: it stays where it is until the proxy is recorded.', '%d items have no proxy (vekâlet) yet: they stay where they are until the proxy is recorded.', missing, missing)}</span>
              {d.canEdit ? (
                <button type="button" className="flxdn-btn flxdn-btn--sm" onClick={() => setTaking(true)}>
                  {t('I took the proxy')}
                </button>
              ) : null}
            </p>
          )
        ) : null}
        {assign ? (
          <>
            <fieldset className="flxdn-field">
              <legend>{d.partnerLabel}</legend>
              <div className="flxdn-bplaces">
                {d.places.map((p) => (
                  <label key={p.value} className={'flxdn-bpick__row' + (place === p.value ? ' is-on' : '')}>
                    <input type="radio" name="flxdn-bplace" checked={place === p.value} onChange={() => setPlace(p.value)} />
                    <span>
                      <b>{p.label}</b>
                      {p.value === remember(LAST_PLACE) ? <small>{t('last used')}</small> : null}
                    </span>
                    {agreed(p.value) ? <em className="flxdn-bplace__price" title={t('Agreed price')}>{agreed(p.value)!.text}</em> : types.length > 1 ? <em className="flxdn-bplace__price is-muted">{t('by type')}</em> : null}
                  </label>
                ))}
                {!d.places.length ? <p className="flxdn-muted">{t('Add one under Donations › Partners first.')}</p> : null}
              </div>
            </fieldset>
            {place ? (
              <div className="flxdn-field">
                <label htmlFor="flxdn-bprice">{t('Price paid to %s', placeName)}</label>
                <div className="flxdn-bprice">
                  <input
                    id="flxdn-bprice"
                    type="text"
                    inputMode="decimal"
                    value={price}
                    placeholder={types.length > 1 ? t('Agreed price of each type') : t('No agreement')}
                    onChange={(e) => (setOwn(true), setPrice(e.target.value.replace(/[^0-9.,]/g, '')))}
                  />
                  <select value={cur} onChange={(e) => (setOwn(true), setCur(e.target.value))} aria-label={t('Currency')}>
                    {d.currencies.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {changed && a ? (
                    <button type="button" className="flxdn-btn flxdn-btn--sm" onClick={() => (setOwn(false), setPrice(String(a.price)), setCur(a.currency))}>
                      {t('Agreed: %s', a.text)}
                    </button>
                  ) : null}
                </div>
                <p className="flxdn-help">{changed ? t('Sent with this price; the agreement does not change and the history keeps both.') : t('The agreed price is used. Type another one to send this item with it.')}</p>
              </div>
            ) : null}
            {place ? <p className="flxdn-notice">{t('The proxy is given and the item is marked as forwarded to %s.', placeName)}</p> : null}
            <div className="flxdn-field">
              <label htmlFor="flxdn-btarget">{t('Target date')}</label>
              <DatePicker id="flxdn-btarget" value={date} onChange={setDate} />
            </div>
          </>
        ) : null}
        {steps.includes('done') ? (
          <p className="flxdn-notice">
            {noFile ? tn('%d item has no video or file: it is completed without one (the history says so).', '%d items have no video or file: they are completed without one (the history says so).', noFile, noFile) + ' ' : ''}
            {t('Files (videos, photos) are added on the item page or come over WhatsApp with the code.')}
          </p>
        ) : null}
        {back ? (
          <div className="flxdn-field">
            <span className="flxdn-label">{t('Reason')}</span>
            <div className="flxdn-chips">
              {reasons.map((r) => (
                <button key={r} type="button" className={'flxdn-chip' + (reason === r ? ' is-on' : '')} onClick={() => setReason(reason === r ? '' : r)}>
                  {r}
                </button>
              ))}
            </div>
            {steps.includes('revoke') ? <p className="flxdn-help is-warn">{t('The agreed cost and the settlement line are taken back; the history keeps it.')}</p> : null}
          </div>
        ) : null}
        <div className="flxdn-field">
          <label htmlFor="flxdn-bnote">{steps.includes('close') ? t('Last word (optional)') : t('Note (optional)')}</label>
          <textarea id="flxdn-bnote" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {steps.includes('close') && d.closeDays ? <p className="flxdn-notice">{tn('If not closed by hand, it closes by itself %d day after the file went to the owner.', 'If not closed by hand, it closes by itself %d days after the file went to the owner.', d.closeDays, d.closeDays)}</p> : null}
        <div className="flxdn-actions">
          <button type="button" className="flxdn-btn" disabled={busy} onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="flxdn-btn flxdn-btn--primary" disabled={busy || (assign && !place) || (assign && own && price.trim() === '' && types.length === 1 && !!a)}>
            {label(steps[steps.length - 1] ?? '')}
            {items.length > 1 ? ' (' + items.length + ')' : ''}
          </button>
        </div>
      </form>
    </Modal>
  );
}
