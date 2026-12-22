// Communication: Settings, Templates, Log and System. Same screen in wp-admin and the FluxWP app.
// Reads and writes go through the Flux Mail GraphQL operations. In wp-admin, Send, Queue and Blocklist are PHP
// forms the page prints hidden ("island", flux-ui.php): the screen shows the open one. Connections is React.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, useFlxQuery, useFlxViewer } from '@fluxwp/graphql/react';
import { FlxMailTemplate } from '@fluxwp/graphql/operations';
import { Loading, Screen } from '@fluxwp/ui';
import { useHost } from '../host';
import { translator } from './i18n';
import { adminHref, ISLANDS, MailContext, type MailCtx, type Page } from './common';
import { useSections } from './useSections';
import { SettingsPage } from './Settings';
import { TemplatesPage } from './Templates';
import { LogsPage } from './Logs';
import { BlocklistPage } from './Blocklist';
import { QueuePage } from './Queue';
import { SystemPage } from './System';
import { ConnectionsPage } from './Connections';
import './mail.css';
import './flxi.css';
import './reui.css';
import './delivery.css';

interface Route {
  page: Page;
  key: string | null;
  section: string;
  /** The arguments of the route (log filters, queue campaign, connection flows …). */
  q: URLSearchParams;
}
interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'error';
}

/** wp-admin page of each tab. */
const SLUGS: Record<Page, string> = {
  templates: 'flxi',
  send: 'flxi-gonder',
  queue: 'flxi-kuyruk',
  logs: 'flxi-kayitlar',
  blocklist: 'flxi-kara-liste',
  connections: 'flxi-baglantilar',
  settings: 'flxi-ayarlar',
  system: 'flxi-sistem',
};
const isPage = (v: string): v is Page => Object.prototype.hasOwnProperty.call(SLUGS, v);
/** Address arguments of old links (admin.php?page=flxi-kayitlar&status=failed). PHP starts the screen on them. */
const ARGS = ['key', 'status', 'template', 'campaign', 'type', 'channel', 's', 'edit', 'copy', 'wa_connect', 'wa_number', 'wac_setup'];

function parseRoute(hash: string, start: string | undefined): Route {
  const local = hash.startsWith('#/');
  const raw = local ? hash.slice(2) : start ?? '';
  if (raw.startsWith('edit:')) return { page: 'templates', key: raw.slice(5), section: '', q: new URLSearchParams() };
  const [path = '', qs = ''] = raw.split('?');
  if (local && !isPage(path)) return parseRoute('', start);
  const q = new URLSearchParams(qs);
  return { page: isPage(path) ? path : 'templates', key: q.get('key'), section: local ? q.get('section') ?? '' : hash.replace(/^#/, ''), q };
}

/** The real address of a Mail address: the menu page of the tab, and a hash only when the tab has arguments. */
function mailUrl(source: URL, initial: boolean): string | null {
  const url = new URL(source);
  const from = (Object.keys(SLUGS) as Page[]).find((p) => SLUGS[p] === url.searchParams.get('page'));
  if (!from) return null;
  const extra = [...url.searchParams].filter(([k]) => k !== 'page');
  if (extra.length) {
    if (!initial || extra.some(([k]) => !ARGS.includes(k))) return null;
    url.search = '';
    url.searchParams.set('page', SLUGS[from]);
    if (!url.hash) url.hash = '#/' + from + '?' + new URLSearchParams(extra).toString();
  }
  if (!url.hash) return url.href;
  // An anchor of the open page (Settings sections) is the browser's.
  if (!url.hash.startsWith('#/')) return url.searchParams.get('page') === new URL(window.location.href).searchParams.get('page') ? null : url.href;
  const [path = '', qs = ''] = url.hash.slice(2).split('?');
  if (!isPage(path)) return null;
  // Flux Speed can own the system screen: then this tab has no menu page of its own.
  if (path === 'system' && !document.querySelector('#adminmenu a[href*="page=flxi-sistem"]')) return url.href;
  url.searchParams.set('page', SLUGS[path]);
  if (!qs) url.hash = '';
  return url.href;
}

export function MailScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <div className="flx-reui flxmail">
        <Mail />
      </div>
    </FlxGraphQLProvider>
  );
}

