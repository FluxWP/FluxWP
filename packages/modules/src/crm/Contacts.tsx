// CRM › Contacts: role chips, filters, sorting, bulk actions, CSV, pages.
import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmContactBulk, FlxCrmContacts, FlxCrmOverview } from '@fluxwp/graphql/operations';
import type { FlxConsentChannel, FlxContactBulkAction, FlxContactFilterInput, FlxContactOrder, FlxContactOrderBy, FlxCrmContactsQuery } from '@fluxwp/graphql/types';
import { Avatar, Check, DataTable, ListFilters, Loading, listPerPage, tableText, type DataTableColumn } from '@fluxwp/ui';
import { Button, Input, Label, Segmented, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ConfirmDialog, EmptyBox } from '../parts';
import { ChurnMeter, ColorBadge, Failed, Head, RoleBadges, SegmentBadge, countsLabel, errText, href, useCrm, type Crm, type Route } from './ui';
import { csvDownload } from './csv';

type Row = FlxCrmContactsQuery['flxContacts']['nodes'][number];
const TABLE_ID = 'flxcrm-contacts';
const PER = 25;
const ORDERS: ReadonlyArray<FlxContactOrderBy> = ['NAME', 'LTV', 'CHURN', 'LAST_ACTIVITY', 'LAST_PAID', 'CREATED'];
const CONSENTS: ReadonlyArray<FlxConsentChannel> = ['EMAIL', 'SMS', 'WHATSAPP', 'ADS'];

