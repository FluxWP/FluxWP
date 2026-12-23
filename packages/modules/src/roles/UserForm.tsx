// The one "Add user" / "Edit user" window (1.9.0): Users screen rows, its "Add user" button and WordPress's
// user-new.php (redirected here) all open it. Name, username (new users), e-mail, WhatsApp, any WordPress role the
// viewer may give, and for FluxWP roles the organization and own IBAN. A new user can get WordPress's
// "set your password" e-mail. Saves through flxRolePersonSave. 1.11.0: the read-only view shows the account status
// (Make inactive / Make active, last sign-in) and an Activity tab.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Building2, CreditCard, Landmark, Mail, Phone, User } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRoleOrgCreate, FlxRolePersonSave, FlxRolesScreen, FlxUsersScreen } from '@fluxwp/graphql/operations';
import type { FlxUserRowFragment } from '@fluxwp/graphql/types';
import { useTranslation } from 'react-i18next';
import { Avatar, Check, PhoneField, readPhone, type SelectOption } from '@fluxwp/ui';
import { Badge, Button, DialogFooter, Field, Input } from '@fluxwp/ui/reui';
import { Callout, NoticeBar, PanelDialog, SearchSelect } from '../panelParts';
import { CopyButton } from './CopyButton';
import type { Translate } from './i18n';
import { InfoGroup, InfoRow } from './InfoRow';
import { UserStatusLine } from './UserStatus';
import { UserAccessSection } from './UserAccess';

export type UserRow = FlxUserRowFragment;
export type RoleChoice = { key: string; label: string; count: number; flux: boolean; assignable: boolean };
export type Org = { id: number; name: string };
export type Notice = { kind: 'success' | 'error'; text: string };

const NEW_ORG = '-2';
const KEEP_ROLE = '-keep-role-';
/** Fields whose error is shown under them; any other error is shown on top of the form. */
const FIELDS = ['firstName', 'lastName', 'email', 'phone'];
const STAFF_FIELDS = ['org', 'iban', 'ibanHolder'];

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

function UserView({ t, user, roles, onClose, onEdit, onNotice }: FormProps & { user: UserRow; onEdit: () => void }) {
  const { i18n } = useTranslation();
  // The page behind the window is covered: what happened is told here too.
  const [note, setNote] = useState<Notice | null>(null);
  const tell = (n: Notice) => {
    setNote(n);
    onNotice(n);
  };
  const role = roles.find((r) => r.key === user.wpRole);
  const staff = !!role?.flux || !!user.org || !!user.iban;
  const phoneText = user.phone ? user.phone.display || user.phone.e164 || '' : '';
  return (
    <PanelDialog title={user.name} wide className="flxr-view" onClose={onClose}>
      <div className="flxr-head">
        <Avatar name={user.name} size={48} />
        <div className="flxpp-row">
          <span className="flxpp-note">@{user.login}</span>
          <Badge variant="secondary">{user.roleNames.join(', ') || t('No role')}</Badge>
          {user.isSelf && <Badge variant="outline">{t('You')}</Badge>}
        </div>
      </div>
      <UserStatusLine t={t} lang={i18n.language} user={user} onNotice={tell} onDone={onClose} />
      <NoticeBar notice={note} onClose={() => setNote(null)} closeLabel={t('Close')} />
      <div className="flxr-scroll" tabIndex={0} role="group" aria-label={user.name}>
        <InfoGroup title={t('Contact')}>
          <InfoRow icon={<Mail aria-hidden="true" />} label={t('E-mail')} action={user.email ? <CopyButton t={t} text={user.email} label={t('E-mail')} /> : null}>
            {user.email ? <a href={'mailto:' + user.email}>{user.email}</a> : null}
          </InfoRow>
          <InfoRow icon={<Phone aria-hidden="true" />} label={t('WhatsApp number')} action={phoneText ? <CopyButton t={t} text={phoneText} label={t('WhatsApp number')} /> : null}>
            {user.phone ? (
              <a href={'https://wa.me/' + (user.phone.e164 ?? '').replace(/\D+/g, '')} target="_blank" rel="noreferrer">
                {phoneText}
              </a>
            ) : null}
          </InfoRow>
          <InfoRow icon={<User aria-hidden="true" />} label={t('Username')}>
            {user.login}
          </InfoRow>
        </InfoGroup>
        {staff && (
          <InfoGroup title={t('Organization and payment')}>
            <InfoRow icon={<Building2 aria-hidden="true" />} label={t('Organization')}>
              {user.org?.name}
            </InfoRow>
            <InfoRow icon={<Landmark aria-hidden="true" />} label="IBAN" action={user.iban ? <CopyButton t={t} text={user.iban} label="IBAN" /> : null}>
              {user.iban}
            </InfoRow>
            <InfoRow icon={<CreditCard aria-hidden="true" />} label={t('Account holder')}>
              {user.ibanHolder}
            </InfoRow>
          </InfoGroup>
        )}
        <UserAccessSection t={t} user={user} onNotice={tell} />
      </div>
      <DialogFooter className="flxr-foot">
        <ProfileLinks t={t} user={user} activity />
        <Button type="button" variant="outline" onClick={onClose}>
          {t('Close')}
        </Button>
        <Button type="button" onClick={onEdit} autoFocus>
          {t('Edit')}
        </Button>
      </DialogFooter>
    </PanelDialog>
  );
}

