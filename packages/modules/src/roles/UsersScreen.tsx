// Users (1.9.0): every WordPress user of the site in one table, in place of WordPress's users.php list. Role filter
// with counts, search, organization and status filters, bulk role change; columns, sorting and pages come from the
// shared DataTable. "Add user" and a row open the one shared user window (UserForm);
// WordPress's user-new.php comes here with ?new=1. Data and writes go through the Flux Roles GraphQL operations.
// 1.11.0: account status (Active / Inactive filter, Status and Last sign-in columns, bulk Make inactive / active).
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Download, Lock, LockOpen, Upload, UserPlus, Users as UsersIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRolesScreen, FlxUsersScreen, FlxUsersSetRole } from '@fluxwp/graphql/operations';
import { Avatar, DataTable, Empty, ListFilters, Loading, Screen, listPerPage, type DataTableColumn, type SelectOption } from '@fluxwp/ui';
import { Badge, Button, Label } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Callout, NoticeBar, SearchSelect } from '../panelParts';
import { CopyButton } from './CopyButton';
import { translator, type Translate } from './i18n';
import { UserForm, type Notice, type RoleChoice, type UserRow } from './UserForm';
import { StatusBadge, ago, useSetActive, when } from './UserStatus';
import { PasswordDialog, useSetAccess } from './UserAccess';
import { UsersImport, useUsersDownload } from './UsersImport';
import './roles.css';

type Col = 'login' | 'email' | 'phone' | 'role' | 'org' | 'iban' | 'status' | 'lastLogin' | 'registered' | 'referral';
type Status = '' | 'active' | 'inactive';
type Sort = 'name' | 'email' | 'login' | 'registered';
const PER_ID = 'flxr-users';
const COLS_KEY = 'flxr-users-cols';
const COLS: Col[] = ['login', 'email', 'phone', 'role', 'org', 'iban', 'status', 'lastLogin', 'registered', 'referral'];

/** Start values from the address (wp-admin: users.php?s=…&role=… is redirected here with the same arguments). */
function startParams() {
  const p = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const st = p.get('status');
  return { s: p.get('s') ?? '', role: p.get('role') ?? '', status: (st === 'active' || st === 'inactive' ? st : '') as Status, isNew: p.get('new') === '1', update: p.get('update') ?? '' };
}

/** Columns picked before the table moved to the shared DataTable (1.25.0): handed over to it once. */
function keepColumns() {
  try {
    const old = JSON.parse(localStorage.getItem(COLS_KEY) || 'null') as unknown;
    if (!Array.isArray(old)) return;
    const view = 'flx-data-v1:' + PER_ID;
    if (!localStorage.getItem(view)) localStorage.setItem(view, JSON.stringify({ preset: 'standard', columns: Object.fromEntries(COLS.map((c) => [c, old.includes(c)])) }));
    localStorage.removeItem(COLS_KEY);
  } catch {
    /* storage off */
  }
}

export function UsersScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Users />
    </FlxGraphQLProvider>
  );
}

