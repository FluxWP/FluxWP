// The one "Add user" / "Edit user" window (1.9.0): Users screen rows, its "Add user" button and WordPress's
// user-new.php (redirected here) all open it. Name, username (new users), e-mail, WhatsApp, any WordPress role the
// viewer may give, and for FluxWP roles the organization and own IBAN. A new user can get WordPress's
// "set your password" e-mail. Saves through flxRolePersonSave. 1.11.0: the read-only view shows the account status
// (Make inactive / Make active, last sign-in) and an Activity tab.
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRoleOrgCreate, FlxRolePersonSave, FlxRolesScreen, FlxUsersScreen } from '@fluxwp/graphql/operations';
import type { FlxUserRowFragment } from '@fluxwp/graphql/types';
import { useTranslation } from 'react-i18next';
import { Avatar, Check, Modal, PhoneField, Select, readPhone, type SelectOption } from '@fluxwp/ui';
import type { Translate } from './i18n';
import { UserStatusLine } from './UserStatus';
import { UserAccessSection } from './UserAccess';

export type UserRow = FlxUserRowFragment;
export type RoleChoice = { key: string; label: string; count: number; flux: boolean; assignable: boolean };
export type Org = { id: number; name: string };
export type Notice = { kind: 'success' | 'error'; text: string };

const NEW_ORG = '-2';
const KEEP_ROLE = '-keep-role-';

type FormProps = {
  t: Translate;
  user: UserRow | null;
  roles: RoleChoice[];
  orgs: Org[] | null;
  defaultRole: string;
  onClose: () => void;
  onNotice: (n: Notice) => void;
};

/** 1.9.3: an existing user opens read-only with an "Edit" button; "Add user" goes straight to the form. */
export function UserForm(p: FormProps) {
  const [editing, setEditing] = useState(!p.user);
  if (p.user && !editing) return <UserView {...p} user={p.user} onEdit={() => setEditing(true)} />;
  return <UserEdit {...p} onCancel={p.user ? () => setEditing(false) : p.onClose} />;
}

const ICON = {
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  building: 'M4 21V5l8-2v18M12 9h8v12M7 9h2M7 13h2M7 17h2M15 13h2M15 17h2',
  bank: 'M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18',
  holder: 'M3 7h18v12H3zM3 11h18M7 15h4',
} as const;

function Ico({ d }: { d: string }) {
  return (
    <svg className="flxr-vico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function CopyBtn({ t, text }: { t: Translate; text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="flxr-vcopy"
      title={t('Copy')}
      aria-label={t('Copy')}
      onClick={() =>
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? t('Copied') : t('Copy')}
    </button>
  );
}

