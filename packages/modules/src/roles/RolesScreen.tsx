// Users › Roles (Flux Admin's Roles module). Same screen in wp-admin (wp-embed) and the FluxWP app; every read and
// write goes through GraphQL (plugins/flx-admin/graphql/operations). No classic page: role cards (with a link to
// their people on the Users screen), new role, the one permission table of the site, screen after login, referral
// link lifetime, reset to defaults. People live on the Users screen (UsersScreen.tsx) since 1.9.0.
//
// The permission table (Flux Admin 1.20.0) is every WordPress role × every permission: FluxWP permissions (with
// their package badges), WordPress and WooCommerce permissions. It replaced Settings › Admin theme › Permissions.
// Cells are saved with flxAdminCapsSave (first change backed up, restorable); screen after login and referral
// lifetime with flxRolesSave.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAdminCapsRestore, FlxAdminCapsSave, FlxAdminCapsScreen, FlxRoleCreate, FlxRoleDelete, FlxRoleReset, FlxRolesSave, FlxRolesScreen } from '@fluxwp/graphql/operations';
import type { FlxAdminCapsScreenQuery, FlxRolesScreenQuery } from '@fluxwp/graphql/types';
import { Loading, Modal, Screen } from '@fluxwp/ui';
import { useHost } from '../host';
import { translator, type Translate } from './i18n';
import './roles.css';

type Screen = FlxRolesScreenQuery;
type Caps = FlxAdminCapsScreenQuery['flxAdminCaps'];
type Col = Caps['roles'][number];
type Badge = { locked: boolean; broad: boolean; pending: boolean };
type Notice = { kind: 'success' | 'error'; text: string };
type Confirm = { text: string; action: string; run: () => void };

/** Role cards and the people query: no member list on this screen any more (Users screen). */
const VARS = { members: 0 };

interface Draft {
  caps: Record<string, Set<string>>;
  home: Record<string, string>;
  days: string;
}

const draftOf = (d: Screen, c: Caps): Draft => ({
  caps: Object.fromEntries(c.roles.map((r) => [r.key, new Set(r.granted)])),
  home: Object.fromEntries(d.flxRoles.map((r) => [r.key, r.home])),
  days: String(d.flxRolesConfig.referralDays),
});
const same = (a: ReadonlySet<string>, b: ReadonlyArray<string>) => a.size === b.length && b.every((x) => a.has(x));

/** Columns: FluxWP roles in their card order, then the other WordPress roles, the Administrator last. */
const columnsOf = (d: Screen, c: Caps): Col[] => {
  const order = new Map(d.flxRoles.map((r, i) => [r.key, i]));
  const rank = (r: Col) => (r.isAdministrator ? 2e6 : (order.get(r.key) ?? 1e6));
  return [...c.roles].sort((a, b) => rank(a) - rank(b));
};

export function RolesScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Roles />
    </FlxGraphQLProvider>
  );
}

