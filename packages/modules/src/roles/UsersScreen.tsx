// Users (1.9.0): every WordPress user of the site in one table, in place of WordPress's users.php list. Role filter
// with counts, search, organization filter, sortable columns, a column picker (WhatsApp number, organization, IBAN,
// referral link …), bulk role change and pages. "Add user" and a row open the one shared user window (UserForm);
// WordPress's user-new.php comes here with ?new=1. Data and writes go through the Flux Roles GraphQL operations.
// 1.11.0: account status (Active / Inactive filter, Status and Last sign-in columns, bulk Make inactive / active).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRolesScreen, FlxUsersScreen, FlxUsersSetRole } from '@fluxwp/graphql/operations';
import { Avatar, Check, Empty, Icon, ListBar, ListPages, Loading, Screen, Select, Tabs, listPerPage, type SelectOption } from '@fluxwp/ui';
import { useHost } from '../host';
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
const DEFAULT_COLS: Col[] = ['email', 'phone', 'role', 'org', 'lastLogin', 'registered'];
const ALL = '_all';

/** Start values from the address (wp-admin: users.php?s=…&role=… is redirected here with the same arguments). */
function startParams() {
  const p = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const st = p.get('status');
  return { s: p.get('s') ?? '', role: p.get('role') ?? '', status: (st === 'active' || st === 'inactive' ? st : '') as Status, isNew: p.get('new') === '1', update: p.get('update') ?? '' };
}