function Users() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const start = useRef(startParams()).current;
  const [typed, setTyped] = useState(start.s);
  const [search, setSearch] = useState(start.s.trim());
  const [role, setRole] = useState(start.role);
  const [org, setOrg] = useState(0);
  const [status, setStatus] = useState<Status>(start.status);
  const [sort, setSort] = useState<{ by: Sort; dir: 'ASC' | 'DESC' }>({ by: 'name', dir: 'ASC' });
  // First page = the variables PHP preloads (admin.php flxr_users_preload_vars), so the table paints with data.
  const [per, setPer] = useState(() => (start.s || start.role || start.status ? 20 : listPerPage(PER_ID, 20)));
  const [page, setPage] = useState(1);
  useState(keepColumns);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkRole, setBulkRole] = useState('');
  const [open, setOpen] = useState<UserRow | 'new' | null>(start.isNew ? 'new' : null);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(start.update === 'del' ? { kind: 'success', text: t('User deleted.') } : null);

  useEffect(() => {
    const h = setTimeout(() => setSearch(typed.trim()), 300);
    return () => clearTimeout(h);
  }, [typed]);
  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [search, role, org, status, sort, per]);
  // The address follows the filter (reload / share keeps it); ?new and ?update are one-off.
  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    for (const [k, v] of [['s', search], ['role', role], ['status', status]] as const) (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
    u.searchParams.delete('new');
    u.searchParams.delete('update');
    history.replaceState(history.state, '', u.pathname + u.search);
  }, [search, role, status, host.mode]);

  const offset = (page - 1) * per;
  const vars = { search: search || null, role: role || null, org: org || null, orderby: sort.by, order: sort.dir, status: status || null, first: per, after: offset > 0 ? btoa('flxo:' + (offset - 1)) : null };
  const q = useFlxQuery(FlxUsersScreen, vars, { placeholderData: keepPreviousData });
  const setRoleMut = useFlxMutation(FlxUsersSetRole, {
    onSuccess: (r) => {
      const p = r.flxUsersSetRole;
      if (!p || p.errors.length) return setNotice({ kind: 'error', text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      setNotice({
        kind: p.skipped.length ? 'error' : 'success',
        text: t('Role changed for %s users.', p.changed) + (p.skipped.length ? ' ' + t('Left as they were (administrator or yourself): %s', p.skipped.join(', ')) : ''),
      });
      setSelected(new Set());
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxUsersScreen) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxRolesScreen) });
    },
    onError: (e) => setNotice({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });
  const setActive = useSetActive(t, setNotice, () => setSelected(new Set()));
  const setAccess = useSetAccess(t, setNotice, () => setSelected(new Set()));
  const [bulkAccess, setBulkAccess] = useState('');
  const [bulkPw, setBulkPw] = useState(false);

  const xl = useUsersDownload(t, setNotice);
  const d = q.data;
  const roles: RoleChoice[] = useMemo(() => (d?.flxUserRoles ?? []).map((r) => ({ key: r.key, label: r.label, count: r.count, flux: r.flux, assignable: r.assignable })), [d?.flxUserRoles]);
  const orgs = d?.flxRoleOrgs ?? null;
  const rows = d?.flxUsers.nodes ?? [];
  const total = d?.flxUsers.totalCount ?? 0;
  const defaultRole = roles.find((r) => r.key === 'subscriber' && r.assignable)?.key ?? roles.find((r) => r.assignable)?.key ?? '';

  const columns = useMemo(() => userColumns(t, i18n.language, !!orgs, setOpen), [t, i18n.language, orgs]);

  if (!d)
    return q.isError ? (
      <div className="flxpp-app flx-reui">
        <Callout kind="error">{q.error?.message || t('The action could not be completed.')}</Callout>
      </div>
    ) : (
      <Loading />
    );

  const counted = roles.filter((r) => r.count > 0 || r.key === role);
  const ids = [...selected].map(Number);
  const panelActive = Number(!!org) + Number(!!status);
  const filtered = !!(search || role || panelActive);
  const inactive = d.flxUserInactiveCount;
  const statusOptions: SelectOption[] = [
    { value: '', label: t('All statuses') },
    { value: 'active', label: t('Active') },
    { value: 'inactive', label: t('Inactive') + (inactive ? ' (' + inactive.toLocaleString(i18n.language) + ')' : '') },
  ];
  const orgOptions: SelectOption[] = orgs ? [{ value: '0', label: t('All organizations') }, ...orgs.map((o) => ({ value: String(o.id), label: o.name })), { value: '-1', label: t('Without organization') }] : [];
  const bulkOptions: SelectOption[] = roles.filter((r) => r.assignable).map((r) => ({ value: r.key, label: r.label, group: r.flux ? t('Staff roles') : t('Other roles') }));

  /** A click anywhere on a row opens the user, as its name does. */
  const rowClick = (e: MouseEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    const tr = el.closest<HTMLElement>('tbody > tr');
    if (!tr || el.closest('a,button,label,input,select') || window.getSelection()?.toString()) return;
    const who = tr.querySelector<HTMLElement>('.flxr-who');
    who?.focus(); // The focus comes back to the row when the window closes.
    who?.click();
  };

  const bulkActions = (
    <div className="flxr-bulk flxpp-row" role="region" aria-label={t('Bulk action')}>
      <strong>{t('%s selected', selected.size.toLocaleString(i18n.language))}</strong>
      <div className="flxpp-row">
        <SearchSelect value={bulkRole} onChange={setBulkRole} options={bulkOptions} placeholder={t('Change role to…')} aria-label={t('Change role to…')} />
        <Button type="button" variant="outline" disabled={!bulkRole || setRoleMut.isPending} onClick={() => setRoleMut.mutate({ input: { ids, role: bulkRole } })}>
          {t('Change')}
        </Button>
      </div>
      <div className="flxpp-row">
        <SearchSelect
          value={bulkAccess}
          onChange={setBulkAccess}
          placeholder={t('Access…')}
          aria-label={t('Access…')}
          options={[
            { value: 'panel:on', label: t('WordPress panel: on'), group: t('WordPress panel') },
            { value: 'panel:off', label: t('WordPress panel: off'), group: t('WordPress panel') },
            { value: 'panel:', label: t('WordPress panel: as the role'), group: t('WordPress panel') },
            { value: 'app:on', label: t('App: on'), group: t('App') },
            { value: 'app:off', label: t('App: off'), group: t('App') },
            { value: 'app:', label: t('App: as the role'), group: t('App') },
          ]}
        />
        <Button
          type="button"
          variant="outline"
          disabled={!bulkAccess || setAccess.busy}
          onClick={() => {
            const [which, value] = bulkAccess.split(':') as ['panel' | 'app', string];
            setAccess.run(ids, which, value);
            setBulkAccess('');
          }}
        >
          {t('Apply')}
        </Button>
      </div>
      <div className="flxpp-row">
        <Button type="button" variant="destructive" disabled={setActive.busy} onClick={() => setActive.run(ids, false)}>
          <Lock aria-hidden="true" />
          {t('Make inactive')}
        </Button>
        <Button type="button" variant="outline" disabled={setActive.busy} onClick={() => setActive.run(ids, true)}>
          <LockOpen aria-hidden="true" />
          {t('Make active')}
        </Button>
        <Button type="button" variant="outline" onClick={() => setBulkPw(true)}>
          {t('Password…')}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setSelected(new Set())}>
          {t('Cancel')}
        </Button>
      </div>
    </div>
  );

  const chip = (key: string, label: string, count: number) => (
    <Button key={key} type="button" size="sm" variant={role === key ? 'secondary' : 'ghost'} aria-pressed={role === key} onClick={() => setRole(key)}>
      {label}
      <Badge variant={role === key ? 'default' : 'outline'} size="sm" radius="full">
        {count.toLocaleString(i18n.language)}
      </Badge>
    </Button>
  );

  return (
    <Screen
      className="flxpp-app flxr-users flx-reui"
      width="full"
      icon={host.appIcon}
      title={t('Users')}
      subtitle={t('Everyone with an account on the site. Choose the columns you need; a row opens the user.')}
      actions={
        <>
          <Button type="button" variant="outline" disabled={xl.busy} onClick={() => void xl.download({ search, role, org, orderby: sort.by, order: sort.dir })}>
            <Download aria-hidden="true" />
            {t('Download users')}
          </Button>
          <Button type="button" variant="outline" onClick={() => setImporting(true)}>
            <Upload aria-hidden="true" />
            {t('Import users')}
          </Button>
          <Button type="button" onClick={() => setOpen('new')}>
            <UserPlus aria-hidden="true" />
            {t('Add user')}
          </Button>
        </>
      }
      notice={<NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />}
    >
      <div className="flxr-list" onClick={rowClick}>
        <DataTable<UserRow, Sort>
          id={PER_ID}
          label={t('Users')}
          locale={i18n.language}
          rows={rows}
          rowId={(u) => String(u.databaseId)}
          columns={columns}
          sort={{ key: sort.by, direction: sort.dir, onChange: (by) => setSort({ by, dir: sort.by === by && sort.dir === 'ASC' ? 'DESC' : 'ASC' }) }}
          selection={{ selected, onChange: setSelected, label: (u) => u.name, allowed: (u) => !u.isSelf && !u.admin, actions: bulkActions }}
          pagination={{ total, page, per, onPage: setPage, onPer: setPer }}
          searchActive={!!search}
          filtersActive={!!role || panelActive > 0}
          busy={q.isFetching}
          status={
            rows.length ? null : <Empty icon={<UsersIcon size={28} aria-hidden="true" />} title={filtered ? t('Nobody matches.') : t('No users yet.')} />
          }
          toolbar={({ search: showSearch, filters: showFilters }) => (
            <ListFilters
              id={PER_ID}
              locale={i18n.language}
              active={panelActive}
              onClear={panelActive ? () => (setOrg(0), setStatus('')) : undefined}
              chips={
                showFilters && (
                  <div className="flxpp-row flxr-chips" role="group" aria-label={t('Role')}>
                    {chip('', t('All'), d.flxUserCount)}
                    {counted.map((r) => chip(r.key, r.label, r.count))}
                  </div>
                )
              }
              search={
                showSearch && {
                  label: t('Search'),
                  placeholder: t('Search by name, e-mail or number'),
                  value: typed,
                  onChange: setTyped,
                  onSubmit: () => setSearch(typed.trim()),
                  onClear: typed || search ? () => (setTyped(''), setSearch('')) : undefined,
                }
              }
            >
              {showFilters && (
                <>
                  {orgs && (
                    <Label>
                      {t('Organization')}
                      <SearchSelect value={String(org)} onChange={(v) => setOrg(Number(v))} options={orgOptions} aria-label={t('Organization')} />
                    </Label>
                  )}
                  <Label>
                    {t('Status')}
                    <SearchSelect value={status} onChange={(v) => setStatus(v as Status)} options={statusOptions} aria-label={t('Status')} />
                  </Label>
                </>
              )}
            </ListFilters>
          )}
        />
      </div>

      {setActive.dialog}
      {bulkPw && <PasswordDialog t={t} ids={ids} onClose={() => setBulkPw(false)} onNotice={setNotice} onDone={() => setSelected(new Set())} />}
      {importing && <UsersImport t={t} roles={roles} onClose={() => setImporting(false)} onNotice={setNotice} />}
      {open && <UserForm key={open === 'new' ? 'new' : open.databaseId} t={t} user={open === 'new' ? null : (rows.find((r) => r.databaseId === open.databaseId) ?? open)} roles={roles} orgs={orgs} defaultRole={defaultRole} onClose={() => setOpen(null)} onNotice={setNotice} />}
    </Screen>
  );
}

