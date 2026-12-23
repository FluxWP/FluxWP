// Mailbox: received and sent email, drafts (the AI's too) and layouts. Same screen in wp-admin and the FluxWP app.
// The address keeps the place: #/inbox/12 is an email, #/drafts/5 a draft, #/layouts/new a new layout.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { ArrowLeft, Keyboard, Mail, PenLine, RefreshCw } from 'lucide-react';
import { createGraphQLClient, type FlxOperation } from '@fluxwp/graphql';
import { flxQueryKey, FlxGraphQLProvider, useFlxMutation, useFlxQuery, useFlxViewer, useGraphQL } from '@fluxwp/graphql/react';
import { FlxMailDraftCreate, FlxMailDrafts, FlxMailLayouts, FlxMailMailbox, FlxMailMailboxMark, FlxMailMailboxMessage, FlxMailMailboxStatus } from '@fluxwp/graphql/operations';
import type { FlxMailMailboxMessageQuery, FlxMailMailboxQuery, FlxMailMailboxStatusQuery } from '@fluxwp/graphql/types';
import { confirmDialog, Loading, Screen } from '@fluxwp/ui';
import { Button } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { guardNavigation } from '../leaveGuard';
import { adminHref, errorText, payloadError } from '../mail/common';
import { fmt } from '../mail/i18n';
import { useSections } from '../mail/useSections';
import { translator } from './i18n';
import { DraftList, LayoutList, MailList } from './List';
import { Message } from './Message';
import { Compose } from './Compose';
import { LayoutPane, LayoutsIntro } from './Layouts';
import { useKeys } from './useKeys';
import { useSync } from './useSync';
import { FOLDERS, isFolder, MailboxContext, plainClick, useMailbox, type Draft, type Folder, type MailboxCtx, type MailboxStatus } from './ui';
import './mailbox.css';

const SLUG = 'flxi-posta';
export type Mark = (ids: number[], field: 'READ' | 'STARRED', value: boolean, say?: boolean) => Promise<boolean>;

interface Route {
  folder: Folder;
  id: string;
  /** Start a new email to this address (old links: compose=1&to=…). Null: no. */
  compose: string | null;
}

/** The message id in the address; a damaged link keeps what it says instead of breaking the screen. */
function idOf(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function parseRoute(hash: string, start: string | undefined): Route {
  const [path = '', qs = ''] = (hash.startsWith('#/') ? hash.slice(2) : (start ?? '')).split('?');
  const [folder = '', id = ''] = path.split('/');
  if (folder === 'compose') return { folder: 'inbox', id: '', compose: new URLSearchParams(qs).get('to') ?? '' };
  return isFolder(folder) ? { folder, id: idOf(id), compose: null } : { folder: 'inbox', id: '', compose: null };
}

/** Old links carry arguments (id, taslak, view, compose, to): the same place as a hash. */
function mailboxUrl(source: URL): string | null {
  const url = new URL(source);
  if (url.searchParams.get('page') !== SLUG) return null;
  const q = url.searchParams;
  const extra = [...q.keys()].filter((k) => k !== 'page');
  if (!extra.length) return url.href;
  if (extra.some((k) => !['id', 'taslak', 'view', 'compose', 'to'].includes(k))) return null;
  const hash = q.get('taslak')
    ? '#/drafts/' + Number(q.get('taslak'))
    : q.get('id')
      ? '#/inbox/' + Number(q.get('id'))
      : q.get('compose')
        ? '#/compose?' + new URLSearchParams({ to: q.get('to') ?? '' }).toString()
        : q.get('view') === 'layouts'
          ? '#/layouts'
          : '';
  url.search = '';
  url.searchParams.set('page', SLUG);
  url.hash = url.hash || hash;
  return url.href;
}

export function MailboxScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Mailbox />
    </FlxGraphQLProvider>
  );
}

/** The number next to the Mailbox menu item, as PHP prints it on a page load. */
function showBadge(count: number) {
  const name = document.querySelector('#toplevel_page_flxi-posta .wp-menu-name');
  if (!name) return;
  let badge = name.querySelector('.awaiting-mod');
  if (!count) {
    badge?.remove();
    return;
  }
  if (!badge) {
    badge = document.createElement('span');
    badge.className = 'awaiting-mod';
    name.append(' ', badge);
  }
  badge.textContent = String(count);
}

