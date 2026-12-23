// Access settings (1.11.0): WordPress panel and app access (as the role, on, off) and password help (temporary
// password the user changes at the next sign-in, sign-in details by WhatsApp or e-mail). Used by the user window
// (Access section) and the Users screen bulk bar.
import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRolesScreen, FlxUserActivity, FlxUsersPassword, FlxUsersScreen, FlxUsersSetAccess } from '@fluxwp/graphql/operations';
import { KeyRound, Monitor, Smartphone } from 'lucide-react';
import { Check, type SelectOption } from '@fluxwp/ui';
import { Badge, Button, DialogFooter, Field, Input } from '@fluxwp/ui/reui';
import { Callout, PanelDialog, SearchSelect } from '../panelParts';
import type { Translate } from './i18n';
import { InfoGroup, InfoRow } from './InfoRow';
import type { Notice, UserRow } from './UserForm';

type Which = 'panel' | 'app';

type Access = UserRow['panelAccess'];

function useRefresh() {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  return () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxUsersScreen) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxRolesScreen) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxUserActivity) });
  };
}

/** Sets panel / app access of users; value '' = as the role. */
export function useSetAccess(t: Translate, onNotice: (n: Notice) => void, onDone?: () => void) {
  const refresh = useRefresh();
  const m = useFlxMutation(FlxUsersSetAccess, {
    onSuccess: (r) => {
      const p = r.flxUsersSetAccess;
      if (!p || p.errors.length) return onNotice({ kind: 'error', text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      onNotice({ kind: p.skipped.length && !p.changed ? 'error' : 'success', text: t('Access saved: %s users.', p.changed) + (p.skipped.length ? ' ' + t('Left as they were: %s', p.skipped.join(', ')) : '') });
      refresh();
      onDone?.();
    },
    onError: (e) => onNotice({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });
  const run = (ids: number[], which: Which, value: string) => {
    if (ids.length) m.mutate({ input: { ids, [which]: value } });
  };
  return { run, busy: m.isPending };
}

function stateLabel(t: Translate, on: boolean) {
  return on ? t('On') : t('Off');
}

/** Choices of one access select: as the role (with what the role gives), on, off. */
export function accessOptions(t: Translate, roleGives: boolean | null): SelectOption[] {
  return [
    { value: '', label: roleGives === null ? t('As the role') : t('As the role (%s)', stateLabel(t, roleGives)) },
    { value: 'on', label: t('On') },
    { value: 'off', label: t('Off') },
  ];
}

function AccessRow({ t, user, which, access, onNotice }: { t: Translate; user: UserRow; which: Which; access: Access; onNotice: (n: Notice) => void }) {
  const { run, busy } = useSetAccess(t, onNotice);
  const label = which === 'panel' ? t('WordPress panel') : t('App');
  const hint = which === 'panel' ? t('wp-admin. When off they still use their own account, the app and the WhatsApp assistant.') : t('FluxWP app on the phone and computer. Turning it off ends app sessions.');
  return (
    <InfoRow
      icon={which === 'panel' ? <Monitor aria-hidden="true" /> : <Smartphone aria-hidden="true" />}
      label={label}
      note={hint}
      action={
        access.fixed ? (
          <span className="flxpp-note">{t('Always on for administrators')}</span>
        ) : (
          <SearchSelect className="flxr-access" value={access.override} onChange={(v) => run([user.databaseId], which, v)} options={accessOptions(t, access.default)} disabled={busy || !!user.accessBlock} aria-label={label} />
        )
      }
    >
      <Badge variant={access.effective ? 'success-light' : 'secondary'}>{stateLabel(t, access.effective)}</Badge>
    </InfoRow>
  );
}

/** Access section of the user window. */
export function UserAccessSection({ t, user, onNotice }: { t: Translate; user: UserRow; onNotice: (n: Notice) => void }) {
  const [pw, setPw] = useState(false);
  return (
    <InfoGroup title={t('Access')}>
      <AccessRow t={t} user={user} which="panel" access={user.panelAccess} onNotice={onNotice} />
      <AccessRow t={t} user={user} which="app" access={user.appAccess} onNotice={onNotice} />
      <InfoRow
        icon={<KeyRound aria-hidden="true" />}
        label={t('Password')}
        action={
          !user.accessBlock && (
            <Button type="button" variant="outline" onClick={() => setPw(true)}>
              {t('Password and sign-in details')}
            </Button>
          )
        }
      >
        {user.mustChangePassword ? t('Temporary: they choose a new one at the next sign-in') : t('Set by the user')}
      </InfoRow>
      {user.accessBlock && <p className="flxpp-note">{user.accessBlock}</p>}
      {pw && <PasswordDialog t={t} ids={[user.databaseId]} name={user.name} hasPhone={!!user.phone} hasEmail={!!user.email} onClose={() => setPw(false)} onNotice={onNotice} />}
    </InfoGroup>
  );
}

/**
 * Password help for one or more users: a temporary password (any, e.g. 123456; changed at the next sign-in) and/or
 * the sign-in details by WhatsApp or e-mail; without a password a link to choose one is sent.
 */
export function PasswordDialog({ t, ids, name, hasPhone = true, hasEmail = true, onClose, onNotice, onDone }: { t: Translate; ids: number[]; name?: string; hasPhone?: boolean; hasEmail?: boolean; onClose: () => void; onNotice: (n: Notice) => void; onDone?: () => void }) {
  const refresh = useRefresh();
  const [mode, setMode] = useState<'temp' | 'link'>('temp');
  const [password, setPassword] = useState('');
  const [send, setSend] = useState<'' | 'whatsapp' | 'email'>('');
  const [error, setError] = useState('');
  const m = useFlxMutation(FlxUsersPassword, {
    onSuccess: (r) => {
      const p = r.flxUsersPassword;
      if (!p || p.errors.length) return setError(p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.'));
      if (!p.changed && p.skipped.length) return setError(p.skipped.join(' · '));
      const text = (mode === 'temp' ? t('Temporary password set: %s users. They choose their own at the next sign-in.', p.changed) : t('Sign-in details sent: %s users.', p.changed)) + (p.skipped.length ? ' ' + t('Not done: %s', p.skipped.join(' · ')) : '');
      onNotice({ kind: p.skipped.length ? 'error' : 'success', text });
      refresh();
      onDone?.();
      onClose();
    },
    onError: (e) => setError(e.message || t('The action could not be completed.')),
  });
  const sendOptions: SelectOption[] = [
    ...(mode === 'temp' ? [{ value: '', label: t('Don\'t send (I\'ll tell them)') }] : []),
    { value: 'whatsapp', label: 'WhatsApp' + (hasPhone ? '' : ' — ' + t('no number')), disabled: !hasPhone },
    { value: 'email', label: t('E-mail') + (hasEmail ? '' : ' — ' + t('no address')), disabled: !hasEmail },
  ];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setError('');
    if (mode === 'temp' && password.trim().length < 4) return setError(t('The temporary password must be at least 4 characters.'));
    if (mode === 'link' && !send) return setError(t('Choose WhatsApp or e-mail.'));
    m.mutate({ input: { ids, password: mode === 'temp' ? password.trim() : '', send } });
  };
  return (
    <PanelDialog title={name ? t('Password: %s', name) : t('Password: %s users', ids.length)} onClose={onClose}>
      <form className="flxpp-stack" onSubmit={submit} noValidate>
        <div className="flxr-choices" role="radiogroup" aria-label={t('Password')}>
          <Check radio name="flxr-pwmode" checked={mode === 'temp'} onChange={() => setMode('temp')}>
            {t('Set a temporary password')}
          </Check>
          <Check
            radio
            name="flxr-pwmode"
            checked={mode === 'link'}
            onChange={() => {
              setMode('link');
              if (!send) setSend(hasPhone ? 'whatsapp' : 'email');
            }}
          >
            {t('Send a link to choose a password')}
          </Check>
        </div>
        {mode === 'temp' && (
          <Field label={t('Temporary password')} help={t('Can be simple. At the next sign-in (site or app) they must choose their own password. Open sessions end now.')}>
            <Input type="text" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" spellCheck={false} placeholder="123456" autoFocus />
          </Field>
        )}
        <Field label={mode === 'temp' ? t('Send the sign-in details') : t('Send by')}>
          <SearchSelect value={send} onChange={(v) => setSend(v as '' | 'whatsapp' | 'email')} options={sendOptions} aria-label={t('Send by')} />
        </Field>
        {error && <Callout kind="error">{error}</Callout>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" disabled={m.isPending}>
            {mode === 'temp' ? t('Set password') : t('Send')}
          </Button>
        </DialogFooter>
      </form>
    </PanelDialog>
  );
}