function Mail() {
  const host = useHost();
  const { i18n } = useTranslation();
  const t = useMemo(() => translator(i18n.language), [i18n.language]);
  const viewer = useFlxViewer();
  const root = useRef<HTMLDivElement>(null);
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash, host.startPage));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const wp = host.mode === 'wp';

  const open = useSections({
    root,
    wp,
    start: host.startPage,
    resolve: mailUrl,
    show: (hash, start) => setRoute(parseRoute(hash, start)),
    load: (hash) => {
      const [path = '', qs = ''] = hash.slice(2).split('?');
      if (!isPage(path) || path === 'system') return false;
      host.openUrl(adminHref(host.adminUrl, SLUGS[path]) + (qs ? '&' + qs : ''));
      return true;
    },
  });
  const go = useCallback(
    (page: Page, query?: Record<string, string>) => {
      const slug = ISLANDS[page];
      if (slug) {
        // The island arrives with its page only.
        host.openUrl(adminHref(host.adminUrl, slug));
        return;
      }
      const qs = new URLSearchParams(Object.entries(query ?? {}).filter(([, v]) => v)).toString();
      open('#/' + page + (qs ? '?' + qs : ''));
    },
    [host, open],
  );

  const toast = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((l) => [...l, { id, text, kind }]);
    window.setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 3500);
  }, []);

  const ctx = useMemo<MailCtx>(() => ({ t, page: route.page, go, toast, adminUrl: host.adminUrl }), [t, route.page, go, toast, host.adminUrl]);
  const caps = viewer.data?.flxViewer.capabilities;
  const allowed = caps ? caps.includes('flxi_manage') || caps.includes('manage_options') : undefined;

  const nav: { page: Page; label: string }[] = [
    { page: 'templates', label: t('Emails') },
    ...(wp ? [{ page: 'send' as Page, label: t('Send') }] : []),
    { page: 'queue', label: t('Queue') },
    { page: 'logs', label: t('Log') },
    { page: 'blocklist', label: t('Blocklist') },
    { page: 'connections', label: t('Connections') },
    { page: 'settings', label: t('Settings') },
    { page: 'system', label: t('System check') },
  ];
  // Classic page heads: each tab has its own title and line.
  const HEADS: Record<Page, [string, string]> = {
    templates: [t('Emails'), t('All emails sent by the site. You can turn them on or off, edit their content, and choose who they are sent from.')],
    send: [t('Send'), t('Send an email, WhatsApp or SMS message to one person or a list using the branded template. Bulk sends are processed in the background, one after another.')],
    queue: [t('Delivery queue'), t('Live email, WhatsApp and SMS progress. Acceptance by a provider is not proof of delivery.')],
    logs: [t('Log'), t('Every email, WhatsApp and SMS message sent from the site. Click a row to see its content.')],
    blocklist: [
      t('Blocklist'),
      t(
        'People who asked not to be messaged. Blocked: nothing is sent on any channel. No promotions: they replied STOP, so only promotional messages stop on that channel; information messages and chats they start still go through.',
      ),
    ],
    connections: [t('Connections'), t('WhatsApp and SMS accounts in one place. Flux Certificates, Flux Chat and other plugins use these connections. Email settings are on the Settings tab.')],
    settings: [t('Settings'), t('Sender name and addresses, sending method, and email appearance.')],
    system: [t('System check'), t('Rows related to email, WhatsApp and SMS. Checks for all plugins are on the system screen.')],
  };
  const head: [string, ReactNode] = [...(HEADS[route.page] ?? HEADS.templates)];
  // The template editor shows the email's name with a way back, as the classic page did.
  const tpl = useFlxQuery(FlxMailTemplate, { key: route.key ?? '' }, { enabled: route.page === 'templates' && !!route.key && allowed === true });
  const editing = route.page === 'templates' && route.key ? tpl.data?.flxMailTemplate : undefined;
  if (editing) {
    const all = adminHref(host.adminUrl, 'flxi');
    head[0] = editing.label;
    head[1] = (
      <>
        <a
          href={all}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey) return;
            e.preventDefault();
            go('templates');
          }}
        >
          ← {t('All emails')}
        </a>
        {editing.group ? ' · ' + editing.group : ''}
      </>
    );
  }
  const island = ISLANDS[route.page];
  // Opened in place from another screen: the island is not on this page, load it.
  useEffect(() => {
    if (island && wp && !document.querySelector(`[data-flxi-island="${route.page}"]`)) location.assign(adminHref(host.adminUrl, island));
  }, [island, wp, route.page, host.adminUrl]);

  return (
    <MailContext.Provider value={ctx}>
      <Screen<Page> className="flxmail-app flxi-wrap" width="wide" icon={host.appIcon} title={head[0]} subtitle={head[1]} tabs={nav.map((n) => ({ id: n.page, label: n.label }))} tab={route.page} onTab={(p) => go(p)}>
        {island ? (
          <IslandNode id={route.page} />
        ) : (
          <>
            {allowed === undefined ? <Loading /> : null}
            {allowed === false ? <p className="flxmail-empty">{t('You cannot open this screen.')}</p> : null}
            {allowed ? (
              <>
                {route.page === 'templates' ? <TemplatesPage editKey={route.key} onEdit={(key) => go('templates', key ? { key } : undefined)} /> : null}
                {route.page === 'logs' ? <LogsPage initialStatus={route.q.get('status') ?? ''} initialTemplate={route.q.get('template') ?? ''} initialCampaign={route.q.get('campaign') ?? ''} /> : null}
                {route.page === 'queue' ? <QueuePage campaign={Math.max(0, Number(route.q.get('campaign')) || 0)} /> : null}
                {route.page === 'blocklist' ? <BlocklistPage type={route.q.get('type') ?? ''} channel={route.q.get('channel') ?? ''} search={route.q.get('s') ?? ''} /> : null}
                {route.page === 'settings' ? <SettingsPage section={route.section} /> : null}
                {route.page === 'connections' ? <ConnectionsPage qs={route.q.toString()} /> : null}
                {route.page === 'system' ? <SystemPage /> : null}
              </>
            ) : null}
          </>
        )}
      </Screen>
      <div ref={root} className="flxmail-toasts">
        {toasts.map((x) => (
          <div key={x.id} role={x.kind === 'error' ? 'alert' : 'status'} className={'flxmail-toast' + (x.kind === 'error' ? ' is-error' : '')}>
            {x.text}
          </div>
        ))}
      </div>
    </MailContext.Provider>
  );
}

