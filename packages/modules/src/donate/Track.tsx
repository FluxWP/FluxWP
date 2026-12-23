// Tracking (tracking module, ?page=flxb-track): the list of tracked items with its status tabs, filters and
// bulk steps, and one item's page (?item=N): flow strip, details, donation and payment, status buttons,
// files and history. PHP preloads the page of the address (FLXB_Admin::preload_track()). A file upload stays
// a form post (the file goes with it); the extra detail tabs are printed by PHP as an island.
import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import { Check, DataTable, DatePicker, ListFilters, Loading, Screen, Select, Tabs, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, Field, Input, Label, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Download, ExternalLink, Eye, File as FileIcon, Heart, LoaderCircle, Play, Plus, Trash2, Upload } from 'lucide-react';
import { useHost } from '../host';
import { deferred } from '../deferred';
import { ConfirmDialog, EmptyBox, FieldGroup, FileDrop, FormSheet, Note, Section, useLeaveGuard } from '../parts';
import { IslandNode } from './Detail';
import { Facts, Failed, Go, Pill, useBackButton, useDonate, useTold } from './shared';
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
  const done = useTold();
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
    <List d={d} filter={filter} search={search} setSearch={setSearch} patch={patch} clear={() => set({ ...(filter.status ? { status: filter.status } : {}), ...(filter.search ? { search: filter.search } : {}) })} sel={sel} setSel={setSel} bulk={bulk} setBulk={setBulk} apply={() => apply.mutate({ input: { ids: sel, ...bulk } })} busy={apply.isPending} onPage={(p) => setPage(p)} fetching={q.isFetching} onOpenItem={onOpenItem} />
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
                <Go href={a.url}>
                  {a.primary ? <Plus aria-hidden="true" /> : null} {a.label}
                </Go>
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
  clear: () => void;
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
  const columns: DataTableColumn<L['items'][number]>[] = [
    {
      id: 'code',
      label: t('Code'),
      className: 'flxpt-nowrap',
      render: (it) => (
        <div className="flxpt-cell">
          <a
            href={PAGE + '&item=' + it.databaseId}
            onClick={(e) => {
              if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              p.onOpenItem(it.databaseId);
            }}
          >
            <code>{it.code}</code>
          </a>
          {it.option ? <small>{it.option}</small> : null}
        </div>
      ),
    },
    {
      id: 'who',
      label: t('On behalf of'),
      className: 'flxdn-who',
      render: (it) => (
        <div className="flxpt-cell">
          <span>{it.beneficiary || '—'}</span>
          {it.phone ? (
            <small>
              <bdi dir="ltr">{it.phone}</bdi>
            </small>
          ) : null}
        </div>
      ),
    },
    {
      id: 'donation',
      label: t('Donation'),
      render: (it) => (
        <div className="flxpt-cell">
          <Go href={it.donationUrl}>#{it.donationId}</Go>
          {it.donor ? <small>{it.donor}</small> : null}
        </div>
      ),
    },
    { id: 'payment', label: t('Payment'), render: (it) => (it.pay ? <Pill tone={it.pay.tone}>{it.pay.label}</Pill> : '—') },
    { id: 'target', label: t('Target date'), render: (it) => <Target t={it.target} /> },
    { id: 'place', label: d.partnerLabel, render: (it) => it.place || '—' },
    { id: 'status', label: t('Status'), render: (it) => <Pill tone={it.tone}>{it.status}</Pill> },
    { id: 'files', label: d.filesLabel, className: 'flxpt-num', render: (it) => it.files || '—' },
    ...d.columns.map((c, i): DataTableColumn<L['items'][number]> => ({ id: 'x' + i, label: c, render: (it) => <span dangerouslySetInnerHTML={{ __html: it.cells[i] ?? '' }} /> })),
  ];
  const used = [filter.typeId ? 1 : 0, filter.place ? 1 : 0, filter.paid ? 1 : 0, filter.due ? 1 : 0].reduce((a, b) => a + b, 0);
  const bar = (
    <div className="flxdn-bulk">
      <SelectField value={bulk.step} onValueChange={(next) => setBulk({ ...bulk, step: next })} aria-label={t('Selected')}>
        {d.steps.map((x) => (
          <SelectOption key={x.value} value={x.value}>
            {x.label}
          </SelectOption>
        ))}
      </SelectField>
      {bulk.step === 'assign' ? (
        <SelectField value={bulk.place} onValueChange={(next) => setBulk({ ...bulk, place: next })} aria-label={d.partnerLabel}>
          <SelectOption value="">— {d.partnerLabel} —</SelectOption>
          {d.places.map((x) => (
            <SelectOption key={x.value} value={x.value}>
              {x.label}
            </SelectOption>
          ))}
        </SelectField>
      ) : null}
      <Input type="text" maxLength={300} value={bulk.note} placeholder={t('Note')} aria-label={t('Note')} onChange={(e) => setBulk({ ...bulk, note: e.target.value })} />
      <Button type="button" disabled={p.busy} onClick={p.apply}>
        {t('Apply')}
      </Button>
    </div>
  );
  return (
    <>
      <Tabs size="seg" label={t('Status')} current={filter.status ?? ''} onChange={(x) => p.patch('status', x)} items={d.tabs.map((x) => ({ id: x.value, label: x.label, badge: x.count }))} />
      <DataTable
        id="flxb-track"
        label={d.title}
        rows={d.items}
        rowId={(it) => String(it.databaseId)}
        columns={columns}
        busy={p.fetching}
        onRowClick={(it) => p.onOpenItem(it.databaseId)}
        header={<span>{d.totalLabel}</span>}
        status={
          d.items.length ? undefined : (
            <EmptyBox icon={Heart} title={t('Nothing to track yet')} body={t('An item is created for every unit of a donation type that is tracked one by one (Donation types › Tracking).')} />
          )
        }
        searchActive={!!filter.search}
        filtersActive={used > 0}
        toolbar={({ search, filters }) => (
          <ListFilters
            id="flxb-track"
            active={used}
            onClear={used ? p.clear : undefined}
            search={
              search && {
                label: t('Search'),
                placeholder: t('Code, name, phone, donation no…'),
                value: p.search,
                onChange: p.setSearch,
                onSubmit: () => p.patch('search', p.search.trim()),
                onClear: filter.search ? () => (p.setSearch(''), p.patch('search', '')) : undefined,
              }
            }
          >
            {filters && (
              <>
                {d.types.length ? (
                  <Label>
                    {t('Donation type')}
                    <Select value={String(filter.typeId ?? '')} onChange={(x) => p.patch('typeId', Number(x) || undefined)} options={[{ value: '', label: t('All types') }, ...d.types]} aria-label={t('Donation type')} />
                  </Label>
                ) : null}
                <Label>
                  {d.partnerLabel}
                  <Select value={filter.place ?? ''} onChange={(x) => p.patch('place', x)} options={[{ value: '', label: t('All') }, ...d.places]} aria-label={d.partnerLabel} />
                </Label>
                <Label>
                  {t('Payment')}
                  <SelectField value={filter.paid ?? ''} onValueChange={(next) => p.patch('paid', next)} aria-label={t('Payment')}>
                    <SelectOption value="">{t('Any payment')}</SelectOption>
                    <SelectOption value="1">{t('Paid')}</SelectOption>
                    <SelectOption value="0">{t('Not paid')}</SelectOption>
                  </SelectField>
                </Label>
                <Check checked={!!filter.due} onChange={(x) => p.patch('due', x)}>
                  {t('Due now')}
                </Check>
              </>
            )}
          </ListFilters>
        )}
        selection={d.canEdit ? { selected: new Set(sel.map(String)), onChange: (next) => setSel(Array.from(next, Number)), label: (it) => it.code, actions: bar } : undefined}
        pagination={{ total: d.total, per: d.perPage, page: d.page, onPage: p.onPage }}
      />
    </>
  );
}