function Mailbox() {
  const host = useHost();
  const { i18n } = useTranslation();
  const t = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const viewer = useFlxViewer();
  const wp = host.mode === 'wp';
  const root = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLElement>(null);
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash, host.startPage));
  const [toasts, setToasts] = useState<{ id: number; text: string; kind: 'ok' | 'error' }[]>([]);
  const statusQuery = useFlxQuery(FlxMailMailboxStatus, {});
  const status = statusQuery.data?.flxMailMailboxStatus;

  const toast = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((l) => [...l, { id, text, kind }]);
    window.setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 3500);
  }, []);
  const key = useCallback(<R, V>(op: FlxOperation<R, V>, vars?: V): QueryKey => flxQueryKey(scope, op, vars), [scope]);
  const setStatus = useCallback(
    (s: MailboxStatus | null | undefined) => {
      if (s) qc.setQueryData<FlxMailMailboxStatusQuery>(key(FlxMailMailboxStatus, {}), { flxMailMailboxStatus: s });
    },
    [qc, key],
  );
  const refresh = useCallback(
    (what: 'mail' | 'drafts' | 'layouts') => {
      void qc.invalidateQueries({ queryKey: what === 'mail' ? key(FlxMailMailbox) : what === 'drafts' ? key(FlxMailDrafts) : key(FlxMailLayouts) });
    },
    [qc, key],
  );
  const waiting = (status?.unread ?? 0) + (status?.review ?? 0);
  const on = status?.enabled;
  const { refreshCounts } = host;
  useEffect(() => {
    if (on === undefined) return;
    if (wp) showBadge(on ? waiting : 0);
    else refreshCounts?.();
  }, [wp, on, waiting, refreshCounts]);

  /* Moving about */
  const formDirty = useRef(false);
  const setDirty = useCallback((dirty: boolean) => {
    formDirty.current = dirty;
  }, []);
  useEffect(() => guardNavigation(() => formDirty.current), []);
  const scroll = useRef(0);
  const open = useSections({
    root,
    wp,
    start: host.startPage,
    resolve: mailboxUrl,
    show: (hash, start) => setRoute(parseRoute(hash, start)),
    load: () => false,
  });
  const move = useCallback(
    async (hash: string) => {
      if (formDirty.current && !(await confirmDialog(t('There are unsaved changes. Close anyway?')))) return;
      formDirty.current = false;
      open(hash);
    },
    [open, t],
  );
  const hashOf = (folder: Folder, id?: string | number) => '#/' + folder + (id ? '/' + encodeURIComponent(id) : '');
  const go = useCallback((folder: Folder, id?: string | number) => void move(hashOf(folder, id)), [move]);
  const href = useCallback((folder: Folder, id?: string | number) => (wp ? adminHref(host.adminUrl, SLUG) : '') + hashOf(folder, id), [wp, host.adminUrl]);

  /* Drafts the server just returned open without another read. */
  const fresh = useRef<Draft | null>(null);
  const openDraft = useCallback(
    (d: Draft) => {
      fresh.current = d;
      refresh('drafts');
      go(d.status === 'REVIEW' ? 'review' : 'drafts', d.databaseId);
    },
    [go, refresh],
  );
  const create = useFlxMutation(FlxMailDraftCreate);
  const createAsync = create.mutateAsync;
  const compose = useCallback<MailboxCtx['compose']>(
    (draft) => {
      if (formDirty.current) return void move(window.location.hash); // Asks; the person starts again after saving.
      void createAsync({ input: { draft: { layout: 'kurumsal', ...draft } } })
        .then((r) => {
          const err = payloadError(r.flxMailDraftCreate?.errors);
          if (err || !r.flxMailDraftCreate?.draft) throw new Error(err ?? t('Something went wrong.'));
          setStatus(r.flxMailDraftCreate.status);
          openDraft(r.flxMailDraftCreate.draft);
        })
        .catch((e: unknown) => toast(errorText(e, t('Something went wrong.')), 'error'));
    },
    [createAsync, move, openDraft, setStatus, t, toast],
  );
  // compose=1&to=…: one draft, and Back does not make another.
  const started = useRef(false);
  useEffect(() => {
    if (route.compose === null) {
      started.current = false;
      return;
    }
    if (started.current) return;
    started.current = true;
    const to = route.compose;
    window.history.replaceState(window.history.state, '', window.location.href.split('#')[0] + '#/inbox');
    setRoute({ folder: 'inbox', id: '', compose: null });
    compose(to ? { to } : undefined);
  }, [route.compose, compose]);

  /* Marking: shown at once, put right by the server's answer. */
  const markOn = useFlxMutation(FlxMailMailboxMark).mutateAsync;
  const mark = useCallback<Mark>(
    async (ids, field, value, say = false) => {
      const patch = <M extends { databaseId: number }>(m: M): M => (ids.includes(m.databaseId) ? { ...m, [field === 'READ' ? 'read' : 'starred']: value } : m);
      const show = () => {
        qc.setQueriesData<FlxMailMailboxQuery>({ queryKey: key(FlxMailMailbox) }, (d) => d && { flxMailMailbox: { ...d.flxMailMailbox, nodes: d.flxMailMailbox.nodes.map(patch) } });
        qc.setQueriesData<FlxMailMailboxMessageQuery>({ queryKey: key(FlxMailMailboxMessage) }, (d) =>
          d?.flxMailMailboxMessage ? { flxMailMailboxMessage: { ...d.flxMailMailboxMessage, message: patch(d.flxMailMailboxMessage.message), thread: d.flxMailMailboxMessage.thread.map(patch) } } : d,
        );
      };
      show();
      try {
        const r = (await markOn({ input: { ids, field, value } })).flxMailMailboxMark;
        const err = payloadError(r?.errors);
        if (err) throw new Error(err);
        // A list asked for before the change may arrive after it and show the old state: say it again and ask
        // anew for what is still on its way. Lists not on screen are asked for when they are next opened.
        show();
        for (const queryKey of [key(FlxMailMailbox), key(FlxMailMailboxMessage)])
          void qc.invalidateQueries({ queryKey, predicate: (q) => q.state.fetchStatus === 'fetching' || q.getObserversCount() === 0 });
        setStatus(r?.status);
        if (say) toast(t('Saved'));
        return true;
      } catch (e) {
        toast(errorText(e, t('Something went wrong.')), 'error');
        refresh('mail');
        void qc.invalidateQueries({ queryKey: key(FlxMailMailboxMessage) });
        return false;
      }
    },
    [qc, key, markOn, setStatus, refresh, toast, t],
  );

  const sync = useSync({ on: on === true, setStatus, onNew: () => refresh('mail'), onError: (text) => toast(text || t('Something went wrong.'), 'error') });

  /* Reading is its own step on a small screen: keep the list's place. */
  const reading = Boolean(route.id);
  useEffect(() => {
    if (!window.matchMedia('(max-width: 860px)').matches) {
      pane.current?.scrollTo?.({ top: 0 });
      return;
    }
    if (reading) {
      window.scrollTo?.({ top: 0 });
      pane.current?.focus({ preventScroll: true });
    } else window.scrollTo?.({ top: scroll.current });
  }, [reading, route.id]);

  const draftOpen = (route.folder === 'drafts' || route.folder === 'review') && reading;
  // Old links open every draft under Drafts: show the folder it is really in.
  const [review, setReview] = useState(0);
  const folder: Folder = route.folder === 'drafts' && reading && review === Number(route.id) ? 'review' : route.folder;
  const keys = useKeys(root, { compose: () => compose(), back: () => go(folder), reading });

  const ctx = useMemo<MailboxCtx>(
    () => ({ t, lang: i18n.language.replaceAll('_', '-'), toast, go, href, status, setStatus, refresh, openDraft, compose, setDirty }),
    [t, i18n.language, toast, go, href, status, setStatus, refresh, openDraft, compose, setDirty],
  );
  const caps = viewer.data?.flxViewer.capabilities;
  const allowed = caps ? caps.includes('flxi_manage') || caps.includes('manage_options') : undefined;
  const counts: Partial<Record<Folder, number>> = { inbox: status?.unread ?? 0, review: status?.review ?? 0, drafts: status?.drafts ?? 0 };
  const line = sync.busy ? t('Syncing…') : (status?.error ?? (status?.more ? t('Fetching older emails…') : status?.lastSyncAt ? fmt(t('Last sync: %s'), status.lastSyncAt.relative) : ''));
  const back = (
    <Button type="button" variant="ghost" size="sm" className="flxm-back" onClick={() => go(route.folder)}>
      <ArrowLeft /> {t('Back')}
    </Button>
  );
  const id = Math.max(0, Number(route.id) || 0);
  const off =
    status && !status.enabled ? (
      <p className="flxm-callout flxm-off">
        <span>
          {t('Mailbox is off or IMAP details are missing. Fill in Settings › Mailbox to see incoming email. Writing and sending drafts still works.')}{' '}
          <a href={adminHref(host.adminUrl, 'flxi-ayarlar') + '#posta'}>{t('Open settings')}</a>
        </span>
      </p>
    ) : null;

  let detail: ReactNode;
  if (route.folder === 'layouts') detail = reading ? <LayoutPane key={route.id} id={route.id} back={back} /> : <LayoutsIntro />;
  else if (!reading)
    detail = (
      <div className="flxm-empty">
        <Mail aria-hidden="true" />
        <p>{t('Select an email on the left to read it.')}</p>
      </div>
    );
  else if (draftOpen) {
    const given = fresh.current?.databaseId === id ? fresh.current : null;
    detail = <Compose key={id} id={id} fresh={given} onReview={setReview} onSent={(mailId) => go('sent', mailId || undefined)} />;
  } else detail = <Message key={id} id={id} mark={mark} back={back} />;
  useEffect(() => {
    // Used once: opening the same draft later reads it from the server.
    if (draftOpen) fresh.current = null;
  }, [draftOpen, id]);

  return (
    <MailboxContext.Provider value={ctx}>
      <Screen className="flx-reui flxm-app" width="full" icon={host.appIcon} title={t('Mailbox')} subtitle={status?.address ? t('Incoming and outgoing email for {address}, drafts and AI replies.', { address: status.address }) : t('Incoming and outgoing email, drafts and AI replies.')}>
        {allowed === undefined ? <Loading /> : null}
        {allowed === false ? <p className="flxm-items__empty">{t('You cannot open this screen.')}</p> : null}
        <div ref={root} hidden={!allowed} className={'flxm' + (reading ? ' is-reading' : '') + (draftOpen ? ' is-composing' : '') + (route.folder === 'layouts' ? ' is-layouts' : '')}>
          <aside className="flxm-side">
            <Button type="button" className="flxm-new" title={t('New email')} aria-label={t('New email')} disabled={create.isPending} onClick={() => compose()}>
              <PenLine /> <span>{t('New email')}</span>
            </Button>
            <nav className="flxm-folders" aria-label={t('Mailbox')}>
              {FOLDERS.map(({ id: f, icon: Icon, label }) => (
                <a
                  key={f}
                  href={href(f)}
                  title={label(t)}
                  className={'flxm-folder' + (folder === f ? ' is-active' : '')}
                  aria-current={folder === f ? 'page' : undefined}
                  onClick={(e) => {
                    if (!plainClick(e)) return;
                    e.preventDefault();
                    go(f);
                  }}
                >
                  <Icon aria-hidden="true" />
                  <span>{label(t)}</span>
                  {counts[f] ? <b>{counts[f]}</b> : null}
                </a>
              ))}
            </nav>
            <div className="flxm-sync">
              <Button type="button" variant="ghost" size="sm" title={t('Sync')} aria-label={t('Sync')} disabled={!on || sync.busy} onClick={sync.now}>
                <RefreshCw className={sync.busy ? 'is-turning' : ''} /> <span>{t('Sync')}</span>
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" className="flxm-keys" title={t('Keyboard shortcuts')} aria-label={t('Keyboard shortcuts')} aria-expanded={keys.help} onClick={() => keys.setHelp(!keys.help)}>
                <Keyboard />
              </Button>
              <small className={status?.error && !sync.busy ? 'flxm-err' : ''} role="status">
                {line}
              </small>
            </div>
          </aside>
          <section
            className="flxm-list"
            aria-label={FOLDERS.find((f) => f.id === folder)?.label(t)}
            onClickCapture={() => {
              scroll.current = window.scrollY;
            }}
          >
            {route.folder === 'inbox' || route.folder === 'sent' ? (
              <MailList key={route.folder} folder={route.folder} open={id} mark={mark} notice={off} />
            ) : route.folder === 'layouts' ? (
              <LayoutList open={route.id} />
            ) : (
              <DraftList folder={folder === 'review' ? 'review' : 'drafts'} open={id} />
            )}
          </section>
          <section className="flxm-pane" ref={pane} tabIndex={-1}>
            {keys.help ? <Shortcuts onClose={() => keys.setHelp(false)} /> : detail}
          </section>
        </div>
      </Screen>
      <div className="flxm-toasts">
        {toasts.map((x) => (
          <div key={x.id} role={x.kind === 'error' ? 'alert' : 'status'} className={x.kind === 'error' ? 'is-error' : ''}>
            {x.text}
          </div>
        ))}
      </div>
    </MailboxContext.Provider>
  );
}

function Shortcuts({ onClose }: { onClose: () => void }) {
  const { t } = useMailbox();
  const rows: [string, string][] = [
    ['J / K', t('Next / previous email')],
    ['R', t('Reply')],
    ['A', t('Reply all')],
    ['F', t('Forward')],
    ['S', t('Star')],
    ['M', t('Mark unread')],
    ['U', t('Back')],
    ['C', t('New email')],
    ['/', t('Search')],
    ['?', t('Keyboard shortcuts')],
  ];
  return (
    <div className="flxm-shortcuts">
      <h2>{t('Keyboard shortcuts')}</h2>
      <dl>
        {rows.map(([k, label]) => (
          <div key={k}>
            <dt>
              <kbd>{k}</kbd>
            </dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
      <Button type="button" variant="outline" size="sm" onClick={onClose}>
        {t('Close')}
      </Button>
    </div>
  );
}
