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
import { useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateTrack, FlxDonateTrackBoard, FlxDonationTrackApply, FlxDonationTrackMove } from '@fluxwp/graphql/operations';
import type { FlxDonateTrackBoardQuery, FlxDonationTrackBoardFilter } from '@fluxwp/graphql/types';
import { Check, DatePicker, Loading, Modal, Screen, type TabItem } from '@fluxwp/ui';
import { feedPoll } from '@fluxwp/runtime/src/feed';
import { useHost } from '../host';
import { Go, Ico, useDonate } from './shared';
import { Failed } from './Subscriptions';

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
  if (b > a) return ['pay', 'approve', 'assign', 'done', 'close'].slice(a, b);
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

/** Seconds since the Unix epoch, on the server's clock, ticking every second while the page is visible. */
function useNow(server: number): number {
  const skew = useRef(0);
  const seen = useRef(0);
  if (server && server !== seen.current) {
    seen.current = server;
    skew.current = server - Date.now() / 1000;
  }
  const [now, setNow] = useState(() => Date.now() / 1000 + skew.current);
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setNow(Date.now() / 1000 + skew.current);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** Narrow screens use tabs and press-and-hold instead of columns and drag and drop. */
function useNarrow(): boolean {
  const q = '(max-width: 782px)';
  const [n, setN] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches);
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const m = matchMedia(q);
    const on = () => setN(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return n;
}

type Move = { ids: number[]; to: Col };
/** A card that arrived in a column while the board was open. */
type Fresh = { id: number; code: string; name: string; col: Col; at: number };
const FRESH_MS = 120_000;
const FOLDED = 'flxdn-track-folded';

export function Board({ query, notice, tabs, onTab }: { query: string; notice: ReactNode; tabs: TabItem<string>[]; onTab: (id: string) => void }) {
  const host = useHost();
  const wp = host.mode === 'wp';
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<FlxDonationTrackBoardFilter>(() => boardFilter(new URLSearchParams(query)));
  const [search, setSearch] = useState(filter.search ?? '');
  const [expand, setExpand] = useState<string[]>([]);
  const vars = { filter: Object.keys(filter).length ? filter : undefined, expand: expand.length ? expand : undefined };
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
  const [drag, setDrag] = useState<Col | null>(null);
  const [tab, setTab] = useState<Col>('paid');
  const [picking, setPicking] = useState(false);
  const anchor = useRef<number | null>(null);
  const narrow = useNarrow();
  const now = useNow(d?.now ?? 0);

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

  /** Click on a card: Shift = range in its column, Ctrl/⌘ = add or remove one; in picking mode a tap toggles. */
  const pick = (e: MouseEvent, c: Card, list: Card[]) => {
    if (!can) return;
    const target = e.target as HTMLElement;
    if (target.closest('a, button, input, label, select, textarea')) return;
    if (picking) {
      toggle(c.databaseId);
      return;
    }
    if (e.shiftKey && anchor.current !== null) {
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
    if (e.metaKey || e.ctrlKey) {
      toggle(c.databaseId);
      e.preventDefault();
    }
  };
  const toggle = (id: number) => {
    anchor.current = id;
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  /** Ids a drag or a button carries: the selection when the card is in it, else the card alone. */
  const carry = (id: number) => (sel.includes(id) ? sel : [id]);

  const onDragStart = (e: DragEvent, c: Card) => {
    const ids = carry(c.databaseId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', ids.join(','));
    if (!sel.includes(c.databaseId)) setSel([]);
  };
  const onDrop = (e: DragEvent, to: Col) => {
    e.preventDefault();
    setDrag(null);
    const ids = e.dataTransfer
      .getData('text/plain')
      .split(',')
      .map(Number)
      .filter((x) => cards.has(x) && colOf(x) !== to);
    if (ids.length) setMove({ ids, to });
  };

  /** One-button next step of a card. */
  const next = (c: Card): { label: string; run: () => void } | null => {
    if (!can) return null;
    const col = c.column as Col;
    if (col === 'pre') return d.canPay ? { label: label('pay'), run: () => setMove({ ids: carry(c.databaseId), to: 'paid' }) } : null;
    if (col === 'paid') return { label: label('approve'), run: () => setMove({ ids: carry(c.databaseId), to: 'approved' }) };
    if (col === 'approved') return { label: label('assign'), run: () => setMove({ ids: carry(c.databaseId), to: 'sent' }) };
    if (col === 'sent') return { label: label('done'), run: () => setMove({ ids: carry(c.databaseId), to: 'delivered' }) };
    if (col === 'delivered' && c.status === 'done') return { label: label('delivered'), run: () => ap.mutate({ input: { ids: carry(c.databaseId), step: 'delivered', place: '', note: '' } }) };
    if (col === 'delivered') return { label: label('close'), run: () => setMove({ ids: carry(c.databaseId), to: 'closed' }) };
    return null;
  };

  const shown = narrow ? d.columns.filter((c) => c.key === tab) : d.columns;
  const isNew = (id: number) => fresh.some((f) => f.id === id);
  const show = (f: Fresh) => {
    if (narrow) setTab(f.col);
    if (folded.includes(f.col)) fold(f.col);
    window.setTimeout(() => document.getElementById('flxdn-bcard-' + f.id)?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' }), 50);
  };
  const match = (x: Card, v: string) => {
    const n = v.trim().toLocaleLowerCase();
    return !n || [x.code, x.beneficiary, x.donor, x.place, x.option].some((s) => s.toLocaleLowerCase().includes(n));
  };
  const selCols = Array.from(new Set(sel.map(colOf))).filter(Boolean) as Col[];

  return screen(
    <div className={'flxdn-board' + (q.isFetching ? ' is-busy' : '') + (picking ? ' is-picking' : '')}>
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
          <select value={String(filter.typeId ?? '')} onChange={(e) => patch('typeId', Number(e.target.value) || undefined)} aria-label={t('Donation type')}>
            <option value="">{t('All types')}</option>
            {d.types.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
        ) : null}
        <select value={filter.place ?? ''} onChange={(e) => patch('place', e.target.value)} aria-label={d.partnerLabel}>
          <option value="">— {d.partnerLabel} —</option>
          {d.places.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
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

      <div className={narrow ? 'flxdn-bnarrow' : 'flxdn-bwide'}>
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

      <div className="flxdn-bcols">
        {shown.map((c) => {
          const col = c.key as Col;
          const from = drag;
          const ok = from ? path(from, col) !== null && from !== col : false;
          const drop = {
            onDragOver: (e: DragEvent) => {
              if (ok) e.preventDefault();
            },
            onDrop: (e: DragEvent) => onDrop(e, col),
          };
          const cls = 'flxdn-bcol flxdn-bcol--' + c.key + (from && from !== col ? (ok ? ' is-target' : ' is-blocked') : '');
          if (!narrow && folded.includes(col)) {
            const n = fresh.filter((f) => f.col === col).length;
            return (
              <section key={c.key} className={cls + ' is-folded'} {...drop} aria-label={c.label}>
                <button type="button" className="flxdn-bcol__strip" onClick={() => fold(col)} title={t('Show the column')} aria-expanded="false">
                  <span className="flxdn-count">{c.count}</span>
                  {n ? <em>+{n}</em> : null}
                  <i aria-hidden="true" />
                  <span className="flxdn-bcol__vlabel">{c.label}</span>
                </button>
              </section>
            );
          }
          const qv = colQ[col] ?? '';
          const searching = colOpen === col || qv !== '';
          const list = qv.trim() ? c.items.filter((x) => match(x, qv)) : c.items;
          return (
            <section key={c.key} className={cls} {...drop} aria-label={c.label}>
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
              <div className="flxdn-bcol__list">
                {list.map((x) => {
                  const n = next(x);
                  const on = sel.includes(x.databaseId);
                  const age = now - x.since;
                  const slow = col !== 'closed' && age > 86400;
                  return (
                    <article
                      key={x.databaseId}
                      id={'flxdn-bcard-' + x.databaseId}
                      className={'flxdn-bcard' + (on ? ' is-sel' : '') + (x.late ? ' is-late' : '') + (isNew(x.databaseId) ? ' is-new' : '')}
                      draggable={can && !narrow}
                      onDragStart={(e) => {
                        setDrag(col);
                        onDragStart(e, x);
                      }}
                      onDragEnd={() => setDrag(null)}
                      onClick={(e) => pick(e, x, list)}
                      {...hold(can && narrow, () => {
                        setPicking(true);
                        toggle(x.databaseId);
                      })}
                    >
                      <div className="flxdn-bcard__top">
                        {can ? <Check checked={on} onChange={() => toggle(x.databaseId)} aria-label={x.code} /> : null}
                        <Go className="flxdn-bcard__code" href={PAGE + '&item=' + x.databaseId}>
                          {x.code}
                        </Go>
                        <span className="flxdn-bcard__opt">{x.option}</span>
                      </div>
                      <h4 className="flxdn-bcard__name">{x.beneficiary || x.donor || '—'}</h4>
                      <p className="flxdn-bcard__sub">
                        {[x.place ? '→ ' + x.place : x.donor && x.beneficiary && x.beneficiary !== x.donor ? t('Donor: %s', x.donor) : '', col === 'pre' || col === 'paid' ? x.amount : x.cost].filter(Boolean).join(' · ')}
                      </p>
                      <div className="flxdn-bcard__pills">
                        {x.consentMissing ? <span className="flxdn-pill flxdn-pill--failed">⚠ {t('No proxy consent')}</span> : null}
                        {x.pay && col === 'pre' ? <span className={'flxdn-pill flxdn-pill--' + x.pay.tone}>{x.pay.label}</span> : null}
                        {col !== 'closed' ? (
                          <span className={'flxdn-timer' + (x.late ? ' is-late' : slow ? ' is-slow' : '')} title={t('Time in this step')}>
                            ⏱ {clock(age, (n, hms) => t('%1$dd %2$s', n, hms))}
                          </span>
                        ) : null}
                        {x.target.date ? (
                          <span className={'flxdn-pill ' + (x.target.state === 'late' ? 'flxdn-pill--failed' : x.target.state === 'window' ? 'flxdn-pill--pending' : 'flxdn-pill--muted')}>
                            {x.target.state === 'late' ? t('Past target %s', x.target.date) : t('Target %s', x.target.date)}
                          </span>
                        ) : null}
                        {x.files ? (
                          <span className="flxdn-pill flxdn-pill--ok">
                            {x.filesSent ? t('%1$d files · %2$d sent', x.files, x.filesSent) : t('%d files', x.files)}
                          </span>
                        ) : col === 'delivered' || col === 'closed' ? (
                          <span className="flxdn-pill flxdn-pill--muted">{t('No file')}</span>
                        ) : null}
                      </div>
                      {n ? (
                        <div className="flxdn-bcard__foot">
                          <button type="button" className="flxdn-btn flxdn-btn--primary flxdn-btn--sm" disabled={mv.isPending || ap.isPending} onClick={n.run}>
                            {n.label}
                            {on && sel.length > 1 ? ' (' + sel.length + ')' : ''}
                          </button>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
                {!list.length ? <p className="flxdn-bcol__empty">{from && ok ? t('Drop here') : qv.trim() ? (q.isFetching ? t('Searching…') : t('No match')) : t('Nothing here')}</p> : null}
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
              </div>
            </section>
          );
        })}
      </div>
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
          <button type="button" className="flxdn-btn flxdn-btn--primary flxdn-btn--sm" onClick={() => setPicker(true)}>
            {t('Move…')}
          </button>
        </div>
      ) : null}

      {picker ? <Picker d={d} ids={sel} colOf={colOf} cards={cards} onClose={() => setPicker(false)} onPick={(to) => (setPicker(false), setMove({ ids: sel.filter((id) => colOf(id) !== to), to }))} /> : null}
      {move ? <MoveForm d={d} move={move} cards={cards} busy={mv.isPending} onClose={() => !mv.isPending && setMove(null)} onSend={(input) => mv.mutate({ input })} /> : null}
    </div>
  );
}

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
          const off = same || ways.every((w) => w === null || w.length === 0) || (col === 'paid' && !d.canPay && froms.includes('pre'));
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
  onSend,
}: {
  d: B;
  move: Move;
  cards: Map<number, Card>;
  busy: boolean;
  onClose: () => void;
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
        {steps.includes('pay') ? <p className="flxdn-notice">{t('The gift is marked paid (Completed). A partial or extra payment is kept on the donation page.')}</p> : null}
        {missing && assign && d.consentLock ? (
          <p className="flxdn-notice flxdn-notice--warn">
            {tn('%d item has no proxy consent yet: it stays where it is. The consent is taken when the item is recorded.', '%d items have no proxy consent yet: they stay where they are. The consent is taken when the item is recorded.', missing, missing)}
          </p>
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