function savedCols(): Col[] {
  try {
    const v = JSON.parse(localStorage.getItem(COLS_KEY) || 'null') as unknown;
    if (Array.isArray(v)) return v.filter((x): x is Col => typeof x === 'string');
  } catch {
    /* storage off */
  }
  return DEFAULT_COLS;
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
  const [cols, setCols] = useState<Col[]>(savedCols);
  const [picker, setPicker] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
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
  const shown = useMemo(() => cols.filter((c) => c !== 'org' || orgs), [cols, orgs]);
  const defaultRole = roles.find((r) => r.key === 'subscriber' && r.assignable)?.key ?? roles.find((r) => r.assignable)?.key ?? '';

  const colLabel: Record<Col, string> = {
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
  const sortable: Partial<Record<Col | 'name', Sort>> = { name: 'name', login: 'login', email: 'email', registered: 'registered' };
  const toggleCol = (c: Col, on: boolean) => {
    const next = (Object.keys(colLabel) as Col[]).filter((k) => (k === c ? on : cols.includes(k)));
    setCols(next);
    try {
      localStorage.setItem(COLS_KEY, JSON.stringify(next));
    } catch {
      /* storage off */
    }
  };
  const head = (key: Col | 'name', label: string) => {
    const by = sortable[key];
    if (!by) return label;
    const on = sort.by === by;
    return (
      <button type="button" className={'flxr-sort' + (on ? ' is-on' : '')} onClick={() => setSort({ by, dir: on && sort.dir === 'ASC' ? 'DESC' : 'ASC' })} aria-sort={on ? (sort.dir === 'ASC' ? 'ascending' : 'descending') : undefined}>
        {label}
        <span aria-hidden="true">{on ? (sort.dir === 'ASC' ? '↑' : '↓') : '↕'}</span>
      </button>
    );
  };

  if (!d) return q.isError ? <div className="flxr-app"><div className="flxr-notice is-error">{q.error?.message || t('The action could not be completed.')}</div></div> : <Loading />;

  const counted = roles.filter((r) => r.count > 0 || r.key === role);
  const selectable = rows.filter((r) => !r.isSelf && !r.admin);
  const allOn = selectable.length > 0 && selectable.every((r) => selected.has(r.databaseId));
  const filtered = !!(search || role || org || status);
  const inactive = d.flxUserInactiveCount;
  const statusOptions: SelectOption[] = [
    { value: '', label: t('All statuses') },
    { value: 'active', label: t('Active') },
    { value: 'inactive', label: t('Inactive') + (inactive ? ' (' + inactive.toLocaleString(i18n.language) + ')' : '') },
  ];
  const orgOptions: SelectOption[] = orgs ? [{ value: '0', label: t('All organizations') }, ...orgs.map((o) => ({ value: String(o.id), label: o.name })), { value: '-1', label: t('Without organization') }] : [];
  const bulkOptions: SelectOption[] = roles.filter((r) => r.assignable).map((r) => ({ value: r.key, label: r.label, group: r.flux ? t('Staff roles') : t('Other roles') }));

  return (
    <Screen
      className="flxr-app flxr-users"
      width="full"
      icon={host.appIcon}
      title={t('Users')}
      subtitle={t('Everyone with an account on the site. Choose the columns you need; a row opens the user.')}
      actions={
        <>
          <button type="button" className="flxr-btn" disabled={xl.busy} onClick={() => void xl.download({ search, role, org, orderby: sort.by, order: sort.dir })}>
            {t('Download users')}
          </button>
          <button type="button" className="flxr-btn" onClick={() => setImporting(true)}>
            {t('Import users')}
          </button>
          <button type="button" className="flxr-btn is-primary" onClick={() => setOpen('new')}>
            + {t('Add user')}
          </button>
        </>
      }
      notice={
        notice && (
          <div className={'flxr-notice is-' + notice.kind} role={notice.kind === 'error' ? 'alert' : 'status'}>
            <span>{notice.text}</span>
            <button type="button" className="flxr-x" aria-label={t('Close')} onClick={() => setNotice(null)}>
              ×
            </button>
          </div>
        )
      }
    >
      <Tabs<string>
        size="seg"
        label={t('Role')}
        current={role || ALL}
        onChange={(id) => setRole(id === ALL ? '' : id)}
        items={[{ id: ALL, label: t('All'), badge: d.flxUserCount.toLocaleString(i18n.language) }, ...counted.map((r) => ({ id: r.key, label: r.label, badge: r.count.toLocaleString(i18n.language) }))]}
        className="flxr-rolebar"
      />

      <ListBar
        id={PER_ID}
        searchLabel={false}
        onSubmit={() => setSearch(typed.trim())}
        onClear={filtered ? () => (setTyped(''), setSearch(''), setRole(''), setOrg(0), setStatus('')) : undefined}
        search={<input type="search" value={typed} onChange={(e) => setTyped(e.currentTarget.value)} placeholder={t('Search by name, e-mail or number')} aria-label={t('Search')} />}
        primary={
          <>
            {orgs && <Select value={String(org)} onChange={(v) => setOrg(Number(v))} options={orgOptions} aria-label={t('Organization')} />}
            <Select value={status} onChange={(v) => setStatus(v as Status)} options={statusOptions} aria-label={t('Status')} />
            <ColumnPicker t={t} open={picker} setOpen={setPicker} cols={cols} labels={colLabel} hide={orgs ? [] : ['org']} onToggle={toggleCol} />
          </>
        }
      />

      {selected.size > 0 && (
        <div className="flxr-bulk" role="region" aria-label={t('Bulk action')}>
          <strong>{t('%s selected', selected.size)}</strong>
          <Select value={bulkRole} onChange={setBulkRole} options={bulkOptions} placeholder={t('Change role to…')} aria-label={t('Change role to…')} />
          <button type="button" className="flxr-btn" disabled={!bulkRole || setRoleMut.isPending} onClick={() => setRoleMut.mutate({ input: { ids: [...selected], role: bulkRole } })}>
            {t('Change')}
          </button>
          <span className="flxr-bulk__sep" aria-hidden="true" />
          <button type="button" className="flxr-btn is-danger-text" disabled={setActive.busy} onClick={() => void setActive.run([...selected], false)}>
            <Icon name="lock" size={15} /> {t('Make inactive')}
          </button>
          <button type="button" className="flxr-btn" disabled={setActive.busy} onClick={() => void setActive.run([...selected], true)}>
            <Icon name="unlock" size={15} /> {t('Make active')}
          </button>
          <span className="flxr-bulk__sep" aria-hidden="true" />
          <Select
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
          <button
            type="button"
            className="flxr-btn"
            disabled={!bulkAccess || setAccess.busy}
            onClick={() => {
              const [which, value] = bulkAccess.split(':') as ['panel' | 'app', string];
              setAccess.run([...selected], which, value);
              setBulkAccess('');
            }}
          >
            {t('Apply')}
          </button>
          <button type="button" className="flxr-btn" onClick={() => setBulkPw(true)}>
            {t('Password…')}
          </button>
          <button type="button" className="flxr-btn is-link" onClick={() => setSelected(new Set())}>
            {t('Cancel')}
          </button>
        </div>
      )}
      {bulkPw && <PasswordDialog t={t} ids={[...selected]} onClose={() => setBulkPw(false)} onNotice={setNotice} onDone={() => setSelected(new Set())} />}

      {!rows.length ? (
        <div className="flxr-card">
          <Empty icon={<Icon name="users" size={28} />} title={filtered ? t('Nobody matches.') : t('No users yet.')} />
        </div>
      ) : (
        <div className={'flxr-card flxr-utable-wrap' + (q.isFetching ? ' is-busy' : '')}>
          <table className="flxr-utable">
            <thead>
              <tr>
                <th className="flxr-ucheck">
                  <Check checked={allOn} indeterminate={selected.size > 0 && !allOn} aria-label={t('Select all')} onChange={(on) => setSelected(on ? new Set(selectable.map((r) => r.databaseId)) : new Set())} />
                </th>
                <th scope="col">{head('name', t('Name'))}</th>
                {shown.map((c) => (
                  <th key={c} scope="col" className={'flxr-c-' + c}>
                    {head(c, colLabel[c])}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.databaseId} className={[selected.has(u.databaseId) ? 'is-on' : '', u.active ? '' : 'is-inactive'].filter(Boolean).join(' ') || undefined} onClick={(e) => !(e.target as HTMLElement).closest('a,button,label,input') && setOpen(u)}>
                  <td className="flxr-ucheck">
                    {!u.isSelf && !u.admin && (
                      <Check
                        checked={selected.has(u.databaseId)}
                        aria-label={u.name}
                        onChange={(on) =>
                          setSelected((s) => {
                            const n = new Set(s);
                            if (on) n.add(u.databaseId);
                            else n.delete(u.databaseId);
                            return n;
                          })
                        }
                      />
                    )}
                  </td>
                  <td className="flxr-uname" data-label={t('Name')}>
                    <button type="button" className="flxr-uwho" onClick={() => setOpen(u)}>
                      <Avatar name={u.name} size={34} />
                      <span>
                        <strong>
                          {u.name}
                          {u.isSelf && <span className="flxr-badge">{t('You')}</span>}
                          {!u.active && <StatusBadge t={t} active={false} />}
                        </strong>
                        <small>@{u.login}</small>
                      </span>
                    </button>
                  </td>
                  {shown.map((c) => (
                    <td key={c} className={'flxr-c-' + c} data-label={colLabel[c]}>
                      <Cell c={c} u={u} t={t} lang={i18n.language} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > 0 && (
        <ListPages
          total={total}
          per={per}
          page={page}
          onPage={setPage}
          id={PER_ID}
          onPer={(n) => {
            setPer(n);
          }}
          locale={i18n.language}
        />
      )}

      {importing && <UsersImport t={t} roles={roles} onClose={() => setImporting(false)} onNotice={setNotice} />}
      {open && <UserForm key={open === 'new' ? 'new' : open.databaseId} t={t} user={open === 'new' ? null : (rows.find((r) => r.databaseId === open.databaseId) ?? open)} roles={roles} orgs={orgs} defaultRole={defaultRole} onClose={() => setOpen(null)} onNotice={setNotice} />}
    </Screen>
  );
}

function Cell({ c, u, t, lang }: { c: Col; u: UserRow; t: Translate; lang: string }): ReactNode {
  switch (c) {
    case 'login':
      return u.login;
    case 'email':
      return u.email ? <a href={'mailto:' + u.email}>{u.email}</a> : <span className="flxr-muted">—</span>;
    case 'phone':
      return u.phone ? <a href={'https://wa.me/' + (u.phone.e164 ?? '').replace(/\D+/g, '')} target="_blank" rel="noreferrer">{showPhone(u.phone.e164 || u.phone.display)}</a> : <span className="flxr-muted">—</span>;
    case 'role':
      return u.roleNames.length ? u.roleNames.map((n) => <span key={n} className="flxr-badge">{n}</span>) : <span className="flxr-muted">{t('No role')}</span>;
    case 'org':
      return u.org ? u.org.name : <span className="flxr-muted">—</span>;
    case 'iban':
      return u.iban ? <span className="flxr-mono" title={u.iban}>…{u.iban.replace(/\s+/g, '').slice(-4)}</span> : <span className="flxr-muted">—</span>;
    case 'status':
      return <StatusBadge t={t} active={u.active} />;
    case 'lastLogin':
      return u.lastLogin ? <time title={when(u.lastLogin, lang)}>{ago(u.lastLogin, lang)}</time> : <span className="flxr-muted">{t('Never')}</span>;
    case 'registered':
      return u.registered ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(u.registered)) : '—';
    case 'referral':
      return u.referralLink ? <CopyLink t={t} link={u.referralLink} /> : <span className="flxr-muted">—</span>;
  }
}

function CopyLink({ t, link }: { t: Translate; link: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="flxr-btn is-small"
      title={link}
      onClick={() =>
        void navigator.clipboard?.writeText(link).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? t('Copied') : t('Copy')}
    </button>
  );
}

function ColumnPicker({
  t,
  open,
  setOpen,
  cols,
  labels,
  hide,
  onToggle,
}: {
  t: Translate;
  open: boolean;
  setOpen: (v: boolean) => void;
  cols: Col[];
  labels: Record<Col, string>;
  hide: Col[];
  onToggle: (c: Col, on: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open, setOpen]);
  return (
    <div className="flxr-cols" ref={box}>
      <button type="button" className="button flxr-cols__btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="sliders" size={15} /> {t('Columns')}
      </button>
      {open && (
        <div className="flxr-cols__pop" role="group" aria-label={t('Columns')}>
          {(Object.keys(labels) as Col[])
            .filter((c) => !hide.includes(c))
            .map((c) => (
              <Check key={c} checked={cols.includes(c)} onChange={(on) => onToggle(c, on)}>
                {labels[c]}
              </Check>
            ))}
        </div>
      )}
    </div>
  );
}

/** +90 555 111 22 33 for Turkish numbers; other countries as saved. */
function showPhone(v?: string | null): string {
  const m = (v ?? '').replace(/\s+/g, '').match(/^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+90 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : (v ?? '');
}