function userColumns(t: Translate, lang: string, orgs: boolean, open: (u: UserRow) => void): DataTableColumn<UserRow, Sort>[] {
  const labels: Record<Col, string> = {
    login: t('Username'),
    email: t('E-mail'),
    phone: t('WhatsApp number'),
    role: t('Role'),
    org: t('Organization'),
    iban: 'IBAN',
    status: t('Status'),
    lastLogin: t('Last sign-in'),
    registered: t('Registered'),
    referral: t('Referral link'),
  };
  const sortKeys: Partial<Record<Col, Sort>> = { login: 'login', email: 'email', registered: 'registered' };
  const extra: Col[] = ['login', 'iban', 'status', 'referral'];
  return [
    {
      id: 'name',
      label: t('Name'),
      locked: true,
      sortKey: 'name',
      render: (u, visible) => (
        <Button type="button" variant={null} size={null} className="flxr-who" onClick={() => open(u)}>
          <Avatar name={u.name} size={34} />
          <span>
            <strong>
              {u.name}
              {u.isSelf && <Badge variant="outline">{t('You')}</Badge>}
              {!u.active && !visible.has('status') && <StatusBadge t={t} active={false} />}
            </strong>
            {!visible.has('login') && <span className="flxpp-note">@{u.login}</span>}
          </span>
        </Button>
      ),
    },
    ...COLS.filter((c) => c !== 'org' || orgs).map((c): DataTableColumn<UserRow, Sort> => ({
      id: c,
      label: labels[c],
      ...(sortKeys[c] ? { sortKey: sortKeys[c] } : {}),
      ...(extra.includes(c) ? { minPreset: 'detailed' as const } : {}),
      render: (u) => <Cell c={c} u={u} t={t} lang={lang} />,
    })),
  ];
}

