// Tracking (tracking module, ?page=flxb-track): the list of tracked items with its status tabs, filters and
// bulk steps, and one item's page (?item=N): flow strip, details, donation and payment, status buttons,
// files and history. PHP preloads the page of the address (FLXB_Admin::preload_track()). A file upload stays
// a form post (the file goes with it); the extra detail tabs are printed by PHP as an island.
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxDonateTrack,
  FlxDonateTrackBoard,
  FlxDonateTrackItem,
  FlxDonationTrackApply,
  FlxDonationTrackEdit,
  FlxDonationTrackFileRemove,
  FlxDonationTrackNote,
} from '@fluxwp/graphql/operations';
import type { FlxDonateTrackItemQuery, FlxDonateTrackQuery, FlxDonationTrackFilter } from '@fluxwp/graphql/types';
import { Check, DatePicker, ListBar, Loading, Modal, Screen, Select } from '@fluxwp/ui';
import { Badge, Button, Card, CardDescription, CardHeader, CardTitle, Input, Label, NativeSelect, NativeSelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { deferred } from '../deferred';
import { IslandNode } from './Detail';
import { donationBadgeVariant, Go, Ico, Pager, useDonate } from './shared';
import { Failed } from './Subscriptions';
import { FileViewer, SendButtons, useSendFile, type MediaFile } from './FileSend';
import { useStartNotice } from './Partners';

// Only the board needs drag and drop and virtualized columns.
const Board = deferred(() => import('./TrackBoard').then((m) => m.Board));

const PAGE = 'admin.php?page=flxb-track';
const STATUSES = ['pending', 'approved', 'sent', 'done', 'delivered', 'canceled'];
type L = FlxDonateTrackQuery['flxDonationTrack'];
type It = NonNullable<FlxDonateTrackItemQuery['flxDonationTrackItem']>;

/** The classic list arguments (status, place, type, paid, due, s) → the GraphQL filter; only set keys (as PHP preloads it). */
export function trackFilter(q: URLSearchParams): FlxDonationTrackFilter {
  const f: FlxDonationTrackFilter = {};
  const st = q.get('status') ?? '';
  if (STATUSES.includes(st)) f.status = st;
  const place = (q.get('place') ?? '').trim();
  if (place) f.place = place;
  const type = Number(q.get('type'));
  if (type > 0) f.typeId = type;
  const paid = q.get('paid') ?? '';
  if (paid === '0' || paid === '1') f.paid = paid;
  const due = q.get('due') ?? '';
  if (due && due !== '0') f.due = true;
  const s = (q.get('s') ?? '').trim();
  if (s) f.search = s;
  return f;
}

/**
 * 2.49.0: Tracking opens on the board unless the address asks for the list (view=list) or carries a list
 * filter (status, paid, due, paged): old links keep opening the list. Same rule as FLXB_Admin::track_board().
 */
export function trackView(q: URLSearchParams): 'board' | 'list' {
  const v = q.get('view');
  if (v === 'list' || v === 'board') return v;
  return ['status', 'paid', 'due', 'paged'].some((k) => (q.get(k) ?? '') !== '') ? 'list' : 'board';
}

function trackQuery(f: FlxDonationTrackFilter, page: number): string {
  const q = new URLSearchParams({ page: 'flxb-track', view: 'list' });
  if (f.status) q.set('status', f.status);
  if (f.place) q.set('place', f.place);
  if (f.typeId) q.set('type', String(f.typeId));
  if (f.paid) q.set('paid', f.paid);
  if (f.due) q.set('due', '1');
  if (f.search) q.set('s', f.search);
  if (page > 1) q.set('paged', String(page));
  return '?' + q.toString();
}

const Pill = ({ tone, children }: { tone: string; children: ReactNode }) => <Badge variant={donationBadgeVariant(tone)} radius="full">{children}</Badge>;

/** Mutation result → notice; true when it went through. */
function useDone() {
  const { t, told } = useDonate();
  return (res: { message?: string | null; warning?: boolean | null; errors?: { message: string }[] | null } | null | undefined): boolean => {
    const err = res?.errors?.[0]?.message;
    if (err || !res?.message) {
      told({ kind: 'error', text: err || t('The action could not be completed.') });
      return false;
    }
    told({ kind: res.warning ? 'error' : 'ok', text: res.message });
    return true;
  };
}

export function Track({ query, notice }: { query: string; notice: ReactNode }) {
  const { t } = useDonate();
  const [view, setView] = useState(() => trackView(new URLSearchParams(query)));
  const [openId, setOpenId] = useState(0);
  const tabs = [
    { id: 'board', label: t('Board') },
    { id: 'list', label: t('List') },
  ];
  const onTab = (id: string) => setView(id === 'list' ? 'list' : 'board');
  return (
    <>
      {view === 'board' ? (
        <Board query={query} notice={notice} tabs={tabs} onTab={onTab} openId={openId} onOpenItem={setOpenId} />
      ) : (
        <TrackList query={query} notice={notice} tabs={tabs} onTab={onTab} onOpenItem={setOpenId} />
      )}
      {openId > 0 ? <TrackItemDrawer id={openId} onClose={() => setOpenId(0)} /> : null}
    </>
  );
}

function TrackList({ query, notice, tabs, onTab, onOpenItem }: { query: string; notice: ReactNode; tabs: { id: string; label: string }[]; onTab: (id: string) => void; onOpenItem: (id: number) => void }) {
  const host = useHost();
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const done = useDone();
  useStartNotice(query);
  const [filter, setFilter] = useState<FlxDonationTrackFilter>(() => trackFilter(new URLSearchParams(query)));
  const [page, setPage] = useState(() => Math.max(1, Number(new URLSearchParams(query).get('paged')) || 1));
  const [search, setSearch] = useState(filter.search ?? '');
  const [sel, setSel] = useState<number[]>([]);
  const [bulk, setBulk] = useState({ step: 'approve', place: '', note: '' });
  const vars = { filter: Object.keys(filter).length ? filter : undefined, page };
  const q = useFlxQuery(FlxDonateTrack, vars, { placeholderData: keepPreviousData });
  const d = q.data?.flxDonationTrack;

  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-track') return;
    const s = trackQuery(filter, page);
    if (u.search !== s) history.replaceState(history.state, '', u.pathname + s);
  }, [filter, page, host.mode]);

  const apply = useFlxMutation(FlxDonationTrackApply, {
    onSuccess: (r) => {
      if (done(r.flxDonationTrackApply)) {
        setSel([]);
        setBulk((b) => ({ ...b, note: '' }));
      }
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrack) });
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });

  const set = (f: FlxDonationTrackFilter) => {
    setFilter(f);
    setPage(1);
    setSel([]);
  };
  const patch = (k: keyof FlxDonationTrackFilter, v: string | number | boolean | undefined) => {
    const f: FlxDonationTrackFilter = { ...filter };
    if (v === '' || v === undefined || v === false || v === 0) delete f[k];
    else (f as Record<string, unknown>)[k] = v;
    set(f);
  };

  const body = !d ? (
    q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />
  ) : (
    <List d={d} filter={filter} search={search} setSearch={setSearch} patch={patch} sel={sel} setSel={setSel} bulk={bulk} setBulk={setBulk} apply={() => apply.mutate({ input: { ids: sel, ...bulk } })} busy={apply.isPending} onPage={(p) => setPage(p)} fetching={q.isFetching} onOpenItem={onOpenItem} />
  );
  return (
    <Screen
      className="flxdn"
      width="wide"
      icon={host.appIcon}
      title={d?.title ?? t('Tracked items')}
      subtitle={t('Every item with its code, payment, partner, target date and files. Open one to see its whole flow.')}
      actions={
        d?.actions.length ? (
          <>
            {d.actions.map((a) => (
              <Button key={a.url} variant={a.primary ? 'default' : 'outline'} asChild>
                <Go href={a.url}>{a.primary ? <Ico name="plus" size={15} /> : null} {a.label}</Go>
              </Button>
            ))}
          </>
        ) : null
      }
      notice={notice}
      tabs={tabs}
      tab="list"
      onTab={onTab}
    >
      {body}
    </Screen>
  );
}

