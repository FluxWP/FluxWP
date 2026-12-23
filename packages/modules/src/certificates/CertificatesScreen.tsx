// The shell of every certificates page, plus records and people; the other pages are in their own files.
// Reads and writes go through plugins/flx-certificates/graphql/operations.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Award, Plus, Users } from 'lucide-react';
import { DataTable, ListFilters, Loading, Screen, listPerPage, type DataTableColumn } from '@fluxwp/ui';
import { Button, Field, Input, Label, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxCan, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxCertificateBulk,
  FlxCertificateDirectory,
  FlxCertificatePerson,
  FlxCertificatePersonDelete,
  FlxCertificatePersonMessages,
  FlxCertificatePersonSave,
  FlxCertificateRecords,
  FlxCertificateSend,
  FlxCertificateSetReferrer,
  FlxCertificateSetStatus,
  FlxCertificateShell,
} from '@fluxwp/graphql/operations';
import type { FlxCertificateBulkAction, FlxCertificateChannel, FlxCertificateDirectoryQuery, FlxCertificateFilterInput, FlxCertificateRecordsQuery, FlxCertificateStatus } from '@fluxwp/graphql/types';
import { useHost } from '../host';
import { EmptyBox, FormDialog, Note, NoticeBar, RowMenu, Section } from '../parts';
import { msg, translator, type Translate } from './i18n';
import { Bulk } from './Bulk';
import { Create } from './Create';
import { Dashboard } from './Dashboard';
import { EventEditor, Events } from './Events';
import { Logs } from './Logs';
import { Queue } from './Queue';
import { Settings } from './Settings';
import { System } from './System';
import { TemplateEditor } from './TemplateEditor';
import { Templates } from './Templates';
import { PAGES, pathOf, tabOf, to, useRoute } from './routing';
import { CHANNEL_NAME, ChannelIcon, Forward, GoCtx, HeadActions, HeadCtx, Link, LoadError, MenuAction, MenuLink, ShellCtx, SlotCtx, State, afterOf, ask, dayOf, errText, useGo, useHead, type Head, type Notice } from './shared';
import './certificates.css';

type Row = FlxCertificateRecordsQuery['flxCertificates']['nodes'][number];
type PersonRow = FlxCertificateDirectoryQuery['flxCertificateDirectory']['nodes'][number];

interface ListFilter {
  search: string;
  status: '' | FlxCertificateStatus;
  event: string;
  template: string;
  ref: string;
  by: string;
  person: number;
}

const emptyFilter = (person = 0): ListFilter => ({ search: '', status: '', event: '', template: '', ref: '', by: '', person });

/** Filters of an address: #/records?person=3&status=active (old links used the same names). */
function filterOf(q: URLSearchParams): ListFilter {
  const status = (q.get('status') ?? '').toUpperCase();
  return {
    search: q.get('s') ?? '',
    status: status === 'ACTIVE' || status === 'REVOKED' ? status : '',
    event: q.get('event') ?? '',
    template: q.get('template') ?? '',
    ref: q.get('ref') ?? '',
    by: q.get('by') ?? '',
    person: Number(q.get('person')) || 0,
  };
}

function toFilter(f: ListFilter): FlxCertificateFilterInput {
  const out: FlxCertificateFilterInput = {};
  if (f.search.trim()) out.search = f.search.trim();
  if (f.status) out.status = f.status;
  if (f.event !== '') out.eventId = Number(f.event);
  if (f.template) out.templateId = Number(f.template);
  if (f.ref !== '') out.referrerId = Number(f.ref);
  if (f.by) out.createdBy = Number(f.by);
  if (f.person) out.personId = f.person;
  return out;
}

function bulkChannel(value: string): string {
  if (value === 'whatsapp') return 'whatsapp';
  if (value === 'email') return 'email';
  return 'sms';
}

function personBits(row: Row): { name: string; email: string; phone: string } {
  const p = row.person;
  if (!p || !('name' in p)) return { name: '', email: '', phone: '' };
  return { name: p.name, email: p.email ?? '', phone: p.phone?.display ?? '' };
}

export function CertificatesScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Certificates />
    </FlxGraphQLProvider>
  );
}

/** Result of a classic action that came back with ?flxs_msg= / ?flxs_err= (read before the address is cleaned). */
function urlNotice(): Notice | null {
  const q = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
  const err = q.get('flxs_err');
  const msg = q.get('flxs_msg');
  return err ? { kind: 'bad', text: err } : msg ? { kind: 'ok', text: msg } : null;
}