// Keep the WordPress form nodes, names and handlers. Copy only presentation
// from the registry controls rendered by wp-embed/scripts/mail-controls.tsx.
function applyIslandControls(root: HTMLElement) {
  const controls = document.querySelector<HTMLTemplateElement>('#flxi-controls')?.content;
  if (!controls) return;
  const fields = [
    ['.button.button-primary', '[data-variant="default"]'],
    ['.button', '[data-variant="outline"]'],
    ['button.flxi-chip', '[data-variant="ghost"]'],
    ['input:is([type="text"], [type="tel"], [type="email"], [type="search"], [type="url"], [type="datetime-local"])', 'input'],
    ['textarea', 'textarea'], ['label.flxi-field', 'label'], ['select', 'select'],
    ...['table', 'thead', 'tbody', 'tr', 'th', 'td'].map(tag => [tag === 'table' ? 'table.flxi-table' : '.flxi-table ' + tag, tag] as const),
  ] as const;
  for (const [selector, template] of fields) {
    const source = controls.querySelector(template);
    if (!source) continue;
    for (const node of root.querySelectorAll(selector)) {
      if (node.hasAttribute('data-slot') || node.closest('.wp-editor-wrap, .mce-container, .media-modal')) continue;
      node.classList.add(...source.classList);
      for (const attr of source.attributes) {
        if (attr.name.startsWith('data-') && !node.hasAttribute(attr.name)) node.setAttribute(attr.name, attr.value);
      }
      if (template === 'select' && source.parentElement) {
        const wrapper = source.parentElement.cloneNode(true) as HTMLElement;
        node.replaceWith(wrapper);
        wrapper.querySelector('select')!.replaceWith(node);
      }
    }
  }
}

/** Moves the page's hidden island (flux-ui.php) into the screen while it is open. */
function IslandNode({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>(`[data-flxi-island="${CSS.escape(id)}"]`);
    const home = el?.parentElement ?? null;
    const box = ref.current;
    if (!el || !box) return;
    applyIslandControls(el);
    box.appendChild(el);
    // TinyMCE started while the island was hidden and kept its 100px minimum: give it the height of its textarea rows.
    const fit = () =>
      el.querySelectorAll<HTMLTextAreaElement>('textarea.wp-editor-area').forEach((ta) => {
        const frame = el.querySelector<HTMLIFrameElement>('#' + CSS.escape(ta.id) + '_ifr');
        const want = Math.round((ta.rows || 10) * 19.5 + 14);
        if (frame && frame.offsetHeight < want) frame.style.height = want + 'px';
      });
    fit();
    const late = window.setTimeout(fit, 400);
    return () => {
      window.clearTimeout(late);
      if (home && el.parentElement === box) home.appendChild(el);
    };
  }, [id]);
  return <div ref={ref} className="flxmail-islandslot" />;
}
