// Flux Donate › Dashboard and Donations. Same screen in wp-admin (wp-embed) and the FluxWP app; every read
// and write goes through the Flux Donate GraphQL operations (plugins/flx-donate/graphql/operations).
// The donation page (detail?id=N), donors (donors, donor?id=N) and recurring donations (subscriptions) are
// (and the donation types list and editor, types / type) here too; the other pages are still the plugin's own pages.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider } from '@fluxwp/graphql/react';
import { deferred } from '../deferred';
import { useHost } from '../host';
import { translator } from './i18n';
import { DonateCtx, type Ctx, type Notice, type Page } from './shared';
import { Dashboard } from './Dashboard';
import { Donations } from './Donations';
import { Detail } from './Detail';
import { Donors } from './Donors';
import { Donor } from './Donor';
import { Subscriptions } from './Subscriptions';
import { Types } from './Types';
import { Add } from './Add';
import { Orgs, Partner, Partners } from './Partners';
import { Track, TrackItem } from './Track';
import { Import } from './Import';
import { Reports } from './Reports';
import { Settings } from './Settings';
import { NoticeBar } from '../parts';
import './donate.css';

const TypeForm = deferred(() => import('./TypeForm').then((m) => m.TypeForm));

export function DonateScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <div className="flxpt-app flx-reui">
        <Donate />
      </div>
    </FlxGraphQLProvider>
  );
}

/**
 * host.startPage: 'dashboard', 'list[?<classic list arguments>]', 'detail?id=<donation id>',
 * 'donors[?s,kind,orderby,paged]', 'donor?id=<donor id>', 'subscriptions[?s,status,paged]' or
 * 'types[?view=archived&notice=<ok|error>:<text>]', 'type?id=<type id; 0 = new>[&notice=…]' 'add[?donor=<donor id>]', 'partners', 'settle[?kind,period,partner]' or 'partner?id=<partner id; 0 = new>', 'orgs' (Users › Organizations), 'track[?status,place,type,paid,due,s,paged]' 'item?id=<tracked item id>' 'import[?id=<import id>]', 'reports[?id,period,from,to]' 'report-edit?id=<report id; empty = new>' or 'settings?tab=<tab>[&notice=…]'.
 * The donation page takes a redirect notice too ('detail?id=N&notice=ok:<text>').
 */
function parseStart(s?: string): { page: Page; query: string } {
  const [head = '', query = ''] = (s ?? '').split('?', 2);
  const pages: Page[] = ['list', 'detail', 'donors', 'donor', 'subscriptions', 'types', 'type', 'add', 'partners', 'settle', 'partner', 'orgs', 'track', 'item', 'import', 'reports', 'report-edit', 'settings'];
  return (pages as string[]).includes(head) ? { page: head as Page, query } : { page: 'dashboard', query: '' };
}

function Donate() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t, tn } = useMemo(() => translator(i18n.language), [i18n.language]);
  const [start] = useState(() => parseStart(host.startPage));
  const [notice, setNotice] = useState<Notice | null>(null);
  const told = useCallback((n: Notice | null) => {
    setNotice(n);
    if (n) window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }, []);
  // 2.42.0: the notice of a redirect to the donation page ("Saved." after Add donation) shows once.
  useEffect(() => {
    if (start.page !== 'detail') return;
    const n = new URLSearchParams(start.query).get('notice') ?? '';
    const i = n.indexOf(':');
    if (i > 0) told({ kind: n.slice(0, i) === 'ok' ? 'ok' : 'error', text: n.slice(i + 1) });
    if (host.mode === 'wp' && typeof history !== 'undefined') {
      const u = new URL(location.href);
      if (u.searchParams.has('flxb_msg')) {
        u.searchParams.delete('flxb_msg');
        u.searchParams.delete('flxb_err');
        history.replaceState(history.state, '', u.pathname + u.search);
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // A whole address: with unsaved changes the host leaves a link to the browser, and takes a relative one for another site.
  const open = useCallback((url: string) => host.openUrl(host.mode === 'wp' ? new URL(url, location.href).href : url), [host]);
  const ctx = useMemo<Ctx>(() => ({ t, tn, lang: i18n.language, told, open }), [t, tn, i18n.language, told, open]);
  const box = <NoticeBar notice={notice && { kind: notice.kind === 'ok' ? 'ok' : 'bad', text: notice.text }} close={t('Dismiss')} onClose={() => setNotice(null)} />;
  return (
    <DonateCtx.Provider value={ctx}>
      {start.page === 'detail' ? (
        <Detail id={Number(new URLSearchParams(start.query).get('id')) || 0} notice={box} />
      ) : start.page === 'donor' ? (
        <Donor id={Number(new URLSearchParams(start.query).get('id')) || 0} notice={box} />
      ) : start.page === 'donors' ? (
        <Donors query={start.query} notice={box} />
      ) : start.page === 'subscriptions' ? (
        <Subscriptions query={start.query} notice={box} />
      ) : start.page === 'type' ? (
        <TypeForm id={Number(new URLSearchParams(start.query).get('id')) || 0} query={start.query} notice={box} />
      ) : start.page === 'partners' || start.page === 'settle' ? (
        <Partners page={start.page} query={start.query} notice={box} />
      ) : start.page === 'orgs' ? (
        <Orgs notice={box} />
      ) : start.page === 'partner' ? (
        <Partner id={Number(new URLSearchParams(start.query).get('id')) || 0} query={start.query} notice={box} />
      ) : start.page === 'track' ? (
        <Track query={start.query} notice={box} />
      ) : start.page === 'item' ? (
        <TrackItem id={Number(new URLSearchParams(start.query).get('id')) || 0} query={start.query} notice={box} />
      ) : start.page === 'reports' || start.page === 'report-edit' ? (
        <Reports page={start.page} query={start.query} notice={box} />
      ) : start.page === 'settings' ? (
        <Settings query={start.query} notice={box} />
      ) : start.page === 'import' ? (
        <Import query={start.query} notice={box} />
      ) : start.page === 'add' ? (
        <Add query={start.query} notice={box} />
      ) : start.page === 'types' ? (
        <Types query={start.query} notice={box} />
      ) : start.page === 'list' ? (
        <Donations query={start.query} notice={box} />
      ) : (
        <Dashboard notice={box} />
      )}
    </DonateCtx.Provider>
  );
}