function Certificates() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t, tn } = useMemo(() => translator(i18n.language), [i18n.language]);
  const [notice, setNotice] = useState<Notice | null>(urlNotice);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const [route, navigate] = useRoute(host.startPage || 'records', host.mode, slot);
  const [head, setHeadState] = useState<Head>({});
  const setHead = useCallback((h: Head) => setHeadState((cur) => (cur.title === h.title && cur.sub === h.sub ? cur : h)), []);
  const shell = useFlxQuery(FlxCertificateShell, {}).data?.flxCertificateShell;
  const { name, id, q } = route;
  // The result of an action belongs to the page it was made on, or to the page it leads to (go's second argument).
  const at = name + '/' + id;
  const shown = useRef(at);
  const next = useRef<Notice | null>(null);
  useEffect(() => {
    if (shown.current === at) return;
    shown.current = at;
    setNotice(next.current);
    next.current = null;
  }, [at]);
  const go = useCallback(
    (path: string, after?: Notice) => {
      const [name = '', id = ''] = (path.split('?')[0] ?? '').split('/');
      if (name + '/' + id === shown.current) setNotice(after ?? null);
      else next.current = after ?? null;
      navigate(path);
    },
    [navigate],
  );
  const tabs = (shell?.pages ?? []).map((p) => ({ id: PAGES[p].route, label: t(PAGES[p].label) }));
  return (
    <ShellCtx.Provider value={shell ?? null}>
      <GoCtx.Provider value={go}>
        <HeadCtx.Provider value={setHead}>
          <SlotCtx.Provider value={slot}>
            <Screen<string>
              className="flxs-app flxpt-app flx-reui"
              width="wide"
              icon={host.appIcon}
              title={head.title || t('Certificates')}
              subtitle={head.sub || undefined}
              actions={<div className="flxpt-row" ref={setSlot} />}
              notice={<NoticeBar notice={notice} close={t('Close')} onClose={() => setNotice(null)} />}
              tabs={tabs}
              tab={tabOf(name)}
              onTab={go}
            >
              {name === 'records' && <Records key={route.key} t={t} tn={tn} start={filterOf(q)} onNotice={setNotice} />}
              {name === 'new' && <Create key={id} t={t} id={Number(id) || undefined} onNotice={setNotice} onNew={() => go('new')} />}
              {name === 'people' && id !== 'add' && <People t={t} />}
              {name === 'people' && id === 'add' && <AddPerson t={t} onNotice={setNotice} onSaved={(person) => go('person/' + person, { kind: 'ok', text: t('Saved.') })} />}
              {name === 'person' && <PersonDetail key={id} t={t} id={Number(id) || 0} onNotice={setNotice} />}
              {name === 'dashboard' && <Dashboard key={q.get('event') ?? ''} t={t} q={q} />}
              {name === 'events' && !id && <Events t={t} tn={tn} q={q} onNotice={setNotice} />}
              {name === 'events' && id && <EventEditor key={id} t={t} id={Number(id) || 0} onNotice={setNotice} />}
              {name === 'queue' && <Queue t={t} tn={tn} q={q} onNotice={setNotice} />}
              {name === 'templates' && !id && <Templates t={t} tn={tn} onNotice={setNotice} />}
              {name === 'templates' && id && <TemplateEditor key={id} t={t} id={Number(id) || 0} />}
              {name === 'bulk' && <Bulk key={route.key} t={t} tn={tn} q={q} />}
              {name === 'logs' && <Logs t={t} q={q} />}
              {name === 'settings' && <Settings t={t} onNotice={setNotice} />}
              {name === 'system' && <System t={t} onNotice={setNotice} />}
            </Screen>
          </SlotCtx.Provider>
        </HeadCtx.Provider>
      </GoCtx.Provider>
    </ShellCtx.Provider>
  );
}

