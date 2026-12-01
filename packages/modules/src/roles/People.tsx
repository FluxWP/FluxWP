// Roles and access › People: everyone with a FluxWP role, grouped by organization, with their WhatsApp number
// and own IBAN. "New person" / a row opens one form (name, WhatsApp, e-mail, role, organization, IBAN); a new
// person becomes a site user. Organizations come from another package (Flux Donate source partners).
import { useEffect, useMemo, useRef, useState, type FormEvent, type Ref } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRoleOrgCreate, FlxRolePeople, FlxRolePersonSave, FlxRolesScreen } from '@fluxwp/graphql/operations';
import type { FlxRolePersonRowFragment } from '@fluxwp/graphql/types';
import { Avatar, Icon, Loading, Modal } from '@fluxwp/ui';
import type { Translate } from './i18n';

type Person = FlxRolePersonRowFragment;
type Org = { id: number; name: string };
type RoleChoice = { key: string; label: string };
type Notice = { kind: 'success' | 'error'; text: string };

const NEW_ORG = -2;

export function PeopleTab({ t, roles, onNotice, open, onOpen }: { t: Translate; roles: RoleChoice[]; onNotice: (n: Notice) => void; open: Person | 'new' | null; onOpen: (p: Person | 'new' | null) => void }) {
  const [search, setSearch] = useState('');
  const [typed, setTyped] = useState('');
  const [org, setOrg] = useState(0);
  const [role, setRole] = useState('');
  useEffect(() => {
    const h = setTimeout(() => setSearch(typed.trim()), 250);
    return () => clearTimeout(h);
  }, [typed]);
  const q = useFlxQuery(FlxRolePeople, { search: search || null, org: org || null, role: role || null, first: 100 }, { placeholderData: keepPreviousData });
  const orgs: Org[] | null = q.data?.flxRoleOrgs ?? null;
  const people = q.data?.flxRolePeople.nodes ?? [];
  const total = q.data?.flxRolePeople.totalCount ?? 0;

  // Grouped by organization (alphabetical), people without one last.
  const groups = useMemo(() => {
    const by = new Map<number, { name: string; items: Person[] }>();
    for (const p of people) {
      const k = p.org?.id ?? 0;
      const g = by.get(k) ?? { name: p.org?.name ?? '', items: [] };
      g.items.push(p);
      by.set(k, g);
    }
    return [...by.entries()].sort(([a, x], [b, y]) => (a === 0 ? 1 : b === 0 ? -1 : x.name.localeCompare(y.name)));
  }, [people]);

  if (!q.data) return q.isError ? <div className="flxr-notice is-error">{q.error?.message || t('The action could not be completed.')}</div> : <Loading />;

  return (
    <>
      <div className="flxr-pbar">
        <input type="search" className="flxr-psearch" placeholder={t('Search by name, e-mail or number')} aria-label={t('Search')} value={typed} onChange={(e) => setTyped(e.currentTarget.value)} />
        {orgs && (
          <select aria-label={t('Organization')} value={org} onChange={(e) => setOrg(Number(e.currentTarget.value))}>
            <option value={0}>{t('All organizations')}</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
            <option value={-1}>{t('Without organization')}</option>
          </select>
        )}
        <select aria-label={t('Role')} value={role} onChange={(e) => setRole(e.currentTarget.value)}>
          <option value="">{t('All roles')}</option>
          {roles.map((r) => (
            <option key={r.key} value={r.key}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      {!people.length ? (
        <div className="flxr-card flxr-pempty">
          <Icon name="users" size={28} />
          <p>{search || org || role ? t('Nobody matches.') : t('Nobody yet. Add the first person; they become a site user.')}</p>
          <button type="button" className="flxr-btn is-primary" onClick={() => onOpen('new')}>
            {t('New person')}
          </button>
        </div>
      ) : (
        groups.map(([id, g]) => (
          <section key={id} className="flxr-card flxr-pgroup">
            <h3>
              <Icon name={id ? 'groups' : 'user'} size={16} /> {id ? g.name : orgs ? t('Without organization') : t('People')} <span className="flxr-count">{g.items.length}</span>
            </h3>
            <ul className="flxr-plist">
              {g.items.map((p) => (
                <li key={p.databaseId}>
                  <button type="button" className="flxr-prow" onClick={() => onOpen(p)}>
                    <Avatar name={p.name} size={36} />
                    <span className="flxr-pmain">
                      <strong>{p.name}</strong>
                      <span>{[showPhone(p.phone?.display), p.email].filter(Boolean).join(' · ') || t('No WhatsApp number')}</span>
                    </span>
                    <span className="flxr-pmeta">
                      {(p.role || p.admin) && <span className="flxr-badge">{p.admin ? t('Administrator') : (roles.find((r) => r.key === p.role)?.label ?? p.roleLabel)}</span>}
                      {p.iban ? (
                        <span className="flxr-badge is-ok" title={p.iban}>
                          IBAN …{p.iban.replace(/\s+/g, '').slice(-4)}
                        </span>
                      ) : (
                        <span className="flxr-badge">{t('No IBAN')}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {total > people.length && <p className="flxr-muted">{t('Showing %1$s of %2$s; search to narrow down.', people.length, total)}</p>}

      {open && <PersonForm t={t} person={open === 'new' ? null : open} roles={roles} orgs={orgs} defaultOrg={org > 0 ? org : 0} onClose={() => onOpen(null)} onNotice={onNotice} />}
    </>
  );
}

function PersonForm({
  t,
  person,
  roles,
  orgs,
  defaultOrg,
  onClose,
  onNotice,
}: {
  t: Translate;
  person: Person | null;
  roles: RoleChoice[];
  orgs: Org[] | null;
  defaultOrg: number;
  onClose: () => void;
  onNotice: (n: Notice) => void;
}) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const [f, setF] = useState(() => ({
    firstName: person?.firstName || (person && !person.lastName ? person.name : '') || '',
    lastName: person?.lastName ?? '',
    phone: person?.phone?.e164 ?? '',
    email: person?.email ?? '',
    role: person?.role ?? roles[roles.length - 1]?.key ?? '',
    org: person?.org?.id ?? defaultOrg,
    iban: person?.iban ?? '',
    ibanHolder: person?.ibanHolder ?? '',
  }));
  const [newOrg, setNewOrg] = useState('');
  const phoneRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<{ text: string; field?: string | null } | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((o) => ({ ...o, [k]: v }));
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxRolePeople) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxRolesScreen) });
  };

  const save = useFlxMutation(FlxRolePersonSave, {
    onSuccess: (r) => {
      const p = r.flxRolePersonSave;
      if (!p || p.errors.length) return setError({ text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.'), field: p?.errors[0]?.field });
      refresh();
      onNotice({ kind: 'success', text: person ? t('Saved.') : t('Person added. They are a site user now; they can sign in after resetting their password.') });
      onClose();
    },
    onError: (e) => setError({ text: e.message || t('The action could not be completed.') }),
  });
  const mkOrg = useFlxMutation(FlxRoleOrgCreate, {});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const ph = readPhone(phoneRef.current);
    if (ph.bad) return setError({ text: t('The phone number is not valid.'), field: 'phone' });
    let org = f.org;
    if (org === NEW_ORG) {
      if (!newOrg.trim()) return setError({ text: t('Enter the organization name.'), field: 'org' });
      try {
        const r = await mkOrg.mutateAsync({ input: { name: newOrg.trim() } });
        const p = r.flxRoleOrgCreate;
        if (!p?.org || p.errors.length) return setError({ text: p?.errors[0]?.message || t('The action could not be completed.'), field: 'org' });
        org = p.org.id;
        set('org', org);
      } catch (err) {
        return setError({ text: err instanceof Error ? err.message : t('The action could not be completed.'), field: 'org' });
      }
    }
    save.mutate({
      input: {
        id: person?.databaseId ?? null,
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        email: f.email.trim(),
        phone: ph.value,
        role: f.role,
        org: org > 0 ? org : 0,
        iban: f.iban.trim(),
        ibanHolder: f.ibanHolder.trim(),
      },
    });
  };
  const bad = (field: string) => (error?.field === field ? ' is-bad' : '');
  const busy = save.isPending || mkOrg.isPending;

  return (
    <Modal title={person ? person.name : t('New person')} onClose={onClose}>
      <form className="flxr-pform" onSubmit={(e) => void submit(e)}>
        {error && (
          <div className="flxr-notice is-error" role="alert">
            <span>{error.text}</span>
          </div>
        )}
        <div className="flxr-prow2">
          <label className={'flxr-pf' + bad('firstName')}>
            <span>{t('First name')}</span>
            <input type="text" required autoFocus value={f.firstName} onChange={(e) => set('firstName', e.currentTarget.value)} />
          </label>
          <label className="flxr-pf">
            <span>{t('Last name')}</span>
            <input type="text" value={f.lastName} onChange={(e) => set('lastName', e.currentTarget.value)} />
          </label>
        </div>
        <div className="flxr-prow2 is-phone">
          <div className={'flxr-pf' + bad('phone')}>
            <span>{t('WhatsApp number')}</span>
            <PhoneField ref={phoneRef} value={f.phone} label={t('WhatsApp number')} t={t} />
          </div>
          <label className={'flxr-pf' + bad('email')}>
            <span>{t('E-mail')}</span>
            <input type="email" value={f.email} onChange={(e) => set('email', e.currentTarget.value)} />
          </label>
        </div>
        <div className="flxr-prow2">
          <label className={'flxr-pf' + bad('role')}>
            <span>{t('Role')}</span>
            {person?.admin ? (
              <input type="text" readOnly value={t('Administrator')} />
            ) : (
              <select value={f.role} onChange={(e) => set('role', e.currentTarget.value)}>
                {roles.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>
            )}
          </label>
          {orgs && (
            <label className={'flxr-pf' + bad('org')}>
              <span>{t('Organization')}</span>
              <select value={f.org} onChange={(e) => set('org', Number(e.currentTarget.value))}>
                <option value={0}>{t('None')}</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
                <option value={NEW_ORG}>{t('+ New organization…')}</option>
              </select>
              {f.org === NEW_ORG && <input type="text" placeholder={t('Organization name')} value={newOrg} onChange={(e) => setNewOrg(e.currentTarget.value)} />}
            </label>
          )}
        </div>
        <fieldset className="flxr-pbank">
          <legend>{t('Own bank account')}</legend>
          <p className="flxr-desc">{t('Sent under the payment link of the donations this person opens, so they can also be paid by bank transfer to the account they use.')}</p>
          <div className="flxr-prow2">
            <label className={'flxr-pf' + bad('iban')}>
              <span>IBAN</span>
              <input type="text" autoComplete="off" spellCheck={false} placeholder="TR00 0000 0000 0000 0000 0000 00" value={f.iban} onChange={(e) => set('iban', e.currentTarget.value.toUpperCase())} />
            </label>
            <label className="flxr-pf">
              <span>{t('Account holder')}</span>
              <input type="text" placeholder={t('e.g. the association\'s name')} value={f.ibanHolder} onChange={(e) => set('ibanHolder', e.currentTarget.value)} />
            </label>
          </div>
        </fieldset>
        <div className="flxr-modal-actions">
          {person && (
            <a className="flxr-btn flxr-pprofile" href={person.editUrl}>
              {t('Profile')}
            </a>
          )}
          <button type="button" className="flxr-btn" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="flxr-btn is-primary" disabled={busy}>
            {person ? t('Save') : t('Add person')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * The shared flx-brand phone widget (flx_phone_field, the same as in Donate › Add donation): country picker with
 * flags and dial code, live validation, E.164 in the hidden input. phone.js (enqueued by PHP) turns it on; without
 * it the visible input is a plain phone field.
 */
function PhoneField({ ref, value, label, t }: { ref: Ref<HTMLDivElement>; value: string; label: string; t: Translate }) {
  return (
    <div ref={ref} className="flx-ph" data-flx-phone="">
      <button type="button" className="flx-ph__cc" aria-haspopup="listbox" aria-expanded="false" aria-label={t('Country')}>
        <span className="flx-ph__flag" aria-hidden="true" />
        <span className="flx-ph__dial" />
        <svg className="flx-ph__chev" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>
      <span className="flx-ph__box">
        <input type="tel" className="flx-ph__num" defaultValue={value} inputMode="tel" autoComplete="tel-national" aria-label={label} maxLength={32} />
        <span className="flx-ph__state" aria-hidden="true" />
      </span>
      <input type="hidden" className="flx-ph__val" defaultValue={value} />
    </div>
  );
}

/** The number in the widget (E.164 when phone.js is on, else what was typed) and whether it was marked invalid. */
function readPhone(el: HTMLDivElement | null): { value: string; bad: boolean } {
  if (!el) return { value: '', bad: false };
  const w = (el as HTMLDivElement & { flxPhone?: { sync?: () => string; valid?: boolean | null } }).flxPhone;
  const num = el.querySelector<HTMLInputElement>('.flx-ph__num')?.value.trim() ?? '';
  if (!w || !num || !el.hasAttribute('data-flx-phone-on')) return { value: num, bad: false };
  const v = w.sync?.() || el.querySelector<HTMLInputElement>('.flx-ph__val')?.value.trim() || num;
  return { value: v, bad: w.valid === false };
}

/** +90 555 111 22 33 for Turkish numbers; other countries as saved. */
function showPhone(v?: string | null): string {
  const m = (v ?? '').replace(/\s+/g, '').match(/^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+90 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : (v ?? '');
}
