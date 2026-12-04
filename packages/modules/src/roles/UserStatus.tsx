// Account status and activity (1.10.0). An inactive account keeps its data but has no access at all (sign-in, app,
// API, WhatsApp assistant); it can be made active again. Used by the Users screen (column, filter, bulk action)
// and the user window (status line, Make inactive / Make active, Activity tab).
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRolesScreen, FlxUserActivity, FlxUsersScreen, FlxUsersSetActive } from '@fluxwp/graphql/operations';
import { Empty, Icon, Loading, confirmDialog } from '@fluxwp/ui';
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
  return active ? <span className="flxr-badge is-ok flxr-status">{t('Active')}</span> : <span className="flxr-badge is-warn flxr-status">{t('Inactive')}</span>;
}

/**
 * Make accounts active or inactive, after the shared confirmation when making inactive. Refreshes the Users screen.
 */
export function useSetActive(t: Translate, onNotice: (n: Notice) => void, onDone?: () => void) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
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
  const run = async (ids: number[], active: boolean, name?: string) => {
    if (!ids.length) return;
    if (!active) {
      const msg =
        (name ? t('Make %s inactive?', name) : t('Make %s users inactive?', ids.length)) +
        ' ' +
        t('They will be signed out everywhere and cannot use the site, the app or the WhatsApp assistant. Nothing is deleted; you can make them active again.');
      if (!(await confirmDialog(msg, true))) return;
    }
    m.mutate({ input: { ids, active } });
  };
  return { run, busy: m.isPending };
}

/** Status line of the user window: badge, since when, last sign-in, and the button that changes it. */
export function UserStatusLine({ t, lang, user, onNotice, onDone }: { t: Translate; lang: string; user: UserRow; onNotice: (n: Notice) => void; onDone?: () => void }) {
  const { run, busy } = useSetActive(t, onNotice, onDone);
  return (
    <div className={'flxr-ustatus' + (user.active ? '' : ' is-off')}>
      <div className="flxr-ustatus__info">
        <StatusBadge t={t} active={user.active} />
        {!user.active && user.inactiveSince && <span className="flxr-muted">{t('since %s', when(user.inactiveSince, lang))}</span>}
        <span className="flxr-muted">
          {t('Last sign-in')}: {user.lastLogin ? <time title={when(user.lastLogin, lang)}>{ago(user.lastLogin, lang)}</time> : t('Never')}
        </span>
        {user.lastSeen && (
          <span className="flxr-muted">
            {t('Last seen')}: <time title={when(user.lastSeen, lang)}>{ago(user.lastSeen, lang)}</time>
          </span>
        )}
      </div>
      {!user.isSelf &&
        (user.statusBlock ? (
          <span className="flxr-muted flxr-ustatus__why">{user.statusBlock}</span>
        ) : (
          <button type="button" className={'flxr-btn' + (user.active ? ' is-danger-text' : '')} disabled={busy} onClick={() => void run([user.databaseId], !user.active, user.name)}>
            <Icon name={user.active ? 'lock' : 'unlock'} size={15} /> {user.active ? t('Make inactive') : t('Make active')}
          </button>
        ))}
    </div>
  );
}

const SOURCE_ICON: Record<string, string> = { app: 'smartphone', whatsapp: 'whatsapp', api: 'code-standards', cli: 'code-standards', cron: 'clock', web: 'desktop' };

/** Activity tab of the user window: what the user did, newest first, 30 at a time. */
export function UserActivity({ t, lang, userId }: { t: Translate; lang: string; userId: number }) {
  const [pages, setPages] = useState<(string | null)[]>([null]);
  return (
    <div className="flxr-activity">
      {pages.map((after, i) => (
        <ActivityPage key={after ?? 'first'} t={t} lang={lang} userId={userId} after={after} last={i === pages.length - 1} onMore={(c) => setPages((p) => [...p, c])} />
      ))}
    </div>
  );
}

function ActivityPage({ t, lang, userId, after, last, onMore }: { t: Translate; lang: string; userId: number; after: string | null; last: boolean; onMore: (cursor: string) => void }) {
  const q = useFlxQuery(FlxUserActivity, { userId, first: 30, after });
  if (!q.data) return q.isError ? <div className="flxr-notice is-error">{q.error?.message || t('The action could not be completed.')}</div> : <Loading />;
  const c = q.data.flxUserActivity;
  if (!c.nodes.length && !after) return <Empty icon={<Icon name="clock" size={26} />} title={t('Nothing recorded yet.')} />;
  return (
    <>
      <ol className="flxr-alist">
        {c.nodes.map((a) => (
          <li key={a.id}>
            <time dateTime={a.at} title={when(a.at, lang)}>
              {when(a.at, lang)}
            </time>
            <span className="flxr-alist__what">
              <strong>{a.label}</strong>
              {a.title && (
                <>
                  {': '}
                  {a.url ? <a href={a.url}>{a.title}</a> : <span>{a.title}</span>}
                </>
              )}
            </span>
            <span className="flxr-alist__src flxr-muted" title={a.ip ?? undefined}>
              {SOURCE_ICON[a.source] && <Icon name={SOURCE_ICON[a.source]!} size={13} />} {sourceLabel(t, a.source)}
            </span>
          </li>
        ))}
      </ol>
      {last && c.pageInfo.hasNextPage && c.pageInfo.endCursor && (
        <button type="button" className="flxr-btn flxr-alist__more" onClick={() => onMore(c.pageInfo.endCursor!)}>
          {t('Show more')}
        </button>
      )}
    </>
  );
}

function sourceLabel(t: Translate, s: string): string {
  switch (s) {
    case 'app':
      return t('App');
    case 'whatsapp':
      return 'WhatsApp';
    case 'api':
      return 'API';
    case 'cli':
      return 'WP-CLI';
    case 'cron':
      return t('Automatic');
    default:
      return t('Web');
  }
}