function Records({ t, tn, start, onNotice }: { t: Translate; tn: (a: string, b: string, n: number) => string; start: ListFilter; onNotice: (n: Notice) => void }) {
  const go = useGo();
  const host = useHost();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const canManageCap = useFlxCan('flxs_manage');
  const [draft, setDraft] = useState<ListFilter>(start);
  const [applied, setApplied] = useState<ListFilter>(start);
  const [per, setPer] = useState(() => listPerPage('flxs-certs', 20));
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<number[]>([]);
  const [action, setAction] = useState<FlxCertificateBulkAction | ''>('');
  const [eventId, setEventId] = useState(0);
  const [referrerId, setReferrerId] = useState(0);
  const [forward, setForward] = useState<Row | null>(null);
  const [refRow, setRefRow] = useState<Row | null>(null);
  const [rowReferrer, setRowReferrer] = useState(0);
  const [refError, setRefError] = useState('');
  const editReferrer = (row: Row) => {
    setRefError('');
    setRowReferrer(row.referrerId ?? 0);
    setRefRow(row);
  };
  const filter = useMemo(() => toFilter(applied), [applied]);
  const q = useFlxQuery(FlxCertificateRecords, { first: per, after: afterOf((page - 1) * per), filter }, { placeholderData: (old) => old });
  const bulk = useFlxMutation(FlxCertificateBulk);
  const status = useFlxMutation(FlxCertificateSetStatus);
  const referrer = useFlxMutation(FlxCertificateSetReferrer);
  const send = useFlxMutation(FlxCertificateSend);
  const data = q.data;
  const meta = data?.flxCertificateRecordsMeta;
  const rows = data?.flxCertificates.nodes ?? [];
  const total = data?.flxCertificates.totalCount ?? 0;
  const refresh = () => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCertificateRecords) });
  useHead(t('Certificates'));
  const apply = (next: ListFilter) => {
    setDraft(next);
    setApplied(next);
    setPage(1);
    setPicked([]);
  };
  const more = (applied.status ? 1 : 0) + (applied.event !== '' ? 1 : 0) + (applied.template ? 1 : 0) + (applied.ref !== '' ? 1 : 0) + (applied.by ? 1 : 0);

  const applyBulk = async () => {
    if (!picked.length || !action) {
      onNotice({ kind: 'bad', text: t('Nothing selected.') });
      return;
    }
    if (!(await ask(t('Apply to the selected items?')))) return;
    const res = await bulk.mutateAsync({ input: { ids: picked, action, eventId, referrerId } });
    const payload = res.flxCertificateBulk;
    if (payload?.errors.length) {
      onNotice({ kind: 'bad', text: payload.errors.map((e) => e.message).join(' ') });
      return;
    }
    if (payload?.redirect) {
      // Bulk messages go on in the bulk page (or the queue), both on this screen.
      const path = pathOf(payload.redirect);
      if (path) go(path);
      else host.openUrl(payload.redirect);
      return;
    }
    onNotice({ kind: 'ok', text: payload?.queued ? t('Queued.') : t('Updated.') });
    setPicked([]);
    void refresh();
  };

  const setStat = async (row: Row, next: FlxCertificateStatus) => {
    const msg = t('Revoke this certificate? The link will show "revoked".');
    if (next === 'REVOKED' && !(await ask(msg, true))) return;
    const res = await status.mutateAsync({ input: { id: row.databaseId, status: next } });
    if (res.flxCertificateSetStatus?.errors.length) onNotice({ kind: 'bad', text: res.flxCertificateSetStatus.errors.map((e) => e.message).join(' ') });
    else void refresh();
  };
  const saveReferrer = async (row: Row) => {
    const res = await referrer.mutateAsync({ input: { id: row.databaseId, referrerId: rowReferrer } });
    const errors = errText(res.flxCertificateSetReferrer?.errors);
    if (errors) return setRefError(errors);
    setRefRow(null);
    void refresh();
  };
  const quick = (row: Row, ch: 'WHATSAPP' | 'SMS' | 'EMAIL') =>
    void send.mutateAsync({ input: { id: row.databaseId, channels: [ch] } }).then((res) => {
      const p = res.flxCertificateSend;
      const bad = p?.results?.find((r) => !r.ok);
      if (p?.errors.length || bad) onNotice({ kind: 'bad', text: p?.errors.map((e) => e.message).join(' ') || bad?.message || '' });
      else onNotice({ kind: 'ok', text: t('Queued.') });
      void refresh();
    });

  const set = (change: Partial<ListFilter>) => apply({ ...draft, ...change });
  const options = (list: readonly { id: number; name: string; count?: number | null }[] | undefined, counted = false) =>
    list?.map((x) => (
      <SelectOption key={x.id} value={x.id}>
        {x.name}
        {counted ? ` (${x.count ?? 0})` : ''}
      </SelectOption>
    ));
  const columns: DataTableColumn<Row>[] = [
    {
      id: 'certificate',
      label: t('Certificate'),
      className: 'flxs-c-cert',
      render: (row) => (
        <div className="flxs-cert">
          {row.imageUrl ? (
            <a href={row.pageUrl} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true">
              <img src={row.imageUrl} alt="" loading="lazy" />
            </a>
          ) : null}
          <div className="flxpt-cell">
            <span className="flxpt-row is-tight">
              <a href={row.pageUrl} target="_blank" rel="noreferrer">
                <strong>{row.number}</strong>
              </a>
              {row.backdated ? <State of="muted">{t('backdated')}</State> : null}
            </span>
            <small>
              {row.createdAt?.short || '–'} · {tn('%d view', '%d views', row.views)}
            </small>
          </div>
        </div>
      ),
    },
    {
      id: 'person',
      label: t('Person'),
      className: 'flxpt-block',
      render: (row) => {
        const who = personBits(row);
        const shown = row.holderName || who.name;
        const contact = [who.phone, who.email].filter(Boolean).join(' · ');
        return (
          <div className="flxpt-cell">
            {row.person?.databaseId ? <Link to={'person/' + row.person.databaseId}>{shown}</Link> : shown}
            {who.name && shown !== who.name ? <small>{t('Registered person: %s', who.name)}</small> : null}
            {contact ? <small>{contact}</small> : null}
          </div>
        );
      },
    },
    {
      id: 'event',
      label: t('Event / Template'),
      className: 'flxpt-block',
      render: (row) => (
        <div className="flxpt-cell">
          {row.eventName ? <strong>{row.eventName}</strong> : null}
          <small>{row.templateName}</small>
        </div>
      ),
    },
    {
      id: 'deliveries',
      label: t('Deliveries'),
      render: (row) =>
        row.deliveries.length ? (
          <div className="flxpt-row is-tight">
            {row.deliveries.map((d) => (
              <State key={d.channel} of={d.failed && !d.sent ? 'failed' : d.waiting ? 'queued' : 'sent'} asChild>
                <Link to={to('queue', { cert: row.databaseId })}>
                  <ChannelIcon of={d.channel} label={t(CHANNEL_NAME[d.channel])} />
                  {[d.sent ? d.sent + '✓' : '', d.waiting ? d.waiting + '…' : '', d.failed ? d.failed + '✕' : ''].filter(Boolean).join(' ')}
                </Link>
              </State>
            ))}
          </div>
        ) : (
          '–'
        ),
    },
    {
      id: 'referrer',
      label: t('Referrer / Created by'),
      className: 'flxpt-block',
      render: (row) => (
        <div className="flxpt-cell">
          {row.referrerName ? <strong>{row.referrerName}</strong> : null}
          <small>{t('created by: %s', row.createdByName)}</small>
        </div>
      ),
    },
    { id: 'status', label: t('Status'), render: (row) => <State of={row.status === 'REVOKED' ? 'revoked' : 'active'}>{row.status === 'REVOKED' ? t('Cancelled') : t('Valid')}</State> },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      render: (row) => (
        <RowMenu label={t('Actions')} name={row.number}>
          <MenuLink href={row.pageUrl}>{t('Open page')}</MenuLink>
          <MenuAction onClick={() => void navigator.clipboard.writeText(row.pageUrl).then(() => onNotice({ kind: 'ok', text: t('Copied.') }))}>{t('Copy link')}</MenuAction>
          {row.pdfUrl ? <MenuLink href={row.pdfUrl}>{t('PDF')}</MenuLink> : null}
          {row.status === 'ACTIVE' && (
            <>
              <MenuAction onClick={() => quick(row, 'WHATSAPP')}>{t('Send via WhatsApp')}</MenuAction>
              <MenuAction onClick={() => quick(row, 'SMS')}>{t('Send via SMS')}</MenuAction>
              <MenuAction onClick={() => quick(row, 'EMAIL')}>{t('Send via email')}</MenuAction>
              <MenuAction onClick={() => setForward(row)}>{t('Send to someone else…')}</MenuAction>
              {row.canEdit && <MenuAction onClick={() => editReferrer(row)}>{t('Update referrer…')}</MenuAction>}
            </>
          )}
          {row.canEdit && <MenuAction onClick={() => go('new/' + row.databaseId)}>{t('Edit')}</MenuAction>}
          {row.canEdit && row.status === 'ACTIVE' && (
            <MenuAction danger onClick={() => void setStat(row, 'REVOKED')}>
              {t('Revoke')}
            </MenuAction>
          )}
          {row.canEdit && row.status === 'REVOKED' && <MenuAction onClick={() => void setStat(row, 'ACTIVE')}>{t('Make valid')}</MenuAction>}
          <MenuLink to={to('queue', { cert: row.databaseId })}>{t('Delivery history')}</MenuLink>
        </RowMenu>
      ),
    },
  ];
  const bulkBar = (
    <div className="flxpt-row" role="group" aria-label={t('Bulk actions…')}>
      <SelectField aria-label={t('Bulk actions…')} value={action} onValueChange={(value) => setAction(value as FlxCertificateBulkAction | '')}>
        <SelectOption value="">{t('Bulk actions…')}</SelectOption>
        <SelectOption value="SEND_WHATSAPP">{t('Send via WhatsApp')}</SelectOption>
        <SelectOption value="SEND_SMS">{t('Send via SMS')}</SelectOption>
        <SelectOption value="SEND_EMAIL">{t('Send via email')}</SelectOption>
        <SelectOption value="REVOKE">{t('Revoke')}</SelectOption>
        <SelectOption value="RESTORE">{t('Make valid')}</SelectOption>
        <SelectOption value="EVENT">{t('Assign to event…')}</SelectOption>
        <SelectOption value="REFERRER">{t('Assign referrer…')}</SelectOption>
        {(meta?.canManage || canManageCap) && <SelectOption value="DELETE">{t('Delete permanently')}</SelectOption>}
      </SelectField>
      {action === 'EVENT' && (
        <SelectField aria-label={t('Event')} value={eventId} onValueChange={(value) => setEventId(Number(value))}>
          <SelectOption value={0}>{t('— No event —')}</SelectOption>
          {options(meta?.events.filter((ev) => ev.status === 'OPEN'))}
        </SelectField>
      )}
      {action === 'REFERRER' && (
        <SelectField aria-label={t('Referrer')} value={referrerId} onValueChange={(value) => setReferrerId(Number(value))}>
          <SelectOption value={0}>{t('— No referrer —')}</SelectOption>
          {options(meta?.referrers)}
        </SelectField>
      )}
      <Button variant="outline" type="button" disabled={bulk.isPending} onClick={() => void applyBulk()}>
        {t('Apply')}
      </Button>
    </div>
  );

  return (
    <>
      <HeadActions>
        {meta?.exportUrl ? (
          <Button asChild variant="outline">
            <a href={meta.exportUrl}>
              {t('Download Excel')}
              {total ? ` (${new Intl.NumberFormat(document.documentElement.lang || undefined).format(total)})` : ''}
            </a>
          </Button>
        ) : null}
        <Link variant="default" to="new">
          <Plus aria-hidden="true" />
          {t('New certificate')}
        </Link>
      </HeadActions>
      {q.isError && data ? <LoadError t={t} error={q.error} onRetry={() => void q.refetch()} /> : null}
      <DataTable
        id="flxs-certs"
        label={t('Certificates')}
        rows={rows}
        rowId={(row) => String(row.databaseId)}
        columns={columns}
        busy={q.isFetching}
        status={
          !data ? (
            q.isError ? (
              <LoadError t={t} error={q.error} onRetry={() => void q.refetch()} />
            ) : (
              <Loading />
            )
          ) : !rows.length ? (
            <div className="flxs-none">
              <EmptyBox icon={Award} title={t('No certificates yet.')} />
              <Link to="new">{t('Create the first certificate')}</Link>
            </div>
          ) : undefined
        }
        searchActive={applied.search !== ''}
        filtersActive={more > 0}
        selection={{
          selected: new Set(picked.map(String)),
          onChange: (next) => setPicked([...next].map(Number)),
          label: (row) => row.number,
          actions: bulkBar,
        }}
        toolbar={({ search, filters }) => (
          <ListFilters
            id="flxs-certs"
            active={more}
            onClear={more ? () => apply({ ...emptyFilter(start.person), search: draft.search }) : undefined}
            search={
              search && {
                label: t('Search'),
                placeholder: t('Name, phone, email, certificate no…'),
                value: draft.search,
                onChange: (value) => setDraft({ ...draft, search: value }),
                onSubmit: () => apply(draft),
                onClear: applied.search ? () => set({ search: '' }) : undefined,
              }
            }
          >
            {filters && (
              <>
                <Label>
                  {t('Status')}
                  <SelectField aria-label={t('Status')} value={draft.status} onValueChange={(value) => set({ status: value as ListFilter['status'] })}>
                    <SelectOption value="">{t('All statuses')}</SelectOption>
                    <SelectOption value="ACTIVE">{t('Valid')}</SelectOption>
                    <SelectOption value="REVOKED">{t('Cancelled')}</SelectOption>
                  </SelectField>
                </Label>
                <Label>
                  {t('Event')}
                  <SelectField aria-label={t('Event')} value={draft.event} onValueChange={(value) => set({ event: value })}>
                    <SelectOption value="">{t('All events')}</SelectOption>
                    <SelectOption value="0">{t('No event (%d)', meta?.noEventCount ?? 0)}</SelectOption>
                    {meta?.events.map((ev) => (
                      <SelectOption key={ev.id} value={ev.id}>
                        {ev.name}
                        {ev.status === 'CLOSED' ? ' · ' + t('archived') : ''} ({ev.count ?? 0})
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
                <Label>
                  {t('Template')}
                  <SelectField aria-label={t('Template')} value={draft.template} onValueChange={(value) => set({ template: value })}>
                    <SelectOption value="">{t('All templates')}</SelectOption>
                    {options(meta?.templates)}
                  </SelectField>
                </Label>
                <Label>
                  {t('Referrer')}
                  <SelectField aria-label={t('Referrer')} value={draft.ref} onValueChange={(value) => set({ ref: value })}>
                    <SelectOption value="">{t('All referrers')}</SelectOption>
                    <SelectOption value="0">{t('No referrer (%d)', meta?.noReferrerCount ?? 0)}</SelectOption>
                    {options(meta?.referrers, true)}
                  </SelectField>
                </Label>
                {!meta?.scoped && (
                  <Label>
                    {t('Created by')}
                    <SelectField aria-label={t('Created by')} value={draft.by} onValueChange={(value) => set({ by: value })}>
                      <SelectOption value="">{t('Created by: anyone')}</SelectOption>
                      {options(meta?.referrers)}
                    </SelectField>
                  </Label>
                )}
              </>
            )}
          </ListFilters>
        )}
        pagination={{
          total,
          per,
          page,
          onPage: setPage,
          onPer: (n) => {
            setPer(n);
            setPage(1);
          },
        }}
      />
      {forward && meta && <Forward t={t} id={forward.databaseId} providers={meta.providers} onClose={() => setForward(null)} onNotice={onNotice} />}
      {refRow && meta && (
        <FormDialog
          title={t('Update referrer…')}
          onClose={() => setRefRow(null)}
          footer={
            <Button type="button" disabled={referrer.isPending} onClick={() => void saveReferrer(refRow)}>
              {t('Save')}
            </Button>
          }
        >
          <Field label={t('Referrer')} error={refError || undefined}>
            <SelectField value={rowReferrer} onValueChange={(value) => setRowReferrer(Number(value))}>
              <SelectOption value={0}>{t('— No referrer —')}</SelectOption>
              {options(meta.referrers)}
            </SelectField>
          </Field>
        </FormDialog>
      )}
    </>
  );
}

function People({ t }: { t: Translate }) {
  const go = useGo();
  const canBulk = useFlxCan('flxs_bulk');
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [per, setPer] = useState(() => listPerPage('flxs-people', 30));
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<number[]>([]);
  const [channel, setChannel] = useState('whatsapp');
  const q = useFlxQuery(FlxCertificateDirectory, { search: applied, first: per, after: afterOf((page - 1) * per) }, { placeholderData: (old) => old });
  const find = (value: string) => {
    setSearch(value);
    setApplied(value);
    setPage(1);
  };
  const rows: PersonRow[] = q.data?.flxCertificateDirectory.nodes ?? [];
  useHead(t('People'), t('Everyone who received a certificate is listed here. A new certificate with the same phone or e-mail is linked to that person; people entered without contact details get a record of their own.'));
  const columns: DataTableColumn<PersonRow>[] = [
    {
      id: 'name',
      label: t('Full name'),
      render: (p) => (
        <Link to={'person/' + p.databaseId}>
          <strong>{p.name}</strong>
        </Link>
      ),
    },
    { id: 'phone', label: t('Phone'), className: 'flxpt-nowrap', render: (p) => <bdi dir="ltr">{p.phone?.display || '–'}</bdi> },
    { id: 'email', label: t('E-mail'), render: (p) => p.email || '–' },
    { id: 'certificates', label: t('Certificates count'), className: 'flxpt-num', render: (p) => <Link to={to('records', { person: p.databaseId })}>{p.certificateCount}</Link> },
    {
      id: 'added',
      label: t('Added'),
      render: (p) => (
        <div className="flxpt-cell">
          {dayOf(p.createdAt?.short)}
          <small>{p.createdByName}</small>
        </div>
      ),
    },
  ];
  const message = () => go(to('bulk', { people: picked.filter((id) => Number.isInteger(id) && id > 0).join(','), channel: bulkChannel(channel) }));
  return (
    <>
      <HeadActions>
        <Link variant="default" to="people/add">
          <Plus aria-hidden="true" />
          {t('Add person')}
        </Link>
      </HeadActions>
      <DataTable
        id="flxs-people"
        label={t('People')}
        rows={rows}
        rowId={(p) => String(p.databaseId)}
        columns={columns}
        busy={q.isFetching}
        onRowClick={(p) => go('person/' + p.databaseId)}
        status={
          !q.data ? (
            q.isError ? (
              <LoadError t={t} error={q.error} onRetry={() => void q.refetch()} />
            ) : (
              <Loading />
            )
          ) : !rows.length ? (
            <EmptyBox icon={Users} title={t('No records.')} />
          ) : undefined
        }
        searchActive={applied !== ''}
        selection={
          canBulk
            ? {
                selected: new Set(picked.map(String)),
                onChange: (next) => setPicked([...next].map(Number)),
                label: (p) => p.name,
                actions: (
                  <div className="flxpt-row" role="group" aria-label={t('Message selected')}>
                    <SelectField aria-label={t('Channel')} value={channel} onValueChange={(value) => setChannel(bulkChannel(value))}>
                      <SelectOption value="whatsapp">WhatsApp</SelectOption>
                      <SelectOption value="sms">SMS</SelectOption>
                      <SelectOption value="email">{t('E-mail')}</SelectOption>
                    </SelectField>
                    <Button variant="outline" type="button" onClick={message}>
                      {t('Message selected')}
                    </Button>
                  </div>
                ),
              }
            : undefined
        }
        toolbar={({ search: shown }) => (
          <ListFilters
            id="flxs-people"
            search={
              shown && {
                label: t('Search'),
                placeholder: t('Name, phone or e-mail…'),
                value: search,
                onChange: setSearch,
                onSubmit: () => find(search),
                onClear: applied ? () => find('') : undefined,
              }
            }
          />
        )}
        pagination={{
          total: q.data?.flxCertificateDirectory.totalCount ?? 0,
          per,
          page,
          onPage: setPage,
          onPer: (n) => {
            setPer(n);
            setPage(1);
          },
        }}
      />
    </>
  );
}

/** Name, phone and e-mail on one row, the note below. */
function PersonForm({ t, id, initial, actions, onNotice, onSaved }: { t: Translate; id?: number; actions?: ReactNode; initial?: { name: string; phone: string; email: string; note: string }; onNotice: (n: Notice) => void; onSaved: (id: number) => void }) {
  const save = useFlxMutation(FlxCertificatePersonSave);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        void save.mutateAsync({ input: { id, name: String(fd.get('name') || ''), phone: String(fd.get('phone') || ''), email: String(fd.get('email') || ''), note: String(fd.get('note') || '') } }).then((res) => {
          const payload = res.flxCertificatePersonSave;
          if (payload?.errors.length || !payload?.person) onNotice({ kind: 'bad', text: payload?.errors.map((er) => er.message).join(' ') || t('Required.') });
          else onSaved(payload.person.databaseId);
        });
      }}
    >
      <Section>
        <div className="flxpt-fields">
          <Field label={t('Full name')} required>
            <Input type="text" name="name" required defaultValue={initial?.name} />
          </Field>
          <Field label={t('Phone')}>
            <Input type="tel" name="phone" defaultValue={initial?.phone} placeholder="0532 123 45 67" />
          </Field>
          <Field label={t('E-mail')}>
            <Input type="email" name="email" defaultValue={initial?.email} />
          </Field>
        </div>
        <Field label={t('Note')}>
          <Textarea name="note" rows={2} defaultValue={initial?.note} />
        </Field>
        <div className="flxpt-row">
          <Button type="submit" disabled={save.isPending}>
            {t('Save')}
          </Button>
          {actions}
        </div>
      </Section>
    </form>
  );
}

