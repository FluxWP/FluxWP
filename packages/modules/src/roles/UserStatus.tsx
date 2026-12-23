// Account status and activity (1.11.0). An inactive account keeps its data but has no access at all (sign-in, app,
// API, WhatsApp assistant); it can be made active again. Used by the Users screen (column, filter, bulk action)
// and the user window (status line, Make inactive / Make active). The activity list is on the profile page (Activity tab).
import { useState, type ReactNode } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRolesScreen, FlxUserActivity, FlxUsersScreen, FlxUsersSetActive } from '@fluxwp/graphql/operations';
import { Badge, Button } from '@fluxwp/ui/reui';
import { ConfirmDialog, type PanelConfirm } from '../panelParts';
import type { Translate } from './i18n';
import type { Notice, UserRow } from './UserForm';

/** Date and time in the viewer's language; '' for none. */
export function when(iso: string | null | undefined, lang: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}

/** "3 hours ago" style; falls back to the date after a week. */
export function ago(iso: string | null | undefined, lang: string): string {
  if (!iso) return '';
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  if (Number.isNaN(s)) return '';
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const a = Math.abs(s);
  if (a < 60) return rtf.format(Math.round(s), 'second');
  if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  if (a < 7 * 86400) return rtf.format(Math.round(s / 86400), 'day');
  return new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(iso));
}

export function StatusBadge({ t, active }: { t: Translate; active: boolean }) {
  return <Badge variant={active ? 'success-light' : 'warning-light'}>{active ? t('Active') : t('Inactive')}</Badge>;
}

/**
 * Make accounts active or inactive; making inactive asks first (`dialog` goes into the screen). Refreshes the Users screen.
 */
export function useSetActive(t: Translate, onNotice: (n: Notice) => void, onDone?: () => void) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const [ask, setAsk] = useState<PanelConfirm | null>(null);
  const m = useFlxMutation(FlxUsersSetActive, {
    onSuccess: (r, v) => {
      const p = r.flxUsersSetActive;
      if (!p || p.errors.length) return onNotice({ kind: 'error', text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      const active = v.input.active;
      const text = (active ? t('Made active: %s users.', p.changed) : t('Made inactive: %s users. Their sessions ended.', p.changed)) + (p.skipped.length ? ' ' + t('Left as they were: %s', p.skipped.join(', ')) : '');
      onNotice({ kind: p.skipped.length && !p.changed ? 'error' : 'success', text });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxUsersScreen) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxRolesScreen) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxUserActivity) });
      onDone?.();
    },
    onError: (e) => onNotice({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });
  const run = (ids: number[], active: boolean, name?: string) => {
    if (!ids.length) return;
    const apply = () => m.mutate({ input: { ids, active } });
    if (active) return apply();
    setAsk({
      title: name ? t('Make %s inactive?', name) : t('Make %s users inactive?', ids.length),
      text: t('They will be signed out everywhere and cannot use the site, the app or the WhatsApp assistant. Nothing is deleted; you can make them active again.'),
      action: t('Make inactive'),
      run: () => {
        setAsk(null);
        apply();
      },
    });
  };
  const dialog: ReactNode = ask && <ConfirmDialog confirm={ask} onClose={() => setAsk(null)} cancelLabel={t('Cancel')} />;
  return { run, busy: m.isPending, dialog };
}

/** Status line of the user window: badge, since when, last sign-in, and the button that changes it. */
export function UserStatusLine({ t, lang, user, onNotice, onDone }: { t: Translate; lang: string; user: UserRow; onNotice: (n: Notice) => void; onDone?: () => void }) {
  const { run, busy, dialog } = useSetActive(t, onNotice, onDone);
  return (
    <div className="flxpp-row is-between">
      <div className="flxpp-row flxpp-note">
        <StatusBadge t={t} active={user.active} />
        {!user.active && user.inactiveSince && <span>{t('since %s', when(user.inactiveSince, lang))}</span>}
        <span>
          {t('Last sign-in')}: {user.lastLogin ? <time title={when(user.lastLogin, lang)}>{ago(user.lastLogin, lang)}</time> : t('Never')}
        </span>
        {user.lastSeen && (
          <span>
            {t('Last seen')}: <time title={when(user.lastSeen, lang)}>{ago(user.lastSeen, lang)}</time>
          </span>
        )}
      </div>
      {!user.isSelf &&
        (user.statusBlock ? (
          <span className="flxpp-note">{user.statusBlock}</span>
        ) : (
          <Button type="button" size="sm" variant={user.active ? 'destructive' : 'outline'} disabled={busy} onClick={() => run([user.databaseId], !user.active, user.name)}>
            {user.active ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
            {user.active ? t('Make inactive') : t('Make active')}
          </Button>
        ))}
      {dialog}
    </div>
  );
}