/** Links to WordPress's own pages about the user, at the start of the window's buttons. */
function ProfileLinks({ t, user, activity }: { t: Translate; user: UserRow; activity?: boolean }) {
  return (
    <div className="flxpp-row is-links">
      <Button asChild variant="outline">
        <a href={user.editUrl}>{t('Profile')}</a>
      </Button>
      {activity && (
        <Button asChild variant="outline">
          <a href={user.editUrl + '#activity'} title={t('Account status, sign-ins and everything the user did, on the profile page.')}>
            {t('Activity')}
          </a>
        </Button>
      )}
      {user.deleteUrl && (
        <Button asChild variant="destructive">
          <a href={user.deleteUrl}>{t('Delete')}</a>
        </Button>
      )}
    </div>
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
  const formRef = useRef<HTMLFormElement>(null);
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
  const fields = [...FIELDS, ...(staff ? STAFF_FIELDS : []), ...(lockedRole ? [] : ['role']), ...(user ? [] : ['login'])];
  const errorOf = (field: string) => (error?.field === field ? error.text : undefined);
  // The field with the error comes into view and takes the focus.
  useEffect(() => {
    if (error?.field) formRef.current?.querySelector<HTMLElement>('[data-invalid] :is(input,select):not([type=hidden])')?.focus();
  }, [error]);
  const busy = save.isPending || mkOrg.isPending;
  const roleOptions: SelectOption[] = roles.filter((r) => r.assignable || r.key === f.role).map((r) => ({ value: r.key, label: r.label, group: r.flux ? t('Staff roles') : t('Other roles') }));
  if (user?.admin) roleOptions.unshift({ value: KEEP_ROLE, label: t('Keep current roles') });
  const orgOptions: SelectOption[] = orgs ? [{ value: '0', label: t('None') }, ...orgs.map((o) => ({ value: String(o.id), label: o.name })), { value: NEW_ORG, label: t('+ New organization…') }] : [];

  return (
    <PanelDialog title={user ? user.name : t('Add user')} wide onClose={onCancel}>
      <form ref={formRef} className="flxpp-stack" onSubmit={(e) => void submit(e)} noValidate>
        {error && !fields.includes(error.field ?? '') && <Callout kind="error">{error.text}</Callout>}
        <div className="flxr-two">
          <Field label={t('First name')} required error={errorOf('firstName')}>
            <Input type="text" autoFocus value={f.firstName} onChange={(e) => set('firstName', e.currentTarget.value)} />
          </Field>
          <Field label={t('Last name')} error={errorOf('lastName')}>
            <Input type="text" value={f.lastName} onChange={(e) => set('lastName', e.currentTarget.value)} />
          </Field>
          <Field label={t('E-mail')} error={errorOf('email')}>
            <Input type="email" value={f.email} onChange={(e) => set('email', e.currentTarget.value)} />
          </Field>
          {user ? (
            <Field label={t('Username')}>
              <Input type="text" readOnly value={user.login} title={t('Usernames cannot be changed.')} />
            </Field>
          ) : (
            <Field label={t('Username')} error={errorOf('login')}>
              <Input type="text" autoComplete="off" spellCheck={false} placeholder={t('Automatic')} value={f.login} onChange={(e) => set('login', e.currentTarget.value)} />
            </Field>
          )}
          <Field label={t('WhatsApp number')} error={errorOf('phone')} className="flxr-phone">
            <PhoneField ref={phoneRef} value={f.phone} label={t('WhatsApp number')} country={t('Country')} />
          </Field>
          {lockedRole ? (
            <Field label={t('Role')} help={t('You can\'t change your own role.')}>
              <Input type="text" readOnly disabled value={user?.roleNames.join(', ') || t('No role')} />
            </Field>
          ) : (
            <Field
              label={t('Role')}
              error={errorOf('role')}
              help={user?.admin ? (f.role === KEEP_ROLE ? user.roleNames.join(', ') : f.role !== 'administrator' ? t('This administrator will lose administrator access.') : undefined) : undefined}
            >
              <SearchSelect value={f.role} onChange={(v) => set('role', v)} options={roleOptions} aria-label={t('Role')} />
            </Field>
          )}
        </div>
        {staff && (
          <section className="flxr-group">
            <h3 className="flxpp-sub">{t('Staff details')}</h3>
            {orgs && (
              <Field label={t('Organization')} error={errorOf('org')} group>
                <SearchSelect value={f.org} onChange={(v) => set('org', v)} options={orgOptions} aria-label={t('Organization')} />
                {f.org === NEW_ORG && <Input type="text" aria-label={t('Organization name')} placeholder={t('Organization name')} value={newOrg} onChange={(e) => setNewOrg(e.currentTarget.value)} />}
              </Field>
            )}
            <p className="flxpp-note">{t('Sent under the payment link of the donations this person opens, so they can also be paid by bank transfer to the account they use.')}</p>
            <div className="flxr-two">
              <Field label="IBAN" error={errorOf('iban')}>
                <Input type="text" autoComplete="off" spellCheck={false} placeholder="TR00 0000 0000 0000 0000 0000 00" value={f.iban} onChange={(e) => set('iban', e.currentTarget.value.toUpperCase())} />
              </Field>
              <Field label={t('Account holder')} error={errorOf('ibanHolder')}>
                <Input type="text" placeholder={t('e.g. the association\'s name')} value={f.ibanHolder} onChange={(e) => set('ibanHolder', e.currentTarget.value)} />
              </Field>
            </div>
          </section>
        )}
        {!user && (
          <Check checked={f.notify && !!f.email.trim()} disabled={!f.email.trim()} onChange={(v) => set('notify', v)} note={t('Without an e-mail address the user signs in with a password reset or WhatsApp.')}>
            {t('Send the new user an e-mail about their account')}
          </Check>
        )}
        <DialogFooter className="flxr-foot">
          {user && <ProfileLinks t={t} user={user} />}
          <Button type="button" variant="outline" onClick={onCancel}>
            {t('Cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {user ? t('Save') : t('Add user')}
          </Button>
        </DialogFooter>
      </form>
    </PanelDialog>
  );
}