function AddPerson({ t, onNotice, onSaved }: { t: Translate; onNotice: (n: Notice) => void; onSaved: (id: number) => void }) {
  useHead(t('Add person'));
  return <PersonForm t={t} onNotice={onNotice} onSaved={onSaved} />;
}

const STATUS_PILL: Record<string, string> = { ACTIVE: 'active', REVOKED: 'revoked' };
const MSG_STATUS: Record<string, string> = { queued: msg('Queued'), processing: msg('Sending now'), sent: msg('Sent'), failed: msg('Failed'), cancelled: msg('Cancelled') };

function PersonDetail({ t, id, onNotice }: { t: Translate; id: number; onNotice: (n: Notice) => void }) {
  const go = useGo();
  const q = useFlxQuery(FlxCertificatePerson, { id });
  const msgs = useFlxQuery(FlxCertificatePersonMessages, { personId: id });
  const del = useFlxMutation(FlxCertificatePersonDelete);
  const canManage = useFlxCan('flxs_manage');
  const person = q.data?.flxCertificatePerson;
  const certs = q.data?.flxCertificates;
  useHead(person?.name, person ? t('Registered: %s', [person.createdAt?.short, person.createdByName].filter(Boolean).join(' · ')) : undefined);
  if (q.isLoading) return <Loading />;
  if (!person) return <Note kind="bad">{t('Person not found.')}</Note>;
  const list = msgs.data?.flxCertificatePersonMessages ?? [];
  const remove = async () => {
    if (!(await ask(t('Delete this person? A person with certificates cannot be deleted.'), true))) return;
    const res = await del.mutateAsync({ input: { id: person.databaseId } });
    if (res.flxCertificatePersonDelete?.errors.length) onNotice({ kind: 'bad', text: errText(res.flxCertificatePersonDelete.errors) });
    else go('people');
  };
  return (
    <>
      <HeadActions>
        <Link variant="outline" to="people">
          <ArrowLeft aria-hidden="true" className="flxpt-flip" />
          {t('People')}
        </Link>
        <Link variant="default" to="new">
          <Plus aria-hidden="true" />
          {t('Certificate for this person')}
        </Link>
      </HeadActions>
      <div className="flxs-two">
        <PersonForm
          t={t}
          id={person.databaseId}
          initial={{ name: person.name, phone: person.phone?.display ?? '', email: person.email ?? '', note: person.note ?? '' }}
          onNotice={onNotice}
          onSaved={() => onNotice({ kind: 'ok', text: t('Updated.') })}
          actions={
            canManage && (
              <Button variant="destructive" type="button" className="is-last" onClick={() => void remove()}>
                {t('Delete person')}
              </Button>
            )
          }
        />
        <div className="flxpt-stack">
          <Section title={`${t('Certificates')} (${certs?.totalCount ?? 0})`}>
            {!certs?.nodes.length && <p className="flxpt-muted">{t('No certificates.')}</p>}
            <ul className="flxs-list">
              {certs?.nodes.map((c) => (
                <li key={c.id}>
                  <a href={c.pageUrl} target="_blank" rel="noreferrer">
                    <strong>{c.number}</strong>
                  </a>
                  <span>
                    {c.templateName} · {dayOf(c.createdAt?.short)}
                  </span>
                  <State of={STATUS_PILL[c.status] ?? 'active'}>{c.status === 'REVOKED' ? t('Cancelled') : t('Valid')}</State>
                </li>
              ))}
            </ul>
          </Section>
          <Section title={`${t('Messages sent')} (${list.length})`}>
            {!list.length && <p className="flxpt-muted">{t('No messages.')}</p>}
            <ul className="flxs-list">
              {list.map((m, i) => (
                <li key={i}>
                  <ChannelIcon of={m.channel} label={t(CHANNEL_NAME[m.channel.toUpperCase() as FlxCertificateChannel] ?? m.channel)} />
                  <span>{m.recipient}</span>
                  <State of={m.status}>{t(MSG_STATUS[m.status] ?? m.status)}</State>
                  <small>{[m.at?.short, m.createdByName].filter(Boolean).join(' · ')}</small>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </>
  );
}
