// CRM › Contacts: role chips, filters, sorting, bulk actions, CSV, pages.
import { Alert, Badge, Button, Input, Label, NativeSelect, NativeSelectOption } from '@fluxwp/ui/reui';
import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmContactBulk, FlxCrmContacts, FlxCrmOverview } from '@fluxwp/graphql/operations';
import type { FlxConsentChannel, FlxContactBulkAction, FlxContactFilterInput, FlxContactOrder, FlxContactOrderBy, FlxCrmContactsQuery } from '@fluxwp/graphql/types';
import { DataTable, ListBar, Loading, listPerPage, type DataTableColumn } from '@fluxwp/ui';
import { Modal, Avatar, ChurnMeter, Empty, Head, Ic, RolePills, SegmentBadge, countsLabel, errText, href, useCrm, type Crm, type Route } from './ui';
import { csvDownload } from './csv';

type Row = FlxCrmContactsQuery['flxContacts']['nodes'][number];
const TABLE_ID = 'flxcrm-contacts';
const PER = 25;
const ORDERS: ReadonlyArray<FlxContactOrderBy> = ['NAME', 'LTV', 'CHURN', 'LAST_ACTIVITY', 'LAST_PAID', 'CREATED'];
const CONSENTS: ReadonlyArray<FlxConsentChannel> = ['EMAIL', 'SMS', 'WHATSAPP', 'ADS'];

function contactColumns(crm: Crm): DataTableColumn<Row, FlxContactOrderBy>[] {
  const { t, num } = crm;
  return [
    {
      id: 'contact', label: t('Contact'), locked: true, minPreset: 'simple', sortKey: 'NAME', className: 'flxcrm-col-contact',
      render: (c, visible) => {
        // Keep the compact contact card without repeating fields shown in dedicated columns.
        const details = [
          !visible.has('email') && c.email,
          !visible.has('phone') && c.phone?.display,
          !visible.has('city') && c.city,
        ].filter(Boolean).join(' · ');
        return (
          <a className="flxcrm-who" href={href('contact/' + c.databaseId)}>
            <Avatar name={c.name} />
            <span>
              <strong>{c.name}</strong>
              {details && <small>{details}</small>}
              {!!c.tags?.length && (
                <span className="flxcrm-tags">
                  {c.tags.slice(0, 3).map((x) => (
                    <Badge variant="outline" radius="full" key={x.databaseId} className="flxcrm-tag" style={{ ['--tc' as string]: x.color ?? '#64748b' }}>
                      {x.name}
                    </Badge>
                  ))}
                </span>
              )}
            </span>
          </a>
        );
      },
    },
    { id: 'email', label: t('E-mail'), minPreset: 'detailed', className: 'flxcrm-col-email', render: (c) => c.email || '—' },
    { id: 'phone', label: t('Phone'), minPreset: 'detailed', className: 'flxcrm-col-phone', render: (c) => c.phone?.display || '—' },
    { id: 'company', label: t('Organisation'), minPreset: 'detailed', className: 'flxcrm-col-company', render: (c) => c.company || '—' },
    { id: 'city', label: t('City'), minPreset: 'detailed', render: (c) => c.city || '—' },
    {
      id: 'roles', label: t('Roles'),
      render: (c) => c.roles?.length ? <span className="flxcrm-pills"><RolePills keys={c.roles} /></span> : '—',
    },
    {
      id: 'segment', label: t('Segment'),
      render: (c) => (c.ltv?.amount ?? 0) > 0 && c.segment && c.segmentLabel
        ? <SegmentBadge segment={c.segment} label={c.segmentLabel} />
        : '—',
    },
    {
      id: 'value', label: t('Value'), minPreset: 'simple', sortKey: 'LTV', className: 'num',
      render: (c, visible) => {
        if (!c.ltv || c.ltv.amount <= 0) return <span className="flxcrm-muted">—</span>;
        const counts = countsLabel(crm, visible.has('donations') ? 0 : c.donations ?? 0, visible.has('orders') ? 0 : c.orders ?? 0);
        return <span><strong>{c.ltv.formatted}</strong>{counts && <small>{counts}</small>}</span>;
      },
    },
    { id: 'donations', label: t('Donations'), minPreset: 'detailed', className: 'num', render: (c) => num(c.donations ?? 0) },
    { id: 'orders', label: t('Orders'), minPreset: 'detailed', className: 'num', render: (c) => num(c.orders ?? 0) },
    {
      id: 'churn', label: t('Churn risk'), sortKey: 'CHURN',
      render: (c) => <span className="flxcrm-contact-risk"><ChurnMeter churn={c.churn ?? 0} paid={(c.ltv?.amount ?? 0) > 0} risk={!!c.atRisk} /></span>,
    },
    {
      id: 'activity', label: t('Last activity'), minPreset: 'simple', sortKey: 'LAST_ACTIVITY',
      render: (c) => <span title={c.lastActivityAt?.label}>{c.lastActivityAt?.relative ?? '—'}</span>,
    },
    {
      id: 'paid', label: t('Last payment'), minPreset: 'detailed', sortKey: 'LAST_PAID',
      render: (c) => <span title={c.lastPaidAt?.label}>{c.lastPaidAt?.relative ?? '—'}</span>,
    },
    {
      id: 'created', label: t('Date added'), minPreset: 'detailed', sortKey: 'CREATED',
      render: (c) => <span title={c.createdAt?.label}>{c.createdAt?.relative ?? '—'}</span>,
    },
  ];
}