function Roles() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t, tn } = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxRolesScreen, VARS);
  const cq = useFlxQuery(FlxAdminCapsScreen, {});
  const [draft, setDraft] = useState<Draft | null>(() => (q.data && cq.data ? draftOf(q.data, cq.data.flxAdminCaps) : null));
  const [filter, setFilter] = useState('');
  const [restoreAsk, setRestoreAsk] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  useEffect(() => {
    if (q.data && cq.data && !dirty) setDraft(draftOf(q.data, cq.data.flxAdminCaps));
  }, [q.data, cq.data, dirty]);

  const refresh = (keepDraft: boolean) => {
    if (!keepDraft) setDirty(false);
    return Promise.all([qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxRolesScreen) }), qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAdminCapsScreen) })]);
  };
  const capsDone = (r: { caps: Caps | null; errors: { message: string }[] } | null | undefined): boolean => {
    if (!r || r.errors.length || !r.caps) {
      setNotice({ kind: 'error', text: r?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      return false;
    }
    qc.setQueryData<FlxAdminCapsScreenQuery>(flxQueryKey(scope, FlxAdminCapsScreen, {}), { flxAdminCaps: r.caps });
    return true;
  };
  const fail = (e: unknown) => setNotice({ kind: 'error', text: e instanceof Error && e.message ? e.message : t('The action could not be completed.') });
  const told = (text: string) => {
    setNotice({ kind: 'success', text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const save = useFlxMutation(FlxRolesSave);
  const capsSave = useFlxMutation(FlxAdminCapsSave);
  const restore = useFlxMutation(FlxAdminCapsRestore, {
    onSuccess: (r) => {
      if (capsDone(r.flxAdminCapsRestore)) {
        setDirty(false);
        void refresh(false);
        told(t('Saved. Permission changes apply immediately.'));
      }
    },
    onError: fail,
  });
  const reset = useFlxMutation(FlxRoleReset, {
    onSuccess: (r) => (r.flxRoleReset?.errors.length !== 0 ? fail(new Error(r.flxRoleReset?.errors[0]?.message)) : (void refresh(false), told(t('The role is back to its default permissions.')))),
    onError: fail,
  });
  const create = useFlxMutation(FlxRoleCreate, {
    onSuccess: (r) => (r.flxRoleCreate?.errors.length !== 0 ? fail(new Error(r.flxRoleCreate?.errors[0]?.message)) : (void refresh(false), told(t('Role added; it starts with admin panel access only. Turn on its permissions in the table.')))),
    onError: fail,
  });
  const remove = useFlxMutation(FlxRoleDelete, {
    onSuccess: (r) => (r.flxRoleDelete?.errors.length !== 0 ? fail(new Error(r.flxRoleDelete?.errors[0]?.message)) : (void refresh(false), told(t('Role deleted; its people moved to the default role.')))),
    onError: fail,
  });

  if (q.isLoading || cq.isLoading || (!draft && !q.isError && !cq.isError)) return <Loading />;
  if (q.isError || cq.isError || !q.data || !cq.data || !draft)
    return (
      <div className="flxr-app">
        <div className="flxr-notice is-error">{q.error?.message || cq.error?.message || t('The action could not be completed.')}</div>
      </div>
    );

  const d = q.data;
  const caps = cq.data.flxAdminCaps;
  const roles = d.flxRoles;
  const cols = columnsOf(d, caps);
  const busy = save.isPending || capsSave.isPending || reset.isPending || restore.isPending;
  // FluxWP permissions carry their package's state (installed, waiting for an update, broad, always on).
  const badges = new Map<string, Badge>();
  const groupOf = new Map<string, Screen['flxRoleCapabilityGroups'][number]>();
  for (const g of d.flxRoleCapabilityGroups) {
    groupOf.set('flxr-' + g.key, g);
    for (const c of g.capabilities) badges.set(c.key, c);
  }
  const needle = filter.toLowerCase().trim();
  const groups = caps.groups
    .map((g) => ({ ...g, capabilities: g.capabilities.filter((c) => !needle || (c.key + ' ' + c.label).toLowerCase().includes(needle)) }))
    .filter((g) => g.capabilities.length > 0);
  const toggle = (role: string, cap: string, on: boolean) => {
    setDraft((old) => {
      if (!old) return old;
      const caps = new Set(old.caps[role]);
      if (on) caps.add(cap);
      else caps.delete(cap);
      return { ...old, caps: { ...old.caps, [role]: caps } };
    });
    setDirty(true);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const days = Number.parseInt(draft.days, 10);
    try {
      const changed = caps.roles
        .filter((r) => !r.isAdministrator && !same(draft.caps[r.key] ?? new Set(), r.granted))
        .map((r) => ({ role: r.key, capabilities: [...(draft.caps[r.key] ?? [])] }));
      if (changed.length && !capsDone((await capsSave.mutateAsync({ input: { roles: changed } })).flxAdminCapsSave)) return;
      const p = (
        await save.mutateAsync({
          input: {
            roles: roles.map((r) => ({ key: r.key, home: draft.home[r.key] ?? 'auto' })),
            referralDays: Number.isFinite(days) ? Math.max(1, Math.min(365, days)) : 30,
          },
        })
      ).flxRolesSave;
      if (!p) return fail(null);
      if (p.errors.length) return setNotice({ kind: 'error', text: p.errors.map((er) => er.message).join(' ') });
      setDirty(false);
      void refresh(false);
      told(t('Saved. Permission changes apply immediately.'));
    } catch (er) {
      fail(er);
    }
  };

  return (
    <Screen
      className="flxr-app"
      width="md"
      icon={host.appIcon}
      title={t('Roles')}
      subtitle={t("Turn on and off what each role can access. A disabled action disappears from the menu and can't be done even by URL. The WordPress Administrator sees everything.")}
    >
      {notice && (
        <div className={'flxr-notice is-' + notice.kind} role={notice.kind === 'error' ? 'alert' : 'status'}>
          <span>{notice.text}</span>
          <button type="button" className="flxr-x" aria-label={t('Close')} onClick={() => setNotice(null)}>
            ×
          </button>
        </div>
      )}

      <div className="flxr-roles">
        {roles.map((r) => (
          <div key={r.key} className="flxr-card flxr-role">
            <h2>
              {r.label}{' '}
              {host.mode === 'wp' ? (
                <a className="flxr-count" href={(host.adminUrl ?? '/wp-admin/') + 'users.php?page=flx-users&role=' + encodeURIComponent(r.key)}>
                  {tn('%s person', '%s people', r.memberCount, r.memberCount.toLocaleString(i18n.language))}
                </a>
              ) : (
                <span className="flxr-count">{tn('%s person', '%s people', r.memberCount, r.memberCount.toLocaleString(i18n.language))}</span>
              )}
            </h2>
            <p>{r.description}</p>
            {r.custom && (
              <button
                type="button"
                className="flxr-remove"
                onClick={() => setConfirm({ text: t('Delete this role? Its people move to the default role.'), action: t('Delete role'), run: () => remove.mutate({ input: { key: r.key } }) })}
              >
                {t('Delete role')}
              </button>
            )}
          </div>
        ))}
        <NewRole t={t} busy={create.isPending} onAdd={(name) => create.mutate({ input: { name } })} />
      </div>

      <form onSubmit={(e) => void submit(e)}>
        {caps.backupAt && (
          <div className="flxr-notice is-info" role="status">
            <span>
              {t('Permissions before the first change are backed up (%s).', caps.backupAt.label)}{' '}
              <button type="button" className="flxr-linkbtn" disabled={busy} onClick={() => setRestoreAsk(true)}>
                {t('Restore backup')}
              </button>
            </span>
          </div>
        )}
        <div className="flxr-card flxr-matrix-wrap">
          <table className="flxr-matrix">
            <thead>
              <tr>
                <th scope="col" className="flxr-matrix-name">
                  <input type="search" className="flxr-matrix-filter" placeholder={t('Search permissions…')} aria-label={t('Search permissions…')} value={filter} onChange={(e) => setFilter(e.currentTarget.value)} />
                </th>
                {cols.map((r) => (
                  <th key={r.key} scope="col" className={'flxr-col' + (r.isAdministrator ? ' is-admin' : '')}>
                    {r.label}
                    <small>{tn('%s person', '%s people', r.userCount, r.userCount.toLocaleString(i18n.language))}</small>
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map((g) => {
              const pkg = groupOf.get(g.key);
              const off = pkg !== undefined && !pkg.active;
              return (
                <tbody key={g.key} className={off ? 'is-off' : undefined}>
                  <tr className="flxr-group">
                    <th colSpan={cols.length + 1} scope="rowgroup">
                      {g.label}
                      {off && pkg.plugin && <span className="flxr-badge"> {t('%s is not installed', pkg.plugin)}</span>}
                    </th>
                  </tr>
                  {g.capabilities.map((c) => {
                    const b = badges.get(c.key);
                    return (
                      <tr key={c.key}>
                        <th scope="row">
                          <span className="flxr-label">{c.label || c.key}</span>
                          {b?.pending && (
                            <span className="flxr-badge is-wait" title={t('The setting is saved; it takes effect once the plugin is updated to a version that enforces this permission.')}>
                              {t('Waiting for %s update', pkg?.plugin ?? '')}
                            </span>
                          )}
                          {b?.broad && <span className="flxr-badge is-warn">{t('broad access')}</span>}
                          <code>{c.key}</code>
                        </th>
                        {cols.map((r) => (
                          <td key={r.key} className={'flxr-col' + (r.isAdministrator ? ' is-admin' : '')}>
                            <label className="flxr-switch">
                              <input
                                type="checkbox"
                                checked={r.isAdministrator || (draft.caps[r.key]?.has(c.key) ?? false)}
                                disabled={r.isAdministrator || !!b?.locked}
                                onChange={(e) => toggle(r.key, c.key, e.currentTarget.checked)}
                              />
                              <span aria-hidden="true" />
                              <span className="flxr-sr">{r.label + ': ' + (c.label || c.key)}</span>
                            </label>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              );
            })}
          </table>
        </div>

        <div className="flxr-card">
          <h2>{t('Settings')}</h2>
          <div className="flxr-form">
            {roles.map((r) => (
              <div key={r.key} className="flxr-field">
                <label htmlFor={'flxr-home-' + r.key}>{t('%s: screen after login', r.label)}</label>
                <select
                  id={'flxr-home-' + r.key}
                  value={draft.home[r.key] ?? 'auto'}
                  onChange={(e) => {
                    const v = e.currentTarget.value;
                    setDraft((o) => o && { ...o, home: { ...o.home, [r.key]: v } });
                    setDirty(true);
                  }}
                >
                  {d.flxRolesConfig.homeChoices.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            <div className="flxr-field">
              <label htmlFor="flxr-days">{t('Referral link lifetime')}</label>
              <div>
                <input
                  id="flxr-days"
                  type="number"
                  min={1}
                  max={365}
                  className="flxr-days"
                  value={draft.days}
                  onChange={(e) => {
                    const v = e.currentTarget.value;
                    setDraft((o) => o && { ...o, days: v });
                    setDirty(true);
                  }}
                />{' '}
                {t('days')}
                <p className="flxr-desc">{t('If a visitor who came through a referral link donates within this period, the donation is credited to that person. If they come through another referral link, the latest one wins.')}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flxr-actions">
          <button type="submit" className="flxr-btn is-primary" disabled={busy}>
            {t('Save')}
          </button>
          {dirty && <span className="flxr-dirty">{t('Unsaved changes')}</span>}
          {roles
            .filter((r) => !r.custom)
            .map((r) => (
              <button
                key={r.key}
                type="button"
                className="flxr-btn"
                disabled={busy}
                onClick={() => setConfirm({ text: t("Reset this role's permissions to the defaults?"), action: t('%s: reset to defaults', r.label), run: () => reset.mutate({ input: { key: r.key } }) })}
              >
                {t('%s: reset to defaults', r.label)}
              </button>
            ))}
        </div>
      </form>

      <p className="flxr-muted">
        <Linked text={t('People and their roles are on the <a href="%s">Users</a> screen.')} href={(host.adminUrl ?? '/wp-admin/') + 'users.php?page=flx-users'} />
      </p>

      {confirm && (
        <Modal title={confirm.action} onClose={() => setConfirm(null)}>
          <p className="flxr-confirm">{confirm.text}</p>
          <div className="flxr-modal-actions">
            <button type="button" className="flxr-btn" onClick={() => setConfirm(null)}>
              {t('Cancel')}
            </button>
            <button
              type="button"
              className="flxr-btn is-danger"
              onClick={() => {
                confirm.run();
                setConfirm(null);
              }}
            >
              {confirm.action}
            </button>
          </div>
        </Modal>
      )}
      {restoreAsk && (
        <Modal title={t('Restore backup')} onClose={() => setRestoreAsk(false)}>
          <p className="flxr-confirm">{t('Restore all roles to the backup?')}</p>
          <div className="flxr-modal-actions">
            <button type="button" className="flxr-btn" onClick={() => setRestoreAsk(false)}>
              {t('Cancel')}
            </button>
            <button
              type="button"
              className="flxr-btn is-danger"
              onClick={() => {
                restore.mutate({ input: { confirm: true } });
                setRestoreAsk(false);
              }}
            >
              {t('Restore backup')}
            </button>
          </div>
        </Modal>
      )}
    </Screen>
  );
}

/** A translated sentence with one <a href="…">…</a> link (t() has already filled %s, usually with ""). */
function Linked({ text, href }: { text: string; href: string }) {
  const m = /^(.*)<a href="[^"]*">(.*)<\/a>(.*)$/s.exec(text);
  // A translation without the link markup is shown as text; React escapes it, nothing is parsed as HTML.
  if (!m) return <>{text.replace(/<a href="[^"]*">/g, '').split('</a>').join('')}</>;
  return (
    <>
      {m[1]}
      <a href={href}>{m[2]}</a>
      {m[3]}
    </>
  );
}

function NewRole({ t, busy, onAdd }: { t: Translate; busy: boolean; onAdd: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <div className="flxr-card flxr-role flxr-newrole">
      <h2>{t('New role')}</h2>
      <p>{t('For example Volunteer or Driver. Starts with admin panel access only.')}</p>
      <form
        className="flxr-add"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) {
            onAdd(name.trim());
            setName('');
          }
        }}
      >
        <label className="flxr-sr" htmlFor="flxr-newrole">
          {t('Role name')}
        </label>
        <input id="flxr-newrole" type="text" maxLength={40} required placeholder={t('Role name')} value={name} onChange={(e) => setName(e.currentTarget.value)} />
        <button type="submit" className="flxr-btn" disabled={busy}>
          {t('Add role')}
        </button>
      </form>
    </div>
  );
}
