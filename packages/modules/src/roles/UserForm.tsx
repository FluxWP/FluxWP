// The one "Add user" / "Edit user" window (1.9.0): Users screen rows, its "Add user" button and WordPress's
// user-new.php (redirected here) all open it. Name, username (new users), e-mail, WhatsApp, any WordPress role the
// viewer may give, and for FluxWP roles the organization and own IBAN. A new user can get WordPress's
// "set your password" e-mail. Saves through flxRolePersonSave.
import { useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRoleOrgCreate, FlxRolePersonSave, FlxRolesScreen, FlxUsersScreen } from '@fluxwp/graphql/operations';
import type { FlxUserRowFragment } from '@fluxwp/graphql/types';
import { Check, Modal, PhoneField, Select, readPhone, type SelectOption } from '@fluxwp/ui';
import type { Translate } from './i18n';

export type UserRow = FlxUserRowFragment;
export type RoleChoice = { key: string; label: string; count: number; flux: boolean; assignable: boolean };
export type Org = { id: number; name: string };
export type Notice = { kind: 'success' | 'error'; text: string };

const NEW_ORG = '-2';

export function UserForm({
  t,
  user,
  roles,
  orgs,
  defaultRole,
  onClose,
  onNotice,
}: {
  t: Translate;
  user: UserRow | null;
  roles: RoleChoice[];
  orgs: Org[] | null;
  defaultRole: string;
  onClose: () => void;
  onNotice: (n: Notice) => void;
}) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const lockedRole = !!user && (user.admin || user.isSelf);
  const [f, setF] = useState(() => ({
    firstName: user?.firstName || (user && !user.lastName ? user.name : '') || '',
    lastName: user?.lastName ?? '',
    login: '',
    phone: user?.phone?.e164 ?? '',
    email: user?.email ?? '',
    role: user?.wpRole ?? defaultRole,
    org: String(user?.org?.id ?? 0),
    iban: user?.iban ?? '',
    ibanHolder: user?.ibanHolder ?? '',
    notify: true,
  }));
  const [newOrg, setNewOrg] = useState('');
  const phoneRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<{ text: string; field?: string | null } | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((o) => ({ ...o, [k]: v }));
  const role = roles.find((r) => r.key === f.role);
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
        role: f.role,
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
  const orgOptions: SelectOption[] = orgs ? [{ value: '0', label: t('None') }, ...orgs.map((o) => ({ value: String(o.id), label: o.name })), { value: NEW_ORG, label: t('+ New organization…') }] : [];

  return (
    <Modal title={user ? user.name : t('Add user')} onClose={onClose} wide>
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
              <input type="text" readOnly value={user?.roleNames.join(', ') || t('No role')} title={user?.isSelf ? t('You can\'t change your own role.') : t('An administrator\'s role is changed on their profile.')} />
            ) : (
              <Select value={f.role} onChange={(v) => set('role', v)} options={roleOptions} aria-label={t('Role')} />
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
          <button type="button" className="flxr-btn" onClick={onClose}>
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
