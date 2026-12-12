// Flux CRM › the whole CRM (overview, contacts, contact card, segments, journeys, events, duplicates, settings).
// Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write goes through the Flux CRM
// GraphQL operations (plugins/flx-crm/graphql/operations).
import { CalendarDays, LayoutDashboard, Route as JourneyIcon, Settings2, Tags, Users } from 'lucide-react';
import { Alert, Button } from '@fluxwp/ui/reui';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmShell } from '@fluxwp/graphql/operations';
import { Loading, Screen } from '@fluxwp/ui';
import { useHost } from '../host';
import { translator } from './i18n';
import { CrmCtx, Ic, crmPage, useRoute, type Crm, type Notice } from './ui';
import { Overview } from './Overview';
import { Contacts } from './Contacts';
import { ContactCard, ContactNew } from './ContactCard';
import { Duplicates } from './Duplicates';
import { Segments } from './Segments';
import { Journeys } from './Journeys';
import { Settings } from './Settings';
import { Events } from './Events';
import './crm.css';
import './reui.css';

const START: Record<string, string> = { dashboard: 'overview', overview: 'overview', contacts: 'contacts', segments: 'segments', journeys: 'journeys', events: 'events', settings: 'settings' };

export function CrmScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Crm />
    </FlxGraphQLProvider>
  );
}

function Crm() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t, tn } = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxCrmShell, {}, { staleTime: 60_000 });
  const [actionsEl, setActionsEl] = useState<HTMLDivElement | null>(null);
  const [route, go] = useRoute(START[host.startPage ?? ''] ?? (host.startPage || 'overview'), host.mode, actionsEl);
  const active = route.name === 'contact' || route.name === 'duplicates' ? 'contacts' : route.name === 'event' ? 'events' : route.name;
  const headKey = [route.name, route.id, route.q.get('sid')].join('/');

  const [notice, setNotice] = useState<Notice>(null);
  const [header, setHeader] = useState<{ key: string; title: string; lead?: string; back?: { to: string; label: string } } | null>(null);

  // A new tab may still be waiting for its data. Don't keep the previous page's title or back action.
  const head = header?.key === headKey ? header : null;
  const setHead = useCallback<NonNullable<Crm['setHead']>>(h => setHeader({ key: headKey, ...h }), [headKey]);
  const tell = useCallback((kind: 'ok' | 'bad', text: string) => {
    setNotice({ kind, text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }, []);
  const fail = useCallback((e: unknown) => tell('bad', e instanceof Error && e.message ? e.message : t('The action could not be completed.')), [tell, t]);
  const reloadShell = useCallback(() => void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCrmShell) }), [qc, scope]);

  const crm = useMemo<Crm | null>(() => {
    if (!q.data) return null;
    const cur = q.data.flxCrmMeta.currency;
    const nf = new Intl.NumberFormat(i18n.language);
    const short = (n: number) => {
      try {
        return new Intl.NumberFormat(i18n.language, { style: 'currency', currency: cur, notation: 'compact', maximumFractionDigits: 1 }).format(n);
      } catch {
        return nf.format(n);
      }
    };
    return { t, tn, lang: i18n.language, shell: q.data, can: q.data.flxCrmMeta.canWrite, tell, fail, reloadShell, short, num: (n) => nf.format(n), adminUrl: host.adminUrl, setHead, actionsEl };
  }, [q.data, t, tn, i18n.language, tell, fail, reloadShell, host.adminUrl, actionsEl, setHead]);

  if (q.isLoading) return <Loading />;
  if (q.isError || !crm) return <div className="flxcrm-app flx-reui"><Alert variant="destructive" className="flxcrm-notice is-bad">{q.error?.message || t('The action could not be completed.')}</Alert></div>;

  const nav = host.mode === 'wp' && host.adminUrl ? window as Window & {
    FlxScreens?: { prefetch?: (url: string) => void };
    FlxScreensConfig?: { routes?: Record<string, unknown> };
    wp?: { media?: unknown };
  } : null;
  const routes = nav?.FlxScreensConfig?.routes;
  const settingsAllowed = crm.can && (!routes || !!routes[crmPage('settings')]);
  const tabs = [
    { id: 'overview', label: t('Overview'), icon: <LayoutDashboard aria-hidden="true" /> },
    { id: 'contacts', label: t('Contacts'), icon: <Users aria-hidden="true" /> },
    { id: 'segments', label: t('Segments'), icon: <Tags aria-hidden="true" /> },
    { id: 'events', label: t('Events'), icon: <CalendarDays aria-hidden="true" /> },
    { id: 'journeys', label: t('Journeys'), icon: <JourneyIcon aria-hidden="true" /> },
    { id: 'settings', label: t('Settings'), icon: <Settings2 aria-hidden="true" />, hidden: !settingsAllowed },
  ];
  const section = tabs.find(item => item.id === active && !item.hidden);
  const urlFor = (id: string) => host.adminUrl + 'admin.php?page=' + crmPage(id);
  const change = (id: string) => {
    // Only the WordPress page that enqueued the media picker can edit event attachments.
    if (nav && id === 'events' && !nav.wp?.media) host.openUrl(urlFor(id));
    else go(id);
  };
  let body;
  switch (route.name) {
    case 'contacts':
      body = route.id === 'new' ? <ContactNew go={go} /> : <Contacts route={route} go={go} />;
      break;
    case 'contact':
      body = <ContactCard key={route.id} id={route.id} go={go} />;
      break;
    case 'duplicates':
      body = <Duplicates go={go} />;
      break;
    case 'segments':
      body = <Segments route={route} go={go} />;
      break;
    case 'journeys':
      body = <Journeys route={route} go={go} />;
      break;
    case 'events':
    case 'event':
      body = <Events route={route} go={go} />;
      break;
    case 'settings':
      body = settingsAllowed ? <Settings /> : <Alert variant="destructive">{t('You are not allowed to do this.')}</Alert>;
      break;
    default:
      body = <Overview go={go} />;
  }

  const box = notice ? (
    <Alert variant={notice.kind === 'bad' ? 'destructive' : 'success'} className={'flxcrm-notice is-' + notice.kind} role={notice.kind === 'bad' ? 'alert' : 'status'}>
      <Ic n={notice.kind === 'ok' ? 'check' : 'alert'} />
      <span style={{ flex: 1 }}>{notice.text}</span>
      <Button variant="ghost" size="icon-sm" type="button" aria-label={t('Close')} onClick={() => setNotice(null)}>
        ×
      </Button>
    </Alert>
  ) : null;
  return (
    <CrmCtx.Provider value={crm}>
      <Screen<string>
        className={'flxcrm-app flx-reui' + (route.name === 'contact' ? ' is-bare' : '')}
        width="wide"
        icon={host.appIcon}
        backButton={head?.back ? { label: head.back.label, href: '#/' + head.back.to, onClick: () => go(head.back!.to) } : undefined}
        title={head?.title ?? section?.label ?? t('CRM')}
        subtitle={head?.lead}
        actions={<div ref={setActionsEl} className="flxcrm-head__actions" />}
        notice={box}
        sections={{
          label: t('CRM'),
          items: tabs,
          current: section?.id ?? 'overview',
          onChange: change,
          onReselect: id => { if (route.id || id !== route.name) change(id); },
          onIntent: id => nav?.FlxScreens?.prefetch?.(urlFor(id)),
        }}
      >
        {body}
      </Screen>
    </CrmCtx.Provider>
  );
}
