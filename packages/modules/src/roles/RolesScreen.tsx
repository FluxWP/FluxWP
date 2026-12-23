// Users › Roles (Flux Admin's Roles module). Same screen in wp-admin (wp-embed) and the FluxWP app; every read and
// write goes through GraphQL (plugins/flx-admin/graphql/operations). No classic page: role cards (with a link to
// their people on the Users screen), new role, the one permission table of the site, screen after login, referral
// link lifetime, reset to defaults. People live on the Users screen (UsersScreen.tsx) since 1.9.0.
//
// The permission table (Flux Admin 1.20.0) is every WordPress role × every permission: FluxWP permissions (with
// their package badges), WordPress and WooCommerce permissions. It replaced Settings › Admin theme › Permissions.
// Cells are saved with flxAdminCapsSave (first change backed up, restorable); screen after login and referral
// lifetime with flxRolesSave.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAdminCapsRestore, FlxAdminCapsSave, FlxAdminCapsScreen, FlxRoleCreate, FlxRoleDelete, FlxRoleReset, FlxRolesSave, FlxRolesScreen } from '@fluxwp/graphql/operations';
import type { FlxAdminCapsScreenQuery, FlxRolesScreenQuery } from '@fluxwp/graphql/types';
import { Loading, Screen } from '@fluxwp/ui';
import { Button, Field, Input, SaveBar, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Callout, ConfirmDialog, NoticeBar, Section, useLeaveGuard, type PanelConfirm } from '../panelParts';
import { translator, type Translate } from './i18n';
import { CapMatrix, type CapGroup } from './CapMatrix';
import './roles.css';