export function Contacts({ route, go }: { route: Route; go: (to: string) => void }) {
  const crm = useCrm();
  const { t, num, can, shell } = crm;
  const { client, scope } = useGraphQL();
  const qc = useQueryClient();
  const p = route.q;
  const get = (k: string) => p.get(k) ?? '';
  const archived = get('status') === 'archived';
  const orderBy = (ORDERS.includes(get('orderby') as FlxContactOrderBy) ? get('orderby') : 'LAST_ACTIVITY') as FlxContactOrderBy;
  const order: FlxContactOrder = get('order') === 'ASC' ? 'ASC' : 'DESC';
  const filter = useMemo<FlxContactFilterInput>(() => {
    const f: FlxContactFilterInput = { status: archived ? 'ARCHIVED' : 'ACTIVE' };
    if (get('q')) f.search = get('q');
    if (get('role')) f.role = get('role');
    if (get('segment')) f.segment = get('segment');
    if (get('sid')) f.segmentId = Number(get('sid'));
    if (get('tag')) f.tagId = Number(get('tag'));
    if (CONSENTS.includes(get('consent') as FlxConsentChannel)) f.consent = get('consent') as FlxConsentChannel;
    if (get('risk')) f.atRisk = true;
    return f;
  }, [p.toString()]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = p.toString();

  const columns = useMemo(() => contactColumns(crm), [crm]);
  const [per, setPer] = useState(() => listPerPage(TABLE_ID, PER));
  const page = Math.max(1, Number(get('paged')) || 1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState<{ action: FlxContactBulkAction; value: string }>({ action: 'TAG', value: '' });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    setSelected(new Set());
    setConfirmDelete(false);
    setBulk({ action: 'TAG', value: '' });
  }, [key, per, can]);
  const offset = (page - 1) * per;
  const after = offset > 0 ? btoa('flxo:' + (offset - 1)) : null;

  const q = useFlxQuery(FlxCrmContacts, { filter, orderBy, order, first: per, after }, { placeholderData: (old) => old });
  const ov = useFlxQuery(FlxCrmOverview, {}, { staleTime: 30_000 });
  const bulkMut = useFlxMutation(FlxCrmContactBulk);

  const setParam = (changes: Record<string, string>) => {
    const n = new URLSearchParams(p);
    if (!('paged' in changes)) n.delete('paged');
    for (const [k, v] of Object.entries(changes)) (v === '' ? n.delete(k) : n.set(k, v));
    go('contacts' + (n.toString() ? '?' + n.toString() : ''));
  };
  const sortBy = (col: FlxContactOrderBy) => setParam({ orderby: col, order: orderBy === col && order === 'DESC' ? 'ASC' : 'DESC' });
  const [search, setSearch] = useState(get('q'));
  useEffect(() => setSearch(get('q')), [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows: ReadonlyArray<Row> = q.data?.flxContacts.nodes ?? [];
  const total = q.data?.flxContacts.totalCount ?? 0;

  // Discard a pending bulk action if a background refresh removes any of its targets.
  useEffect(() => {
    if (selected.size && rows.filter((r) => selected.has(r.id)).length !== selected.size) {
      setSelected(new Set());
      setConfirmDelete(false);
    }
  }, [rows, selected]);

  const runBulk = async () => {
    if (!can || !selected.size || q.isPlaceholderData || bulkMut.isPending) return;
    try {
      const r = (await bulkMut.mutateAsync({ input: { action: bulk.action, ids: [...selected], value: bulk.value || null } })).flxContactBulk;
      if (!r || r.errors.length) throw new Error(errText(r?.errors));
      crm.tell('ok', t('Done: %s contacts changed.', num(r.changed ?? 0)));
      setSelected(new Set());
      setConfirmDelete(false);
      void qc.invalidateQueries({ queryKey: [scope, 'gql'] });
      crm.reloadShell();
    } catch (e) {
      setConfirmDelete(false);
      crm.fail(e);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: Row[] = [];
      let cur: string | null = null;
      for (let i = 0; i < 200; i++) {
        const r: FlxCrmContactsQuery = await client.request(FlxCrmContacts, { filter, orderBy, order, first: 50, after: cur });
        all.push(...r.flxContacts.nodes);
        if (!r.flxContacts.pageInfo.hasNextPage) break;
        cur = r.flxContacts.pageInfo.endCursor ?? null;
      }
      csvDownload(
        'contacts.csv',
        [t('Name'), t('E-mail'), t('Phone'), t('Organisation'), t('City'), t('Roles'), t('Segment'), t('Total value'), t('Donations'), t('Orders'), t('Churn risk'), t('Last activity')],
        all.map((c) => [
          c.name,
          c.email ?? '',
          c.phone?.e164 ?? '',
          c.company ?? '',
          c.city ?? '',
          (c.roles ?? []).join(', '),
          c.segmentLabel ?? '',
          String(c.ltv?.amount ?? 0),
          String(c.donations),
          String(c.orders),
          String(c.churn),
          c.lastActivityAt?.iso ?? '',
        ]),
      );
    } catch (e) {
      crm.fail(e);
    } finally {
      setExporting(false);
    }
  };

  const searchActive = !!get('q');
  const moreActive = [get('tag'), get('consent'), get('risk'), archived].filter(Boolean).length;
  const secondaryFilters = !!get('segment') || !!get('sid') || moreActive > 0;
  const filtersActive = !!get('role') || secondaryFilters;
  const filtered = searchActive || filtersActive;
  const sid = Number(get('sid'));
  const sg = sid ? shell.flxSegments.find((s) => s.databaseId === sid) : undefined;
  const roleCounts = new Map((ov.data?.flxCrmOverview.roles ?? []).map((r) => [r.key, r.count]));

  const toolbar = ({ search: showSearch, filters: showFilters }: { search: boolean; filters: boolean }) => (
    <>
      {showFilters && (
        <div className="flxcrm-chips" role="group" aria-label={t('Role')}>
          <Button variant="ghost" size="sm" aria-pressed={get('role') === ''} type="button" className={'flxcrm-chip' + (get('role') === '' ? ' is-on' : '')} onClick={() => setParam({ role: '' })}>
            {t('All')} <span>{ov.data ? num(ov.data.flxCrmOverview.total) : ''}</span>
          </Button>
          {shell.flxCrmMeta.roles
            .filter((r) => !r.hidden && ((roleCounts.get(r.key) ?? 0) > 0 || r.key === get('role')))
            .map((r) => (
              <Button variant="ghost" size="sm" aria-pressed={get('role') === r.key} key={r.key} type="button" className={'flxcrm-chip' + (get('role') === r.key ? ' is-on' : '')} style={{ ['--rc' as string]: r.color }} onClick={() => setParam({ role: r.key })}>
                <i />
                {r.label} <span>{num(roleCounts.get(r.key) ?? 0)}</span>
              </Button>
            ))}
        </div>
      )}
      {(showSearch || showFilters) && (
        <ListBar
          id={TABLE_ID}
          onSubmit={showSearch ? () => setParam({ q: search.trim() }) : undefined}
          onClear={searchActive || secondaryFilters ? () => go('contacts' + (get('role') ? '?role=' + encodeURIComponent(get('role')) : '')) : undefined}
          moreActive={moreActive}
          search={showSearch && <Input type="search" value={search} onChange={(e) => setSearch(e.currentTarget.value)} placeholder={t('Name, e-mail, phone, organisation, city')} aria-label={t('Search contacts')} />}
          primary={showFilters && (
            <>
              <NativeSelect value={get('segment')} onChange={(e) => setParam({ segment: e.currentTarget.value })} aria-label={t('RFM segment')}>
                <NativeSelectOption value="">{t('All RFM segments')}</NativeSelectOption>
                {shell.flxCrmMeta.rfm.map((s) => (
                  <NativeSelectOption key={s.key} value={s.key}>
                    {s.label}
                  </NativeSelectOption>
                ))}
                <NativeSelectOption value="none">{t('No payments')}</NativeSelectOption>
              </NativeSelect>
              <NativeSelect value={get('sid')} onChange={(e) => setParam({ sid: e.currentTarget.value })} aria-label={t('Saved segment')}>
                <NativeSelectOption value="">{t('Saved segment')}</NativeSelectOption>
                {shell.flxSegments.map((s) => (
                  <NativeSelectOption key={s.databaseId} value={s.databaseId}>
                    {s.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </>
          )}
          more={showFilters && (
            <>
              <NativeSelect value={get('tag')} onChange={(e) => setParam({ tag: e.currentTarget.value })} aria-label={t('Tag')}>
                <NativeSelectOption value="">{t('All tags')}</NativeSelectOption>
                {shell.flxTags.map((x) => (
                  <NativeSelectOption key={x.databaseId} value={x.databaseId}>
                    {x.name + ' (' + num(x.count) + ')'}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <NativeSelect value={get('consent')} onChange={(e) => setParam({ consent: e.currentTarget.value })} aria-label={t('Consent')}>
                <NativeSelectOption value="">{t('Any consent')}</NativeSelectOption>
                {shell.flxCrmMeta.consents.map((c) => (
                  <NativeSelectOption key={c.key} value={c.key.toUpperCase()}>
                    {t('has %s consent', c.label)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <Label className="flxcrm-check">
                <input type="checkbox" checked={get('risk') !== ''} onChange={(e) => setParam({ risk: e.currentTarget.checked ? '1' : '' })} /> {t('Only high churn risk')}
              </Label>
              <Label className="flxcrm-check">
                <input type="checkbox" checked={archived} onChange={(e) => setParam({ status: e.currentTarget.checked ? 'archived' : '' })} /> {t('Archive')}
              </Label>
            </>
          )}
        />
      )}
    </>
  );

  const bulkActions = (
    <div className="flxcrm-bulk">
      <span className="flxcrm-bulk__count" style={{ fontWeight: 600, color: 'var(--c-ac)' }}>
        {t('%s selected', num(selected.size))}
      </span>
      <NativeSelect value={bulk.action} onChange={(e) => setBulk({ action: e.currentTarget.value as FlxContactBulkAction, value: '' })} aria-label={t('Bulk action')}>
        <NativeSelectOption value="TAG">{t('Add tag')}</NativeSelectOption>
        <NativeSelectOption value="ROLE">{t('Add role')}</NativeSelectOption>
        {archived ? <NativeSelectOption value="RESTORE">{t('Unarchive')}</NativeSelectOption> : <NativeSelectOption value="ARCHIVE">{t('Archive')}</NativeSelectOption>}
        <NativeSelectOption value="DELETE">{t('Delete')}</NativeSelectOption>
      </NativeSelect>
      {bulk.action === 'TAG' && (
        <>
          <Input type="text" list="flxcrm-tags" value={bulk.value} onChange={(e) => setBulk({ ...bulk, value: e.currentTarget.value })} placeholder={t('Tag name')} aria-label={t('Tag name')} />
          <datalist id="flxcrm-tags">
            {shell.flxTags.map((x) => (
              <option key={x.databaseId} value={x.name} />
            ))}
          </datalist>
        </>
      )}
      {bulk.action === 'ROLE' && (
        <NativeSelect value={bulk.value} onChange={(e) => setBulk({ ...bulk, value: e.currentTarget.value })} aria-label={t('Role')}>
          <NativeSelectOption value="">{t('— none —')}</NativeSelectOption>
          {shell.flxCrmMeta.roles.map((r) => (
            <NativeSelectOption key={r.key} value={r.key}>
              {r.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
      <Button
        variant="outline"
        type="button"
        disabled={bulkMut.isPending || ((bulk.action === 'TAG' || bulk.action === 'ROLE') && !bulk.value.trim())}
        onClick={() => (bulk.action === 'DELETE' ? setConfirmDelete(true) : void runBulk())}
      >
        {t('Apply')}
      </Button>
    </div>
  );

  const status = q.isLoading ? (
    <Loading />
  ) : q.isError ? (
    <Alert variant="destructive" className="flxcrm-notice is-bad">{q.error.message}</Alert>
  ) : rows.length === 0 ? (
    <Empty title={filtered ? t('No contacts match the filter.') : t('No contacts yet.')} hint={!filtered && can ? t('Contacts appear on their own as donations, orders, forms and WhatsApp chats come in. For older records: Settings › Sync everything.') : undefined}>
      {!filtered && can && (
        <p>
          <Button asChild variant="outline"><a href={href('settings')}>
            {t('Settings')}
          </a></Button>
        </p>
      )}
    </Empty>
  ) : null;

  return (
    <>
      <Head
        title={sg ? sg.name : t('Contacts')}
        lead={sg ? sg.summary : t('Donors, customers, leads: one card per person. They arrive from your sources on their own, or you add them by hand.')}
        back={sg ? { to: 'segments', label: t('Segments') } : undefined}
        actions={
          can && (
            <>
              <Button variant="outline" type="button" disabled={exporting} onClick={() => void exportCsv()}>
                <Ic n="download" /> {t('CSV')}
              </Button>
              <Button asChild variant="outline"><a href={href('duplicates')}>
                <Ic n="users" /> {t('Possible duplicates')}
              </a></Button>
              <Button asChild><a href={href('contacts/new')}>
                <Ic n="plus" /> {t('Add contact')}
              </a></Button>
            </>
          )
        }
      />

      <DataTable<Row, FlxContactOrderBy>
        id={TABLE_ID}
        label={t('Contacts')}
        locale={crm.lang}
        rows={rows}
        rowId={(c) => c.id}
        columns={columns}
        sort={{ key: orderBy, direction: order, onChange: sortBy }}
        selection={can ? {
          selected,
          onChange: setSelected,
          label: (c) => c.name,
          className: 'flxcrm-col-check',
          actions: bulkActions,
        } : undefined}
        pagination={{
          total, page, per,
          onPage: (n) => setParam({ paged: n > 1 ? String(n) : '' }),
          onPer: (v) => {
            setPer(v);
            setParam({ paged: '' });
          },
        }}
        toolbar={toolbar}
        searchActive={searchActive}
        filtersActive={filtersActive}
        status={status}
        busy={q.isFetching}
        cardClassName="flxcrm-card flxcrm-card--flush"
        tableClassName="flxcrm-table flxcrm-table--contacts"
      />
      {can && confirmDelete && selected.size > 0 && (
        <Modal title={t('Delete contact')} onClose={() => setConfirmDelete(false)}>
          <p>{t('%s contacts will be deleted. Donations and orders stay in their own plugins; only the CRM cards are deleted.', num(selected.size))}</p>
          <div className="flxcrm-modal-actions">
            <Button variant="outline" type="button" onClick={() => setConfirmDelete(false)}>
              {t('Cancel')}
            </Button>
            <Button variant="destructive" type="button" disabled={bulkMut.isPending} onClick={() => void runBulk()}>
              {t('Delete')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

