// Flux CRM › the whole CRM (overview, contacts, contact card, segments, journeys, events, duplicates, settings).
// Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write goes through the Flux CRM
// GraphQL operations (plugins/flx-crm/graphql/operations).
import { CalendarDays, LayoutDashboard, Route as JourneyIcon, Settings2, Tags, Users } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmShell } from '@fluxwp/graphql/operations';
import { Loading, Screen, useWpGlobal } from '@fluxwp/ui';
import { useHost } from '../host';
import { Note, NoticeBar } from '../parts';
import { translator } from './i18n';
import { CrmCtx, crmPage, useRoute, type Crm, type Notice } from './ui';
import { Overview } from './Overview';
import { Contacts } from './Contacts';
import { ContactCard, ContactNew } from './ContactCard';
import { Duplicates } from './Duplicates';
import { Segments } from './Segments';
import { Journeys } from './Journeys';
import { Settings } from './Settings';
import { Events } from './Events';
import './crm.css';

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
  const media = useWpGlobal<unknown>('wp.media');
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
    const share = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 0 });
    const change = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' });
    const short = (n: number) => {
      try {
        return new Intl.NumberFormat(i18n.language, { style: 'currency', currency: cur, notation: 'compact', maximumFractionDigits: 1 }).format(n);
      } catch {
        return nf.format(n);
      }
    };
    return { t, tn, lang: i18n.language, shell: q.data, can: q.data.flxCrmMeta.canWrite, tell, fail, reloadShell, short, num: (n) => nf.format(n), percent: (n, sign) => (sign ? change : share).format(n / 100), adminUrl: host.adminUrl, setHead, actionsEl };
  }, [q.data, t, tn, i18n.language, tell, fail, reloadShell, host.adminUrl, actionsEl, setHead]);

  if (q.isLoading) return <Loading />;
  if (q.isError || !crm)
    return (
      <Screen className="flxcrm-app flxpt-app flx-reui" width="wide" icon={host.appIcon} title={t('CRM')}>
        <Note kind="bad">{q.error?.message || t('The action could not be completed.')}</Note>
      </Screen>
    );

  const nav = host.mode === 'wp' && host.adminUrl ? window as Window & {
    FlxScreens?: { prefetch?: (url: string) => void };
    FlxScreensConfig?: { routes?: Record<string, unknown> };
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
    // Event images come from the media library: where the shell cannot bring it, the events page loads it.
    if (nav && id === 'events' && !media.can) host.openUrl(urlFor(id));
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
      body = settingsAllowed ? <Settings /> : <Note kind="bad">{t('You are not allowed to do this.')}</Note>;
      break;
    default:
      body = <Overview go={go} />;
  }

  return (
    <CrmCtx.Provider value={crm}>
      <Screen<string>
        className="flxcrm-app flxpt-app flx-reui"
        width="wide"
        icon={host.appIcon}
        backButton={head?.back ? { label: head.back.label, href: '#/' + head.back.to, onClick: () => go(head.back!.to) } : undefined}
        title={head?.title ?? section?.label ?? t('CRM')}
        subtitle={head?.lead}
        actions={<div ref={setActionsEl} className="flxpt-row flxcrm-actions" />}
        notice={<NoticeBar notice={notice} close={t('Close')} onClose={() => setNotice(null)} />}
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