type Screen = FlxRolesScreenQuery;
type Caps = FlxAdminCapsScreenQuery['flxAdminCaps'];
type Col = Caps['roles'][number];
type Notice = { kind: 'success' | 'error'; text: string };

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
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirm, setConfirm] = useState<PanelConfirm | null>(null);
  useLeaveGuard(dirty);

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

  const toggle = useCallback((role: string, keys: readonly string[], on: boolean) => {
    setDraft((old) => {
      if (!old) return old;
      const next = new Set(old.caps[role]);
      for (const k of keys) on ? next.add(k) : next.delete(k);
      return { ...old, caps: { ...old.caps, [role]: next } };
    });
    setDirty(true);
  }, []);
  const cols = useMemo(() => (q.data && cq.data ? columnsOf(q.data, cq.data.flxAdminCaps) : []), [q.data, cq.data]);
  // FluxWP permissions carry their package's state (installed, waiting for an update, broad, always on).
  const groups = useMemo<CapGroup[]>(() => {
    if (!q.data || !cq.data) return [];
    const packages = new Map(q.data.flxRoleCapabilityGroups.map((g) => ['flxr-' + g.key, g]));
    const states = new Map(q.data.flxRoleCapabilityGroups.flatMap((g) => g.capabilities.map((c) => [c.key, c] as const)));
    return cq.data.flxAdminCaps.groups.map((g) => {
      const pkg = packages.get(g.key);
      return {
        key: g.key,
        label: g.label,
        plugin: pkg?.plugin ?? '',
        off: pkg !== undefined && !pkg.active,
        caps: g.capabilities.map((c) => {
          const b = states.get(c.key);
          return { key: c.key, label: c.label || c.key, locked: !!b?.locked, broad: !!b?.broad, pending: !!b?.pending };
        }),
      };
    });
  }, [q.data, cq.data]);

  if (q.isLoading || cq.isLoading || (!draft && !q.isError && !cq.isError)) return <Loading />;
  if (q.isError || cq.isError || !q.data || !cq.data || !draft)
    return (
      <div className="flxpp-app flx-reui">
        <Callout kind="error">{q.error?.message || cq.error?.message || t('The action could not be completed.')}</Callout>
      </div>
    );

  const d = q.data;
  const caps = cq.data.flxAdminCaps;
  const roles = d.flxRoles;
  const busy = save.isPending || capsSave.isPending || reset.isPending || restore.isPending;
  const submit = async () => {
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

  const people = (n: number) => tn('%s person', '%s people', n, n.toLocaleString(i18n.language));
  return (
    <Screen
      className="flxpp-app flxr-roles-app flx-reui"
      width="md"
      icon={host.appIcon}
      title={t('Roles')}
      subtitle={t("Turn on and off what each role can access. A disabled action disappears from the menu and can't be done even by URL. The WordPress Administrator sees everything.")}
      notice={<NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />}
    >
      <div className="flxr-roles">
        {roles.map((r) => (
          <Section
            key={r.key}
            title={r.label}
            actions={
              host.mode === 'wp' ? (
                <Button asChild variant="link" size={null}>
                  <a href={(host.adminUrl ?? '/wp-admin/') + 'users.php?page=flx-users&role=' + encodeURIComponent(r.key)}>{people(r.memberCount)}</a>
                </Button>
              ) : (
                <span className="flxpp-note">{people(r.memberCount)}</span>
              )
            }
          >
            <p className="flxpp-note">{r.description}</p>
            <div className="flxpp-row flxr-role__end">
              {r.custom ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirm({ text: t('Delete this role? Its people move to the default role.'), action: t('Delete role'), run: () => remove.mutate({ input: { key: r.key } }) })}
                >
                  <Trash2 aria-hidden="true" />
                  {t('Delete role')}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => setConfirm({ text: t("Reset this role's permissions to the defaults?"), action: t('%s: reset to defaults', r.label), run: () => reset.mutate({ input: { key: r.key } }) })}
                >
                  {t('%s: reset to defaults', r.label)}
                </Button>
              )}
            </div>
          </Section>
        ))}
        <NewRole t={t} busy={create.isPending} onAdd={(name) => create.mutate({ input: { name } })} />
      </div>

      {caps.backupAt && (
        <Callout kind="info">
          {t('Permissions before the first change are backed up (%s).', caps.backupAt.label)}{' '}
          <Button type="button" variant="link" size={null} disabled={busy} onClick={() => setConfirm({ text: t('Restore all roles to the backup?'), action: t('Restore backup'), run: () => restore.mutate({ input: { confirm: true } }) })}>
            {t('Restore backup')}
          </Button>
        </Callout>
      )}

      <CapMatrix t={t} people={people} cols={cols} groups={groups} granted={draft.caps} onToggle={toggle} />

      <form
        className="flxpp-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Section title={t('Settings')}>
          {roles.map((r) => (
            <Field key={r.key} layout="row" id={'flxr-home-' + r.key} label={t('%s: screen after login', r.label)}>
              <SelectField
                className="flxpp-medium"
                value={draft.home[r.key] ?? 'auto'}
                onValueChange={(v) => {
                  setDraft((o) => o && { ...o, home: { ...o.home, [r.key]: v } });
                  setDirty(true);
                }}
              >
                {d.flxRolesConfig.homeChoices.map((c) => (
                  <SelectOption key={c.key} value={c.key}>
                    {c.label}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
          ))}
          <Field
            layout="row"
            label={t('Referral link lifetime')}
            group
            help={t('If a visitor who came through a referral link donates within this period, the donation is credited to that person. If they come through another referral link, the latest one wins.')}
          >
            <div className="flxpp-row">
              <Input
                id="flxr-days"
                type="number"
                min={1}
                max={365}
                className="flxpp-short"
                aria-label={t('Referral link lifetime')}
                value={draft.days}
                onChange={(e) => {
                  const v = e.currentTarget.value;
                  setDraft((o) => o && { ...o, days: v });
                  setDirty(true);
                }}
              />
              <span>{t('days')}</span>
            </div>
          </Field>
        </Section>
        <SaveBar label={t('Save')} busy={busy} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
      </form>

      <p className="flxpp-note">
        <Linked text={t('People and their roles are on the <a href="%s">Users</a> screen.')} href={(host.adminUrl ?? '/wp-admin/') + 'users.php?page=flx-users'} />
      </p>

      {confirm && (
        <ConfirmDialog
          confirm={{
            ...confirm,
            run: () => {
              confirm.run();
              setConfirm(null);
            },
          }}
          onClose={() => setConfirm(null)}
          cancelLabel={t('Cancel')}
        />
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
    <Section title={t('New role')}>
      <p className="flxpp-note">{t('For example Volunteer or Driver. Starts with admin panel access only.')}</p>
      <form
        className="flxpp-row flxr-role__end"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) {
            onAdd(name.trim());
            setName('');
          }
        }}
      >
        <Input className="is-grow" id="flxr-newrole" type="text" maxLength={40} required aria-label={t('Role name')} placeholder={t('Role name')} value={name} onChange={(e) => setName(e.currentTarget.value)} />
        <Button type="submit" variant="outline" disabled={busy}>
          {t('Add role')}
        </Button>
      </form>
    </Section>
  );
}