function Target({ t: x }: { t: { date: string; state: string; label: string } }) {
  if (!x.date) return <>—</>;
  return (
    <div className="flxpt-cell">
      <span className="flxpt-nowrap">{x.date}</span>
      {x.label ? <Pill tone={x.state === 'late' ? 'failed' : 'pending'}>{x.label}</Pill> : null}
    </div>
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
  const back = useBackButton(PAGE, it?.listTitle || t('Tracked items'));
  if (!q.data) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Tracked items')} notice={notice}>
        {q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  if (!it) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Item not found.')} notice={notice} backButton={back}>
        {null}
      </Screen>
    );
  }
  return (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={it.title} subtitle={it.subtitle} backButton={back} notice={notice}>
      <ItemPage it={it} islands={isl} busy={q.isFetching} />
    </Screen>
  );
}

/** One item beside the list or the board. */
function TrackItemDrawer({ id, onClose }: { id: number; onClose: () => void }) {
  const host = useHost();
  const { t } = useDonate();
  const q = useFlxQuery(FlxDonateTrackItem, { id });
  const it = q.data?.flxDonationTrackItem;
  const href = PAGE + '&item=' + id;
  return (
    <FormSheet
      size="xl"
      title={
        <span className="flxpt-row">
          {it?.title || t('Tracked items')}
          {it ? <Pill tone={it.tone}>{it.status}</Pill> : null}
        </span>
      }
      text={it?.subtitle}
      actions={
        <Button variant="ghost" size="icon-sm" asChild>
          {host.mode === 'wp' ? (
            <a href={href} target="_blank" rel="noopener noreferrer" title={t('Open in new page')} aria-label={t('Open in new page')}>
              <ExternalLink aria-hidden="true" />
            </a>
          ) : (
            <Go href={href} title={t('Open in new page')} aria-label={t('Open in new page')} onClick={onClose}>
              <ExternalLink aria-hidden="true" />
            </Go>
          )}
        </Button>
      }
      onClose={onClose}
    >
      {!q.data ? q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading /> : !it ? <p className="flxpt-muted">{t('Item not found.')}</p> : <ItemPage key={it.databaseId} it={it} islands={[]} busy={q.isFetching} />}
    </FormSheet>
  );
}