function List(p: {
  d: L;
  filter: FlxDonationTrackFilter;
  search: string;
  setSearch: (s: string) => void;
  patch: (k: keyof FlxDonationTrackFilter, v: string | number | boolean | undefined) => void;
  sel: number[];
  setSel: (s: number[]) => void;
  bulk: { step: string; place: string; note: string };
  setBulk: (b: { step: string; place: string; note: string }) => void;
  apply: () => void;
  busy: boolean;
  onPage: (p: number) => void;
  fetching: boolean;
  onOpenItem: (id: number) => void;
}) {
  const { t } = useDonate();
  const { d, filter, sel, setSel, bulk, setBulk } = p;
  const can = d.canEdit;
  const ids = d.items.map((x) => x.databaseId);
  const all = ids.length > 0 && ids.every((x) => sel.includes(x));
  return (
    <div className={p.fetching ? 'is-busy' : undefined}>
      <div className="flxdn-seg flxdn-kseg">
        {d.tabs.map((x) => (
          <Button variant="ghost" size="sm" key={x.value} type="button" className={(filter.status ?? '') === x.value ? 'is-on' : undefined} onClick={() => p.patch('status', x.value)}>
            {x.label} <b>{x.count}</b>
          </Button>
        ))}
      </div>
      {/* Classic list library: the first two selects stay visible, the rest go under "Filters". */}
      <ListBar
        id="flxb-track"
        className="flxdn-filters flxdn-filters--lib"
        onSubmit={() => p.patch('search', p.search.trim())}
        moreActive={(d.types.length ? [filter.paid ?? '', filter.due ? '1' : ''] : [filter.due ? '1' : '']).filter(Boolean).length}
        search={<Input type="search" value={p.search} onChange={(e) => p.setSearch(e.target.value)} placeholder={t('Code, name, phone, donation no…')} aria-label={t('Search')} />}
        primary={
          d.types.length ? (
            <>
            <Label>
              <span className="screen-reader-text">{t('Donation type')}</span>
              <Select value={String(filter.typeId ?? '')} onChange={(x) => p.patch('typeId', Number(x) || undefined)} options={[{ value: '', label: t('All types') }, ...d.types]} aria-label={t('Donation type')} />
            </Label>
            <Label>
              <span className="screen-reader-text">{d.partnerLabel}</span>
              <Select value={filter.place ?? ''} onChange={(x) => p.patch('place', x)} options={[{ value: '', label: `— ${d.partnerLabel} —` }, ...d.places]} aria-label={d.partnerLabel} />
            </Label>
            </>
          ) : (
            <>
            <Label>
              <span className="screen-reader-text">{d.partnerLabel}</span>
              <Select value={filter.place ?? ''} onChange={(x) => p.patch('place', x)} options={[{ value: '', label: `— ${d.partnerLabel} —` }, ...d.places]} aria-label={d.partnerLabel} />
            </Label>
            <Label>
              <span className="screen-reader-text">{t('Payment')}</span>
              <NativeSelect value={filter.paid ?? ''} onChange={(e) => p.patch('paid', e.target.value)}>
                <NativeSelectOption value="">{t('Any payment')}</NativeSelectOption>
                <NativeSelectOption value="1">{t('Paid')}</NativeSelectOption>
                <NativeSelectOption value="0">{t('Not paid')}</NativeSelectOption>
              </NativeSelect>
            </Label>
            </>
          )
        }
        more={
          d.types.length ? (
            <>
            <Label>
              <span className="screen-reader-text">{t('Payment')}</span>
              <NativeSelect value={filter.paid ?? ''} onChange={(e) => p.patch('paid', e.target.value)}>
                <NativeSelectOption value="">{t('Any payment')}</NativeSelectOption>
                <NativeSelectOption value="1">{t('Paid')}</NativeSelectOption>
                <NativeSelectOption value="0">{t('Not paid')}</NativeSelectOption>
              </NativeSelect>
            </Label>
            <Check checked={!!filter.due} onChange={(x) => p.patch('due', x)}>
              {t('Due now')}
            </Check>
            </>
          ) : (
            <Check checked={!!filter.due} onChange={(x) => p.patch('due', x)}>
              {t('Due now')}
            </Check>
          )
        }
      >
        <div className="flxdn-filters__end">
          <Button type="submit">
            <Ico name="search" /> {t('Search')}
          </Button>
        </div>
      </ListBar>
      <Card className="flxdn-panel">
        {!d.items.length ? (
          <div className="flxdn-emptystate">
            <Ico name="heart" size={32} />
            <h2>{t('Nothing to track yet')}</h2>
            <p>{t('An item is created for every unit of a donation type that is tracked one by one (Donation types › Tracking).')}</p>
          </div>
        ) : (
          <>
            {can ? (
              <div className="flxdn-kbulk">
                <Label>
                  <span>{t('Selected')}</span>
                  <NativeSelect value={bulk.step} onChange={(e) => setBulk({ ...bulk, step: e.target.value })}>
                    {d.steps.map((x) => (
                      <NativeSelectOption key={x.value} value={x.value}>
                        {x.label}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Label>
                {bulk.step === 'assign' ? (
                  <Label>
                    <span>{d.partnerLabel}</span>
                    <NativeSelect value={bulk.place} onChange={(e) => setBulk({ ...bulk, place: e.target.value })}>
                      <NativeSelectOption value="">—</NativeSelectOption>
                      {d.places.map((x) => (
                        <NativeSelectOption key={x.value} value={x.value}>
                          {x.label}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Label>
                ) : null}
                <Label className="flxdn-kbulk__note">
                  <span>{t('Note')}</span>
                  <Input type="text" maxLength={300} value={bulk.note} onChange={(e) => setBulk({ ...bulk, note: e.target.value })} />
                </Label>
                <Button type="button" disabled={p.busy || !sel.length} onClick={p.apply}>
                  {t('Apply')}
                </Button>
              </div>
            ) : null}
            <div className="flxdn-tablewrap">
              <Table className="flxdn-table">
                <TableHeader>
                  <TableRow>
                    {can ? (
                      <TableHead scope="col" className="flxdn-col-cb">
                        <Check checked={all} indeterminate={!all && sel.length > 0} onChange={(x) => setSel(x ? ids : [])} aria-label={t('Select all')} />
                      </TableHead>
                    ) : null}
                    <TableHead scope="col">{t('Code')}</TableHead>
                    <TableHead scope="col">{t('On behalf of')}</TableHead>
                    <TableHead scope="col">{t('Donation')}</TableHead>
                    <TableHead scope="col">{t('Payment')}</TableHead>
                    <TableHead scope="col">{t('Target date')}</TableHead>
                    <TableHead scope="col">{d.partnerLabel}</TableHead>
                    <TableHead scope="col">{t('Status')}</TableHead>
                    <TableHead scope="col">{d.filesLabel}</TableHead>
                    {d.columns.map((c) => (
                      <TableHead key={c} scope="col">
                        {c}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.items.map((it) => (
                    <TableRow key={it.databaseId}>
                      {can ? (
                        <TableCell className="flxdn-col-cb">
                          <Check checked={sel.includes(it.databaseId)} onChange={(x) => setSel(x ? [...sel, it.databaseId] : sel.filter((s) => s !== it.databaseId))} aria-label={it.code} />
                        </TableCell>
                      ) : null}
                      <TableCell className="flxdn-col-main">
                        <a
                          className="flxdn-mono"
                          href={PAGE + '&item=' + it.databaseId}
                          onClick={(e: MouseEvent<HTMLAnchorElement>) => {
                            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                            e.preventDefault();
                            p.onOpenItem(it.databaseId);
                          }}
                        >
                          {it.code}
                        </a>
                        <span className="flxdn-sub2">{it.option}</span>
                      </TableCell>
                      <TableCell data-label={t('On behalf of')}>
                        <span>
                          {it.beneficiary || '—'}
                          {it.phone ? <span className="flxdn-sub2">{it.phone}</span> : null}
                        </span>
                      </TableCell>
                      <TableCell data-label={t('Donation')}>
                        <span>
                          <Go href={it.donationUrl}>#{it.donationId}</Go> {it.donor}
                        </span>
                      </TableCell>
                      <TableCell data-label={t('Payment')}>
                        <span>{it.pay ? <Pill tone={it.pay.tone}>{it.pay.label}</Pill> : '—'}</span>
                      </TableCell>
                      <TableCell data-label={t('Target date')}>
                        <span>
                          <Target t={it.target} />
                        </span>
                      </TableCell>
                      <TableCell data-label={d.partnerLabel}>
                        <span>{it.place || '—'}</span>
                      </TableCell>
                      <TableCell data-label={t('Status')}>
                        <span>
                          <Pill tone={it.tone}>{it.status}</Pill>
                        </span>
                      </TableCell>
                      <TableCell data-label={d.filesLabel}>
                        <span>{it.files || '—'}</span>
                      </TableCell>
                      {d.columns.map((c, i) => (
                        <TableCell key={c} data-label={c}>
                          <span dangerouslySetInnerHTML={{ __html: it.cells[i] ?? '' }} />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
        <div className="flxdn-tablefoot">
          <span>{d.totalLabel}</span>
          <Pager offset={(d.page - 1) * d.perPage} per={d.perPage} total={d.total} hasNext={d.page * d.perPage < d.total} onGo={(o) => p.onPage(o / d.perPage + 1)} />
        </div>
      </Card>
    </div>
  );
}

function Target({ t: x }: { t: { date: string; state: string; label: string } }) {
  if (!x.date) return <>—</>;
  return (
    <>
      {x.date} {x.label ? <Pill tone={x.state === 'late' ? 'failed' : 'pending'}>{x.label}</Pill> : null}
    </>
  );
}

export function TrackItem({ id, query, notice }: { id: number; query: string; notice: ReactNode }) {
  const host = useHost();
  const { t } = useDonate();
  useStartNotice(query);
  const q = useFlxQuery(FlxDonateTrackItem, { id });
  const it = q.data?.flxDonationTrackItem;
  // The islands are printed with the page only: keep the first list (a refetch has none over GraphQL elsewhere).
  const islands = useRef<string[] | null>(null);
  if (it && islands.current === null) islands.current = it.islands;
  const isl = islands.current ?? [];
  const back = (title: string) => (
    <Go className="flxdn-back" href={PAGE}>
      <span aria-hidden="true">‹</span> {title}
    </Go>
  );
  if (!q.data) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Tracked items')} notice={notice}>
        {q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  if (!it) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Item not found.')} notice={notice} actions={back(t('Tracked items'))}>
        {null}
      </Screen>
    );
  }
  return (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={it.title} subtitle={it.subtitle} actions={back(it.listTitle)} notice={notice}>
      <ItemPage it={it} islands={isl} busy={q.isFetching} />
    </Screen>
  );
}

export function TrackItemDrawer({ id, onClose }: { id: number; onClose: () => void }) {
  const host = useHost();
  const { t, open } = useDonate();
  const q = useFlxQuery(FlxDonateTrackItem, { id });
  const it = q.data?.flxDonationTrackItem;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.overlay')) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const href = PAGE + '&item=' + id;
  return (
    <div
      className={'flxdn flxdn-drawer-back' + (shown ? ' is-open' : '')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flxdn-drawer" role="dialog" aria-modal="true" aria-label={it?.title || t('Tracked items')}>
        <header className="flxdn-drawer__head">
          <div className="flxdn-drawer__titles">
            <h2 className="flxdn-drawer__title">
              <span>{it?.title || t('Tracked items')}</span>
              {it ? <Pill tone={it.tone}>{it.status}</Pill> : null}
            </h2>
            {it?.subtitle ? <p className="flxdn-drawer__sub">{it.subtitle}</p> : null}
          </div>
          <div className="flxdn-drawer__actions">
            <a
              className="flxdn-drawer__btn"
              href={href}
              target={host.mode === 'wp' ? '_blank' : undefined}
              rel={host.mode === 'wp' ? 'noopener noreferrer' : undefined}
              title={t('Open in new page')}
              aria-label={t('Open in new page')}
              onClick={
                host.mode === 'wp'
                  ? undefined
                  : (e: MouseEvent<HTMLAnchorElement>) => {
                      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      onClose();
                      open(href);
                    }
              }
            >
              <Ico name="external" size={16} />
            </a>
            <Button variant="ghost" size="icon" type="button" className="flxdn-drawer__btn" onClick={onClose} title={t('Close')} aria-label={t('Close')}>
              ×
            </Button>
          </div>
        </header>
        <div className="flxdn-drawer__body">
          {!q.data ? (
            q.isError ? (
              <Failed retry={() => void q.refetch()} />
            ) : (
              <Loading />
            )
          ) : !it ? (
            <p className="flxdn-muted">{t('Item not found.')}</p>
          ) : (
            <ItemPage key={it.databaseId} it={it} islands={[]} busy={q.isFetching} />
          )}
        </div>
      </aside>
    </div>
  );
}

function Dl({ rows }: { rows: { label: string; html: string }[] }) {
  return (
    <dl className="flxdn-dl">
      {rows.map((r, i) => (
        <div key={r.label + i} style={{ display: 'contents' }}>
          <dt>{r.label}</dt>
          <dd dangerouslySetInnerHTML={{ __html: r.html }} />
        </div>
      ))}
    </dl>
  );
}

function ItemPage({ it, islands, busy }: { it: It; islands: string[]; busy: boolean }) {
  const host = useHost();
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const done = useDone();
  const can = it.canEdit;
  const [v, setV] = useState({ name: it.beneficiary, phone: it.phone, targetDate: it.targetDate });
  const [assign, setAssign] = useState({ place: '', note: '' });
  const [note, setNote] = useState('');
  const [ask, setAsk] = useState<{ text: string; run: () => void; danger: boolean } | null>(null);
  const [previewFile, setPreviewFile] = useState<MediaFile | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileIn = useRef<HTMLInputElement>(null);
  useEffect(() => setV({ name: it.beneficiary, phone: it.phone, targetDate: it.targetDate }), [it.beneficiary, it.phone, it.targetDate]);

  const reload = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrackItem) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrack) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrackBoard) });
  };
  const fail = (e: Error) => told({ kind: 'error', text: e.message || t('The action could not be completed.') });
  const after = (res: Parameters<ReturnType<typeof useDone>>[0]) => {
    setAsk(null);
    const ok = done(res);
    reload();
    return ok;
  };
  const apply = useFlxMutation(FlxDonationTrackApply, {
    onSuccess: (r) => {
      if (after(r.flxDonationTrackApply)) setAssign({ place: '', note: '' });
    },
    onError: fail,
  });
  const edit = useFlxMutation(FlxDonationTrackEdit, { onSuccess: (r) => void after(r.flxDonationTrackEdit), onError: fail });
  const addNote = useFlxMutation(FlxDonationTrackNote, {
    onSuccess: (r) => {
      if (after(r.flxDonationTrackNote)) setNote('');
    },
    onError: fail,
  });
  const sender = useSendFile();
  const remove = useFlxMutation(FlxDonationTrackFileRemove, { onSuccess: (r) => void after(r.flxDonationTrackFileRemove), onError: fail });
  const pending = apply.isPending || edit.isPending || addNote.isPending || sender.pending || remove.isPending || uploading;
  const step = (s: string, extra: { place?: string; note?: string } = {}) => apply.mutate({ input: { ids: [it.databaseId], step: s, place: extra.place ?? '', note: extra.note ?? '' } });

  const uploadFiles = async (list: FileList | File[]) => {
    const files = Array.from(list);
    if (!files.length || !it.uploadUrl || uploading) return;
    setUploading(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append('action', 'flxb_track_file_upload');
        fd.append('id', String(it.databaseId));
        fd.append('_wpnonce', it.uploadNonce);
        fd.append('file', file);
        const res = await fetch(it.uploadUrl, {
          method: 'POST',
          body: fd,
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        });
        const json = (await res.json().catch(() => null)) as { success?: boolean; data?: { message?: string } } | null;
        if (!res.ok || (json && json.success === false)) {
          throw new Error(json?.data?.message || t('The action could not be completed.'));
        }
      }
      told({ kind: 'ok', text: t('File added.') });
      reload();
    } catch (e) {
      fail(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setUploading(false);
      if (fileIn.current) fileIn.current.value = '';
    }
  };

  return (
    <div className={busy ? 'is-busy' : undefined}>
      <ol className={'flxdn-kflow' + (it.canceled ? ' is-canceled' : '')}>
        {it.flow.map((f) => (
          <li key={f.label} className={f.state ? 'is-' + f.state : undefined}>
            <b>{f.label}</b>
            <span>{f.date}</span>
          </li>
        ))}
      </ol>
      {it.canceled ? (
        <div className="flxdn-notice flxdn-notice--warn">
          <p>{t('This item is canceled.')}</p>
        </div>
      ) : null}
      {it.late ? (
        <div className="flxdn-notice flxdn-notice--warn">
          <p>{t('The target date has passed and it is not completed yet.')}</p>
        </div>
      ) : null}

      {/* Card 1: compact main record + inline status & partner controls */}
      <Card className="flxdn-card">
        <CardHeader className="flxdn-card__head">
          <CardTitle role="heading" aria-level={2} className="flxdn-card__title">{it.itemLabel}</CardTitle>
          <Pill tone={it.tone}>{it.status}</Pill>
        </CardHeader>
        <Dl rows={it.details} />
        {can ? (
          <form
            className="flxdn-form flxdn-kform"
            onSubmit={(e) => {
              e.preventDefault();
              edit.mutate({ input: { id: it.databaseId, ...v } });
            }}
          >
            <div className="flxdn-fields-2">
              <div className="flxdn-field">
                <Label htmlFor="flxdn-kn">{t('On behalf of')}</Label>
                <Input id="flxdn-kn" type="text" maxLength={190} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
              </div>
              <div className="flxdn-field">
                <Label htmlFor="flxdn-kp">{t('Owner phone')}</Label>
                <Input id="flxdn-kp" type="tel" maxLength={32} value={v.phone} placeholder={t('Empty = donor phone')} onChange={(e) => setV({ ...v, phone: e.target.value })} />
              </div>
            </div>
            <div className="flxdn-field">
              <Label htmlFor="flxdn-kt">{t('Target date')}</Label>
              <DatePicker id="flxdn-kt" value={v.targetDate} onChange={(x: string) => setV({ ...v, targetDate: x })} />
            </div>
            <div className="flxdn-formactions">
              <Button variant="outline" size="sm" type="submit" disabled={pending}>
                {t('Save')}
              </Button>
            </div>
          </form>
        ) : (
          <dl className="flxdn-dl">
            <dt>{t('On behalf of')}</dt>
            <dd>{it.beneficiary}</dd>
          </dl>
        )}

        {can ? (
          <div className="flxdn-ksub">
            <h3 className="flxdn-ksub__title">{t('Status')}</h3>
            {it.canAssign ? (
              <form
                className="flxdn-form flxdn-kform"
                onSubmit={(e) => {
                  e.preventDefault();
                  step('assign', assign);
                }}
              >
                <div className="flxdn-fields-2">
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-kpl">{it.assignLabel}</Label>
                    <NativeSelect id="flxdn-kpl" value={assign.place} onChange={(e) => setAssign({ ...assign, place: e.target.value })}>
                      <NativeSelectOption value="">— {it.partnerLabel} —</NativeSelectOption>
                      {it.places.map((x) => (
                        <NativeSelectOption key={x.value} value={x.value}>
                          {x.label}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-kan">{t('Note')}</Label>
                    <Input id="flxdn-kan" type="text" maxLength={300} value={assign.note} onChange={(e) => setAssign({ ...assign, note: e.target.value })} />
                  </div>
                </div>
                <div className="flxdn-formactions">
                  <Button size="sm" type="submit" disabled={pending}>
                    {it.assignLabel}
                  </Button>
                </div>
              </form>
            ) : null}
            {it.actions.length ? (
              <div className="flxdn-kbtns">
                {it.actions.map((a) => (
                  <Button variant={a.tone === 'primary' ? 'default' : a.tone === 'danger' ? 'destructive' : 'outline'} size="sm"
                    key={a.step}
                    type="button"
                    disabled={pending}
                    onClick={() => (a.confirm ? setAsk({ text: a.confirm, run: () => step(a.step), danger: a.tone === 'danger' }) : step(a.step))}
                  >
                    {a.label}
                  </Button>
                ))}
              </div>
            ) : null}
            <form
              className="flxdn-knote-inline"
              onSubmit={(e) => {
                e.preventDefault();
                addNote.mutate({ input: { id: it.databaseId, note } });
              }}
            >
              <Input id="flxdn-knote" type="text" maxLength={300} required value={note} placeholder={t('Add a note to the history')} aria-label={t('Add a note to the history')} onChange={(e) => setNote(e.target.value)} />
              <Button variant="outline" size="sm" type="submit" disabled={pending}>
                {t('Add note')}
              </Button>
            </form>
          </div>
        ) : null}
      </Card>

      {/* Card 2: Videos & files with clickable preview and drag-and-drop upload */}
      <Card className="flxdn-card flxdn-card--gap">
        <CardHeader className="flxdn-card__head">
          <div>
            <CardTitle role="heading" aria-level={2} className="flxdn-card__title">{it.filesLabel}</CardTitle>
            <CardDescription className="flxdn-card__hint">{it.filesHint}</CardDescription>
          </div>
          {it.files.length + it.docs.length ? <Pill tone="muted">{String(it.files.length + it.docs.length)}</Pill> : null}
        </CardHeader>
        {it.files.length + it.docs.length ? (
          <div className="flxdn-kmedia-grid">
            {[...it.docs, ...it.files].map((f) => (
              <div key={f.key || f.att} className="flxdn-kmedia-card">
                <Button variant="ghost" size="sm"
                  type="button"
                  className="flxdn-kmedia-thumb"
                  onClick={() => setPreviewFile(f)}
                  aria-label={t('Preview') + ': ' + f.name}
                >
                  <Thumb f={f} />
                  <span className="flxdn-kmedia-badge">{f.kind === 'video' ? '▶' : f.kind === 'image' ? '🔍' : '📄'}</span>
                </Button>
                <div className="flxdn-kmedia-body">
                  <Button variant="link" size="sm" type="button" className="flxdn-kmedia-name" onClick={() => setPreviewFile(f)}>
                    {f.name || it.filesLabel}
                  </Button>
                  <span className="flxdn-kmedia-meta">{f.meta}</span>
                  {f.sent.length ? (
                    <div className="flxdn-kmedia-pills">
                      {f.sent.map((s) => (
                        <Pill key={s} tone="ok">
                          {s}
                        </Pill>
                      ))}
                    </div>
                  ) : null}
                  <div className="flxdn-kbtns">
                    <Button variant="outline" size="sm" asChild>
                      <a href={f.downloadUrl} download={f.name}><Ico name="download" size={14} /> {t('Download')}</a>
                    </Button>
                    {can ? <SendButtons itemId={it.databaseId} file={f} myPhone={it.myPhone} canSend={it.canSend} send={sender.send} pending={pending} small /> : null}
                    {can && f.att > 0 ? (
                      <Button variant="link" size="sm"
                        type="button"
                        className="flxdn-linkbtn flxdn-linkbtn--danger"
                        disabled={pending}
                        onClick={() => setAsk({ text: t('Remove this file from the item? It stays in the media library.'), run: () => remove.mutate({ input: { id: it.databaseId, att: f.att } }), danger: true })}
                      >
                        {t('Remove')}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="flxdn-muted">{t('No file yet.')}</p>
        )}
        {can && it.sendHint ? <p className="flxdn-muted">{it.sendHint}</p> : null}
        {can && it.uploadUrl && host.mode === 'wp' ? (
          <div
            className={'flxdn-dropzone' + (dragOver ? ' is-over' : '') + (uploading ? ' is-busy' : '')}
            role="button"
            tabIndex={0}
            onClick={() => !uploading && fileIn.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                e.preventDefault();
                fileIn.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (!dragOver) setDragOver(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files?.length) void uploadFiles(e.dataTransfer.files);
            }}
          >
            <input
              ref={fileIn}
              id="flxdn-kfile"
              type="file"
              multiple
              hidden
              accept="video/*,image/*,audio/*,application/pdf"
              onChange={(e) => {
                if (e.target.files?.length) void uploadFiles(e.target.files);
              }}
            />
            <span className="flxdn-dropzone__ico" aria-hidden="true">
              {uploading ? '⏳' : '⬆'}
            </span>
            <strong className="flxdn-dropzone__title">
              {uploading ? t('Uploading...') : t('Drag & drop a file here or click to choose')}
            </strong>
            <span className="flxdn-dropzone__hint">{t('Video, photo, audio or PDF')}</span>
          </div>
        ) : null}
      </Card>

      {islands.includes('xtabs') ? <IslandNode id="xtabs" /> : null}

      {/* Card 3: Donation & payment moved further down */}
      <Card className="flxdn-card flxdn-card--gap">
        <CardHeader className="flxdn-card__head">
          <CardTitle role="heading" aria-level={2} className="flxdn-card__title">{t('Donation and payment')}</CardTitle>
          {it.donationStatus ? <Pill tone={it.donationTone}>{it.donationStatus}</Pill> : null}
        </CardHeader>
        <Dl rows={it.payment} />
        {it.unpaid ? <p className="flxdn-notice flxdn-notice--warn">{t('Payment not received yet.')}</p> : null}
      </Card>

      <Card className="flxdn-card flxdn-card--gap">
        <CardHeader className="flxdn-card__head">
          <CardTitle role="heading" aria-level={2} className="flxdn-card__title">{t('History')}</CardTitle>
        </CardHeader>
        <ol className="flxdn-ktime">
          {it.history.map((h, i) => (
            <li key={i} className={'flxdn-ktime--' + h.event}>
              <time>{h.date}</time>
              <div>
                <b>{h.label}</b>
                {h.more ? ' · ' + h.more : null}
                {h.note ? <p>{h.note}</p> : null}
                <span className="flxdn-sub2">{h.user}</span>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      {previewFile ? <FileViewer itemId={it.databaseId} file={previewFile} canSend={can && it.canSend} myPhone={it.myPhone} onClose={() => setPreviewFile(null)} /> : null}

      {ask ? (
        <Modal title={t('Are you sure?')} onClose={() => !pending && setAsk(null)}>
          <p>{ask.text}</p>
          <div className="flxdn-actions">
            <Button variant="outline" type="button" disabled={pending} onClick={() => setAsk(null)}>
              {t('Close')}
            </Button>
            <Button variant={ask.danger ? 'destructive' : 'default'} type="button" disabled={pending} onClick={ask.run}>
              {t('OK')}
            </Button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function Thumb({ f }: { f: MediaFile }) {
  if (f.kind === 'video') return <video preload="metadata" muted playsInline src={f.url} />;
  if (f.kind === 'image') return <img src={f.url} alt="" loading="lazy" />;
  return (
    <span className="flxdn-kmedia-icon">
      <Ico name="file" size={24} />
    </span>
  );
}