function contactColumns(crm: Crm): DataTableColumn<Row, FlxContactOrderBy>[] {
  const { t, num } = crm;
  const labels = tableText(crm.lang);
  return [
    {
      id: 'contact', group: labels.details, label: t('Contact'), locked: true, minPreset: 'simple', sortKey: 'NAME', className: 'flxpt-block',
      render: (c, visible) => {
        // Keep the compact contact card without repeating fields shown in dedicated columns.
        const details = [
          !visible.has('email') && c.email,
          !visible.has('phone') && c.phone?.display,
          !visible.has('city') && c.city,
        ].filter(Boolean).join(' · ');
        return (
          <div className="flxpt-person">
            <Avatar name={c.name} size={34} />
            <div className="flxpt-cell">
              <a href={href('contact/' + c.databaseId)}>
                <strong>{c.name}</strong>
              </a>
              {details && <small>{details}</small>}
              {!!c.tags?.length && (
                <span className="flxcrm-badges">
                  {c.tags.slice(0, 3).map((x) => (
                    <ColorBadge tag key={x.databaseId} color={x.color}>
                      {x.name}
                    </ColorBadge>
                  ))}
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    { id: 'email', label: t('E-mail'), minPreset: 'detailed', render: (c) => c.email || '—' },
    { id: 'phone', label: t('Phone'), minPreset: 'detailed', className: 'flxpt-nowrap', render: (c) => (c.phone ? <span className="flxpt-amount">{c.phone.display}</span> : '—') },
    { id: 'company', label: t('Organisation'), minPreset: 'detailed', render: (c) => c.company || '—' },
    { id: 'city', label: t('City'), minPreset: 'detailed', render: (c) => c.city || '—' },
    {
      id: 'roles', label: t('Roles'),
      render: (c) => c.roles?.length ? <RoleBadges keys={c.roles} /> : '—',
    },
    {
      id: 'segment', label: t('Segment'),
      render: (c) => (c.ltv?.amount ?? 0) > 0 && c.segment && c.segmentLabel
        ? <SegmentBadge segment={c.segment} label={c.segmentLabel} />
        : '—',
    },
    {
      id: 'value', label: t('Value'), minPreset: 'simple', sortKey: 'LTV', className: 'flxpt-num',
      render: (c, visible) => {
        if (!c.ltv || c.ltv.amount <= 0) return <span className="flxpt-muted">—</span>;
        const counts = countsLabel(crm, visible.has('donations') ? 0 : c.donations ?? 0, visible.has('orders') ? 0 : c.orders ?? 0);
        return (
          <div className="flxpt-cell">
            <span className="flxpt-amount">{c.ltv.formatted}</span>
            {counts && <small>{counts}</small>}
          </div>
        );
      },
    },
    { id: 'donations', label: t('Donations'), minPreset: 'detailed', className: 'flxpt-num', render: (c) => num(c.donations ?? 0) },
    { id: 'orders', label: t('Orders'), minPreset: 'detailed', className: 'flxpt-num', render: (c) => num(c.orders ?? 0) },
    {
      id: 'churn', label: t('Churn risk'), sortKey: 'CHURN',
      render: (c) => <ChurnMeter churn={c.churn ?? 0} paid={(c.ltv?.amount ?? 0) > 0} risk={!!c.atRisk} />,
    },
    {
      id: 'activity', group: labels.extra, label: t('Last activity'), minPreset: 'simple', sortKey: 'LAST_ACTIVITY',
      render: (c) => <span title={c.lastActivityAt?.label}>{c.lastActivityAt?.relative ?? '—'}</span>,
    },
    {
      id: 'paid', group: labels.extra, label: t('Last payment'), minPreset: 'detailed', sortKey: 'LAST_PAID',
      render: (c) => <span title={c.lastPaidAt?.label}>{c.lastPaidAt?.relative ?? '—'}</span>,
    },
    {
      id: 'created', group: labels.extra, label: t('Date added'), minPreset: 'detailed', sortKey: 'CREATED',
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
  const query = get('q');
  const [search, setSearch] = useState(query);
  useEffect(() => setSearch(query), [query]);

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

  const searchActive = !!query;
  const panelActive = [get('segment'), get('sid'), get('tag'), get('consent'), get('risk'), archived].filter(Boolean).length;
  const filtersActive = !!get('role') || panelActive > 0;
  const filtered = searchActive || filtersActive;
  const sid = Number(get('sid'));
  const sg = sid ? shell.flxSegments.find((s) => s.databaseId === sid) : undefined;
  const roleCounts = new Map((ov.data?.flxCrmOverview.roles ?? []).map((r) => [r.key, r.count]));

  const toolbar = ({ search: showSearch, filters: showFilters }: { search: boolean; filters: boolean }) => (
    <ListFilters
      id={TABLE_ID}
      locale={crm.lang}
      active={panelActive}
      onClear={panelActive ? () => setParam({ segment: '', sid: '', tag: '', consent: '', risk: '', status: '' }) : undefined}
      chips={showFilters && (
        <Segmented
          size="sm"
          className="flxcrm-chips"
          aria-label={t('Role')}
          value={get('role')}
          onValueChange={(role) => setParam({ role })}
          options={[
            {
              value: '',
              label: (
                <>
                  {t('All')} {ov.data && <small>{num(ov.data.flxCrmOverview.total)}</small>}
                </>
              ),
            },
            ...shell.flxCrmMeta.roles
              .filter((r) => !r.hidden && ((roleCounts.get(r.key) ?? 0) > 0 || r.key === get('role')))
              .map((r) => ({
                value: r.key,
                icon: <i className="flxcrm-dot" style={{ background: r.color }} />,
                label: (
                  <>
                    {r.label} <small>{num(roleCounts.get(r.key) ?? 0)}</small>
                  </>
                ),
              })),
          ]}
        />
      )}
      search={showSearch && {
        label: t('Search contacts'),
        placeholder: t('Name, e-mail, phone, organisation, city'),
        value: search,
        onChange: setSearch,
        onSubmit: () => setParam({ q: search.trim() }),
        onClear: searchActive ? () => setParam({ q: '' }) : undefined,
      }}
      options={showFilters && (
        <>
          <Check checked={get('risk') !== ''} onChange={(on) => setParam({ risk: on ? '1' : '' })}>
            {t('Only high churn risk')}
          </Check>
          <Check checked={archived} onChange={(on) => setParam({ status: on ? 'archived' : '' })}>
            {t('Archive')}
          </Check>
        </>
      )}
    >
      {showFilters && (
        <>
          <Label>
            {t('RFM segment')}
            <SelectField value={get('segment')} onValueChange={(segment) => setParam({ segment })} aria-label={t('RFM segment')}>
              <SelectOption value="">{t('All RFM segments')}</SelectOption>
              {shell.flxCrmMeta.rfm.map((s) => (
                <SelectOption key={s.key} value={s.key}>{s.label}</SelectOption>
              ))}
              <SelectOption value="none">{t('No payments')}</SelectOption>
            </SelectField>
          </Label>
          <Label>
            {t('Saved segment')}
            <SelectField value={get('sid')} onValueChange={(sid) => setParam({ sid })} aria-label={t('Saved segment')}>
              <SelectOption value="">{t('All')}</SelectOption>
              {shell.flxSegments.map((s) => (
                <SelectOption key={s.databaseId} value={s.databaseId}>{s.name}</SelectOption>
              ))}
            </SelectField>
          </Label>
          <Label>
            {t('Tag')}
            <SelectField value={get('tag')} onValueChange={(tag) => setParam({ tag })} aria-label={t('Tag')}>
              <SelectOption value="">{t('All tags')}</SelectOption>
              {shell.flxTags.map((x) => (
                <SelectOption key={x.databaseId} value={x.databaseId}>{x.name + ' (' + num(x.count) + ')'}</SelectOption>
              ))}
            </SelectField>
          </Label>
          <Label>
            {t('Consent')}
            <SelectField value={get('consent')} onValueChange={(consent) => setParam({ consent })} aria-label={t('Consent')}>
              <SelectOption value="">{t('Any consent')}</SelectOption>
              {shell.flxCrmMeta.consents.map((c) => (
                <SelectOption key={c.key} value={c.key.toUpperCase()}>{t('has %s consent', c.label)}</SelectOption>
              ))}
            </SelectField>
          </Label>
        </>
      )}
    </ListFilters>
  );

  const bulkActions = (
    <div className="flxpt-row flxcrm-bulk">
      <strong>{t('%s selected', num(selected.size))}</strong>
      <SelectField value={bulk.action} onValueChange={(action) => setBulk({ action: action as FlxContactBulkAction, value: '' })} aria-label={t('Bulk action')}>
        <SelectOption value="TAG">{t('Add tag')}</SelectOption>
        <SelectOption value="ROLE">{t('Add role')}</SelectOption>
        {archived ? <SelectOption value="RESTORE">{t('Unarchive')}</SelectOption> : <SelectOption value="ARCHIVE">{t('Archive')}</SelectOption>}
        <SelectOption value="DELETE">{t('Delete')}</SelectOption>
      </SelectField>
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
        <SelectField value={bulk.value} onValueChange={(value) => setBulk({ ...bulk, value })} aria-label={t('Role')}>
          <SelectOption value="">{t('— none —')}</SelectOption>
          {shell.flxCrmMeta.roles.map((r) => (
            <SelectOption key={r.key} value={r.key}>
              {r.label}
            </SelectOption>
          ))}
        </SelectField>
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
    <Failed error={q.error} />
  ) : rows.length === 0 ? (
    <>
      <EmptyBox icon={Users} title={filtered ? t('No contacts match the filter.') : t('No contacts yet.')} {...(!filtered && can ? { body: t('Contacts appear on their own as donations, orders, forms and WhatsApp chats come in. For older records: Settings › Sync everything.') } : {})} />
      {!filtered && can && (
        <div className="flxcrm-center">
          <Button asChild variant="outline">
            <a href={href('settings')}>{t('Settings')}</a>
          </Button>
        </div>
      )}
    </>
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
                <Download aria-hidden="true" />
                {t('CSV')}
              </Button>
              <Button asChild variant="outline">
                <a href={href('duplicates')}>
                  <Users aria-hidden="true" />
                  {t('Possible duplicates')}
                </a>
              </Button>
              <Button asChild>
                <a href={href('contacts/new')}>
                  <Plus aria-hidden="true" />
                  {t('Add contact')}
                </a>
              </Button>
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
      />
      {can && confirmDelete && selected.size > 0 && (
        <ConfirmDialog
          title={t('Delete contact')}
          text={t('%s contacts will be deleted. Donations and orders stay in their own plugins; only the CRM cards are deleted.', num(selected.size))}
          cancel={t('Cancel')}
          action={t('Delete')}
          busy={bulkMut.isPending}
          onConfirm={() => void runBulk()}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}