function ItemPage({ it, islands, busy }: { it: It; islands: string[]; busy: boolean }) {
  const host = useHost();
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const done = useTold();
  const can = it.canEdit;
  const [v, setV] = useState({ name: it.beneficiary, phone: it.phone, targetDate: it.targetDate });
  const [assign, setAssign] = useState({ place: '', note: '' });
  const [note, setNote] = useState('');
  const [ask, setAsk] = useState<{ text: string; run: () => void; danger: boolean } | null>(null);
  const [previewFile, setPreviewFile] = useState<MediaFile | null>(null);
  const [uploading, setUploading] = useState(false);
  useEffect(() => setV({ name: it.beneficiary, phone: it.phone, targetDate: it.targetDate }), [it.beneficiary, it.phone, it.targetDate]);

  const reload = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrackItem) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrack) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrackBoard) });
  };
  const fail = (e: Error) => told({ kind: 'error', text: e.message || t('The action could not be completed.') });
  const after = (res: Parameters<ReturnType<typeof useTold>>[0]) => {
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
  const dirty = can && (v.name !== it.beneficiary || v.phone !== it.phone || v.targetDate !== it.targetDate);
  useLeaveGuard(dirty);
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

  const uploadFiles = async (files: File[]) => {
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
    }
  };

  const files = [...it.docs, ...it.files];

  return (
    <div className="flxpt-stack" aria-busy={busy}>
      <ol className={'flxdn-flow' + (it.canceled ? ' is-canceled' : '')}>
        {it.flow.map((f) => (
          <li key={f.label} className={f.state ? 'is-' + f.state : undefined}>
            <b>{f.label}</b>
            <small>{f.date}</small>
          </li>
        ))}
      </ol>
      {it.canceled ? <Note kind="warn">{t('This item is canceled.')}</Note> : null}
      {it.late ? <Note kind="warn">{t('The target date has passed and it is not completed yet.')}</Note> : null}

      <Section title={it.itemLabel} actions={<Pill tone={it.tone}>{it.status}</Pill>}>
        <Facts rows={it.details} />
        {can ? (
          <form
            className="flxpt-stack"
            onSubmit={(e) => {
              e.preventDefault();
              edit.mutate({ input: { id: it.databaseId, ...v } });
            }}
          >
            <div className="flxpt-fields">
              <Field label={t('On behalf of')}>
                <Input type="text" maxLength={190} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
              </Field>
              <Field label={t('Owner phone')}>
                <Input type="tel" maxLength={32} value={v.phone} placeholder={t('Empty = donor phone')} onChange={(e) => setV({ ...v, phone: e.target.value })} />
              </Field>
              <Field label={t('Target date')}>
                <DatePicker value={v.targetDate} onChange={(x: string) => setV({ ...v, targetDate: x })} />
              </Field>
            </div>
            <Button variant={dirty ? 'default' : 'outline'} type="submit" className="flxdn-start" disabled={pending}>
              {t('Save')}
            </Button>
          </form>
        ) : (
          <Facts rows={[{ label: t('On behalf of'), value: it.beneficiary }]} />
        )}

        {can ? (
          <FieldGroup title={t('Status')}>
            {it.canAssign ? (
              <form
                className="flxpt-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  step('assign', assign);
                }}
              >
                <div className="flxpt-fields">
                  <Field label={it.assignLabel}>
                    <SelectField value={assign.place} onValueChange={(next) => setAssign({ ...assign, place: next })}>
                      <SelectOption value="">— {it.partnerLabel} —</SelectOption>
                      {it.places.map((x) => (
                        <SelectOption key={x.value} value={x.value}>
                          {x.label}
                        </SelectOption>
                      ))}
                    </SelectField>
                  </Field>
                  <Field label={t('Note')}>
                    <Input type="text" maxLength={300} value={assign.note} onChange={(e) => setAssign({ ...assign, note: e.target.value })} />
                  </Field>
                </div>
                <Button type="submit" className="flxdn-start" disabled={pending}>
                  {it.assignLabel}
                </Button>
              </form>
            ) : null}
            {it.actions.length ? (
              <div className="flxpt-row">
                {it.actions.map((a) => (
                  <Button
                    variant={a.tone === 'primary' ? 'default' : a.tone === 'danger' ? 'destructive' : 'outline'}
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
              className="flxdn-inline"
              onSubmit={(e) => {
                e.preventDefault();
                addNote.mutate({ input: { id: it.databaseId, note } });
              }}
            >
              <Input type="text" maxLength={300} required value={note} placeholder={t('Add a note to the history')} aria-label={t('Add a note to the history')} onChange={(e) => setNote(e.target.value)} />
              <Button variant="outline" type="submit" disabled={pending}>
                {t('Add note')}
              </Button>
            </form>
          </FieldGroup>
        ) : null}
      </Section>

      <Section title={it.filesLabel} description={it.filesHint} actions={files.length ? <Badge variant="secondary">{files.length}</Badge> : null}>
        {files.length ? (
          <ul className="flxdn-files">
            {files.map((f) => (
              <li key={f.key || f.att}>
                <Button variant="ghost" size={null} type="button" className="flxdn-files__thumb" onClick={() => setPreviewFile(f)} aria-label={t('Preview') + ': ' + f.name}>
                  <Thumb f={f} />
                  <span>{f.kind === 'video' ? <Play aria-hidden="true" /> : <Eye aria-hidden="true" />}</span>
                </Button>
                <div className="flxpt-cell">
                  <b>{f.name || it.filesLabel}</b>
                  <small>{f.meta}</small>
                  {f.sent.length ? (
                    <span className="flxpt-row">
                      {f.sent.map((s) => (
                        <Pill key={s} tone="ok">
                          {s}
                        </Pill>
                      ))}
                    </span>
                  ) : null}
                </div>
                <div className="flxpt-row">
                  <Button variant="outline" size="xs" asChild>
                    <a href={f.downloadUrl} download={f.name}>
                      <Download aria-hidden="true" /> {t('Download')}
                    </a>
                  </Button>
                  {can ? <SendButtons itemId={it.databaseId} file={f} myPhone={it.myPhone} canSend={it.canSend} send={sender.send} pending={pending} small /> : null}
                  {can && f.att > 0 ? (
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      type="button"
                      className="is-last"
                      disabled={pending}
                      title={t('Remove')}
                      aria-label={t('Remove') + ' · ' + f.name}
                      onClick={() => setAsk({ text: t('Remove this file from the item? It stays in the media library.'), run: () => remove.mutate({ input: { id: it.databaseId, att: f.att } }), danger: true })}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flxpt-muted">{t('No file yet.')}</p>
        )}
        {can && it.sendHint ? <p className="flxpt-muted">{it.sendHint}</p> : null}
        {can && it.uploadUrl && host.mode === 'wp' ? (
          <FileDrop
            icon={uploading ? LoaderCircle : Upload}
            label={uploading ? t('Uploading...') : t('Drag & drop a file here or click to choose')}
            hint={t('Video, photo, audio or PDF')}
            accept="video/*,image/*,audio/*,application/pdf"
            disabled={uploading}
            onFiles={(list) => void uploadFiles(list)}
          />
        ) : null}
      </Section>

      {islands.includes('xtabs') ? <IslandNode id="xtabs" /> : null}

      <Section title={t('Donation and payment')} actions={it.donationStatus ? <Pill tone={it.donationTone}>{it.donationStatus}</Pill> : null}>
        <Facts rows={it.payment} />
        {it.unpaid ? <Note kind="warn">{t('Payment not received yet.')}</Note> : null}
      </Section>

      <Section title={t('History')}>
        <ol className="flxdn-time">
          {it.history.map((h, i) => (
            <li key={i} className={['revoked', 'canceled', 'video_del'].includes(h.event) ? 'is-bad' : undefined}>
              <time>{h.date}</time>
              <div className="flxpt-cell">
                <span>
                  <b>{h.label}</b>
                  {h.more ? ' · ' + h.more : null}
                </span>
                {h.note ? <p>{h.note}</p> : null}
                <small>{h.user}</small>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      {previewFile ? <FileViewer itemId={it.databaseId} file={previewFile} canSend={can && it.canSend} myPhone={it.myPhone} onClose={() => setPreviewFile(null)} /> : null}
      {ask ? <ConfirmDialog title={t('Are you sure?')} text={ask.text} cancel={t('Close')} action={t('OK')} safe={!ask.danger} busy={pending} onConfirm={ask.run} onClose={() => setAsk(null)} /> : null}
    </div>
  );
}

function Thumb({ f }: { f: MediaFile }) {
  if (f.kind === 'video') return <video preload="metadata" muted playsInline src={f.url} />;
  if (f.kind === 'image') return <img src={f.url} alt="" loading="lazy" />;
  return <FileIcon size={24} aria-hidden="true" />;
}