function Cell({ c, u, t, lang }: { c: Col; u: UserRow; t: Translate; lang: string }): ReactNode {
  switch (c) {
    case 'login':
      return u.login;
    case 'email':
      return u.email ? <a href={'mailto:' + u.email}>{u.email}</a> : '—';
    case 'phone':
      return u.phone ? <a href={'https://wa.me/' + (u.phone.e164 ?? '').replace(/\D+/g, '')} target="_blank" rel="noreferrer">{showPhone(u.phone.e164 || u.phone.display)}</a> : '—';
    case 'role':
      return u.roleNames.length ? <span className="flxpp-row">{u.roleNames.map((n) => <Badge key={n} variant="secondary">{n}</Badge>)}</span> : <span className="flxpp-note">{t('No role')}</span>;
    case 'org':
      return u.org ? u.org.name : '—';
    case 'iban':
      return u.iban ? <span className="flxpp-mono" title={u.iban}>…{u.iban.replace(/\s+/g, '').slice(-4)}</span> : '—';
    case 'status':
      return <StatusBadge t={t} active={u.active} />;
    case 'lastLogin':
      return u.lastLogin ? <time title={when(u.lastLogin, lang)}>{ago(u.lastLogin, lang)}</time> : <span className="flxpp-note">{t('Never')}</span>;
    case 'registered':
      return u.registered ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(u.registered)) : '—';
    case 'referral':
      return u.referralLink ? <CopyButton t={t} text={u.referralLink} label={t('Referral link')} /> : '—';
  }
}

/** +90 555 111 22 33 for Turkish numbers; other countries as saved. */
function showPhone(v?: string | null): string {
  const m = (v ?? '').replace(/\s+/g, '').match(/^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+90 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : (v ?? '');
}