function UserView({ t, user, roles, onClose, onEdit, onNotice }: FormProps & { user: UserRow; onEdit: () => void }) {
  const { i18n } = useTranslation();
  const role = roles.find((r) => r.key === user.wpRole);
  const staff = !!role?.flux || !!user.org || !!user.iban;
  const phoneText = user.phone ? user.phone.display || user.phone.e164 || '' : '';
  const Row = ({ icon, label, children, copy }: { icon: keyof typeof ICON; label: string; children: ReactNode; copy?: string }) => (
    <div className="flxr-vrow">
      <Ico d={ICON[icon]} />
      <div className="flxr-vtxt">
        <small>{label}</small>
        <span>{children || <span className="flxr-muted">—</span>}</span>
      </div>
      {copy ? <CopyBtn t={t} text={copy} /> : null}
    </div>
  );
  return (
    <Modal title={user.name} onClose={onClose} wide>
      <div className="flxr-pform flxr-view">
        <header className="flxr-vhead">
          <Avatar name={user.name} size={64} />
          <div>
            <h3>{user.name}</h3>
            <p>@{user.login}</p>
            <span className="flxr-badge is-role">{user.roleNames.join(', ') || t('No role')}</span>
            {user.isSelf && <span className="flxr-badge">{t('You')}</span>}
          </div>
        </header>
        <UserStatusLine t={t} lang={i18n.language} user={user} onNotice={onNotice} onDone={onClose} />
        <div className="flxr-vbody">
        <section className="flxr-vgroup">
          <h4>{t('Contact')}</h4>
          <Row icon="mail" label={t('E-mail')} copy={user.email || undefined}>
            {user.email ? <a href={'mailto:' + user.email}>{user.email}</a> : null}
          </Row>
          <Row icon="phone" label={t('WhatsApp number')} copy={phoneText || undefined}>
            {user.phone ? (
              <a href={'https://wa.me/' + (user.phone.e164 ?? '').replace(/\D+/g, '')} target="_blank" rel="noreferrer">
                {phoneText}
              </a>
            ) : null}
          </Row>
          <Row icon="user" label={t('Username')}>
            {user.login}
          </Row>
        </section>
        {staff && (
          <section className="flxr-vgroup">
            <h4>{t('Organization and payment')}</h4>
            <Row icon="building" label={t('Organization')}>
              {user.org?.name}
            </Row>
            <Row icon="bank" label="IBAN" copy={user.iban || undefined}>
              {user.iban ? <code>{user.iban}</code> : null}
            </Row>
            <Row icon="holder" label={t('Account holder')}>
              {user.ibanHolder}
            </Row>
          </section>
        )}
        <UserAccessSection t={t} user={user} onNotice={onNotice} />
        </div>
        <div className="flxr-modal-actions">
          <a className="flxr-btn flxr-pprofile" href={user.editUrl}>
            {t('Profile')}
          </a>
          <a className="flxr-btn" href={user.editUrl + '#activity'} title={t('Account status, sign-ins and everything the user did, on the profile page.')}>
            {t('Activity')}
          </a>
          {user.deleteUrl && (
            <a className="flxr-btn is-danger-text" href={user.deleteUrl}>
              {t('Delete')}
            </a>
          )}
          <button type="button" className="flxr-btn" onClick={onClose}>
            {t('Close')}
          </button>
          <button type="button" className="flxr-btn is-primary" onClick={onEdit} autoFocus>
            {t('Edit')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function UserEdit({
  t,
  user,
  roles,
  orgs,
  defaultRole,
  onClose,
  onCancel,
  onNotice,
}: FormProps & { onCancel: () => void }) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const lockedRole = !!user && user.isSelf;
  const [f, setF] = useState(() => ({
    firstName: user?.firstName || (user && !user.lastName ? user.name : '') || '',
    lastName: user?.lastName ?? '',
    login: '',
    phone: user?.phone?.e164 ?? '',
    email: user?.email ?? '',
    role: user?.admin ? KEEP_ROLE : (user?.wpRole ?? defaultRole),
    org: String(user?.org?.id ?? 0),
    iban: user?.iban ?? '',
    ibanHolder: user?.ibanHolder ?? '',
    notify: true,
  }));
  const [newOrg, setNewOrg] = useState('');
  const phoneRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<{ text: string; field?: string | null } | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((o) => ({ ...o, [k]: v }));
  const role = roles.find((r) => r.key === (f.role === KEEP_ROLE ? user?.wpRole : f.role));
  // Organization and own IBAN belong to staff (FluxWP roles); kept visible when the person already has them.
  const staff = !!role?.flux || !!user?.org || !!user?.iban;

  const save = useFlxMutation(FlxRolePersonSave, {
    onSuccess: (r) => {
      const p = r.flxRolePersonSave;
      if (!p || p.errors.length) return setError({ text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.'), field: p?.errors[0]?.field });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxUsersScreen) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxRolesScreen) });
      onNotice({
        kind: 'success',
        text: user ? t('Saved.') : f.notify && f.email.trim() ? t('User added. WordPress sent them an e-mail to set their password.') : t('User added. They can sign in after resetting their password.'),
      });
      onClose();
    },
    onError: (e) => setError({ text: e.message || t('The action could not be completed.') }),
  });
  const mkOrg = useFlxMutation(FlxRoleOrgCreate, {});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setError(null);
    const ph = readPhone(phoneRef.current);
    if (ph.bad) return setError({ text: t('The phone number is not valid.'), field: 'phone' });
    let org = Number(f.org);
    if (staff && f.org === NEW_ORG) {
      if (!newOrg.trim()) return setError({ text: t('Enter the organization name.'), field: 'org' });
      try {
        const r = await mkOrg.mutateAsync({ input: { name: newOrg.trim() } });
        const p = r.flxRoleOrgCreate;
        if (!p?.org || p.errors.length) return setError({ text: p?.errors[0]?.message || t('The action could not be completed.'), field: 'org' });
        org = p.org.id;
        set('org', String(org));
      } catch (err) {
        return setError({ text: err instanceof Error ? err.message : t('The action could not be completed.'), field: 'org' });
      }
    }
    save.mutate({
      input: {
        id: user?.databaseId ?? null,
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        email: f.email.trim(),
        phone: ph.value,
        ...(lockedRole || f.role === KEEP_ROLE ? {} : { role: f.role, ...(user?.admin ? { changeRole: true } : {}) }),
        org: staff && org > 0 ? org : 0,
        iban: staff ? f.iban.trim() : '',
        ibanHolder: staff ? f.ibanHolder.trim() : '',
        login: user ? null : f.login.trim() || null,
        notify: !user && f.notify && !!f.email.trim(),
      },
    });
  };
  const bad = (field: string) => (error?.field === field ? ' is-bad' : '');
  const busy = save.isPending || mkOrg.isPending;
  const roleOptions: SelectOption[] = roles.filter((r) => r.assignable || r.key === f.role).map((r) => ({ value: r.key, label: r.label, group: r.flux ? t('Staff roles') : t('Other roles') }));
  if (user?.admin) roleOptions.unshift({ value: KEEP_ROLE, label: t('Keep current roles') });
  const orgOptions: SelectOption[] = orgs ? [{ value: '0', label: t('None') }, ...orgs.map((o) => ({ value: String(o.id), label: o.name })), { value: NEW_ORG, label: t('+ New organization…') }] : [];

  return (
    <Modal title={user ? user.name : t('Add user')} onClose={onCancel} wide>
      <form className="flxr-pform" onSubmit={(e) => void submit(e)} noValidate>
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
        <div className="flxr-prow2">
          <label className={'flxr-pf' + bad('email')}>
            <span>{t('E-mail')}</span>
            <input type="email" value={f.email} onChange={(e) => set('email', e.currentTarget.value)} />
          </label>
          {user ? (
            <label className="flxr-pf">
              <span>{t('Username')}</span>
              <input type="text" readOnly value={user.login} title={t('Usernames cannot be changed.')} />
            </label>
          ) : (
            <label className={'flxr-pf' + bad('login')}>
              <span>{t('Username')}</span>
              <input type="text" autoComplete="off" spellCheck={false} placeholder={t('Automatic')} value={f.login} onChange={(e) => set('login', e.currentTarget.value)} />
            </label>
          )}
        </div>
        <div className="flxr-prow2">
          <div className={'flxr-pf' + bad('phone')}>
            <span>{t('WhatsApp number')}</span>
            <PhoneField ref={phoneRef} value={f.phone} label={t('WhatsApp number')} country={t('Country')} />
          </div>
          <div className={'flxr-pf' + bad('role')}>
            <span>{t('Role')}</span>
            {lockedRole ? (
              <>
                <input type="text" readOnly disabled value={user?.roleNames.join(', ') || t('No role')} />
                <small className="flxr-desc">{t('You can\'t change your own role.')}</small>
              </>
            ) : (
              <>
                <Select value={f.role} onChange={(v) => set('role', v)} options={roleOptions} aria-label={t('Role')} />
                {user?.admin && f.role === KEEP_ROLE && <small className="flxr-desc">{user.roleNames.join(', ')}</small>}
                {user?.admin && f.role !== KEEP_ROLE && f.role !== 'administrator' && <small className="flxr-desc">{t('This administrator will lose administrator access.')}</small>}
              </>
            )}
          </div>
        </div>
        {staff && (
          <fieldset className="flxr-pbank">
            <legend>{t('Staff details')}</legend>
            {orgs && (
              <div className={'flxr-pf' + bad('org')}>
                <span>{t('Organization')}</span>
                <Select value={f.org} onChange={(v) => set('org', v)} options={orgOptions} aria-label={t('Organization')} />
                {f.org === NEW_ORG && <input type="text" placeholder={t('Organization name')} value={newOrg} onChange={(e) => setNewOrg(e.currentTarget.value)} />}
              </div>
            )}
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
        )}
        {!user && (
          <Check checked={f.notify && !!f.email.trim()} disabled={!f.email.trim()} onChange={(v) => set('notify', v)} note={t('Without an e-mail address the user signs in with a password reset or WhatsApp.')}>
            {t('Send the new user an e-mail about their account')}
          </Check>
        )}
        <div className="flxr-modal-actions">
          {user && (
            <a className="flxr-btn flxr-pprofile" href={user.editUrl}>
              {t('Profile')}
            </a>
          )}
          {user?.deleteUrl && (
            <a className="flxr-btn is-danger-text" href={user.deleteUrl}>
              {t('Delete')}
            </a>
          )}
          <button type="button" className="flxr-btn" onClick={onCancel}>
            {t('Cancel')}
          </button>
          <button type="submit" className="flxr-btn is-primary" disabled={busy}>
            {user ? t('Save') : t('Add user')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
