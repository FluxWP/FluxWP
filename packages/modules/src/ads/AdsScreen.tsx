// Flux Ads › Ad conversions. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write goes
// through the Flux Ads GraphQL operations (plugins/flx-ads/graphql/operations). It is the only admin page
// (no classic page). Every tab is a menu page of its own; the pages are in the *Tab.tsx files.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ChartColumn, Coins, FlaskConical, HeartHandshake, Lightbulb, Link, Megaphone, Send, Settings, Sparkles, Users } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAdsContext, FlxAdsHeartbeat, FlxAdsSuggestions } from '@fluxwp/graphql/operations';
import { Loading, Screen, ScreenHeadProvider, useScreenHead } from '@fluxwp/ui';
import { useHost } from '../host';
import { useMenuSections, type MenuRoute, type MenuSections } from '../menuSections';
import { ConfirmDialog, NoticeBar, type NoticeText } from '../parts';
import { AudiencesTab } from './AudiencesTab';
import { CampaignsTab } from './CampaignsTab';
import { EnvContext, Failed, type Env, type Question } from './common';
import { DraftEditor } from './DraftEditor';
import { ExperimentsTab } from './ExperimentsTab';
import { translator } from './i18n';
import { LinksTab } from './LinksTab';
import { LogTab } from './LogTab';
import { PlannerTab } from './PlannerTab';
import { ReportTab } from './ReportTab';
import { SettingsTab } from './SettingsTab';
import { SpendTab } from './SpendTab';
import { StudioTab } from './StudioTab';
import { SuggestionsTab } from './SuggestionsTab';
import { ValueTab } from './ValueTab';
import './ads.css';

const ICONS = {
  report: ChartColumn,
  campaigns: Megaphone,
  suggestions: Lightbulb,
  studio: Sparkles,
  planner: CalendarDays,
  experiments: FlaskConical,
  value: HeartHandshake,
  spend: Coins,
  audiences: Users,
  log: Send,
  links: Link,
  settings: Settings,
};
type Tab = keyof typeof ICONS;
const isTab = (name: string): name is Tab => Object.hasOwn(ICONS, name);

/** Every tab is a menu page of its own; one campaign (#/campaigns/<id>) and one draft (#/studio/<id>) belong to theirs. */
const SECTIONS: MenuSections = {
  first: 'report',
  page: (name) => (isTab(name) ? { page: name === 'report' ? 'flx-ads' : 'flx-ads-' + name } : null),
};

export function AdsScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Ads />
    </FlxGraphQLProvider>
  );
}

/** The send queue is flushed and spend and suggestions are refreshed on load and then by a timer. */
function useHeartbeat(ready: boolean) {
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const { mutate } = useFlxMutation(FlxAdsHeartbeat, {
    onSuccess: (r) => {
      const open = r.flxAdsHeartbeat?.openSuggestions;
      const cur = qc.getQueryData<{ flxAdsContext: { openSuggestions: number } }>(flxQueryKey(scope, FlxAdsContext, {}));
      if (open !== undefined && open !== null && cur && cur.flxAdsContext.openSuggestions !== open) {
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAdsContext) });
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAdsSuggestions) });
      }
    },
  });
  useEffect(() => {
    if (!ready) return;
    mutate({ input: {} });
    const id = window.setInterval(() => mutate({ input: {} }), 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [ready, mutate]);
}

function Ads() {
  const host = useHost();
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const { t, tn } = useMemo(() => translator(lang), [lang]);
  const ctxq = useFlxQuery(FlxAdsContext, {});
  const head = useScreenHead();
  const [route, go] = useMenuSections(head.api.slot, host.mode, host.startPage ?? '', SECTIONS);
  const [notice, setNotice] = useState<NoticeText | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const ctx = ctxq.data?.flxAdsContext;
  useHeartbeat(!!ctx);
  useEffect(() => setNotice(null), [route.name]);

  const notify = useCallback((kind: 'ok' | 'bad', text: string) => {
    setNotice({ kind, text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }, []);
  const env = useMemo<Env | null>(() => {
    if (!ctx) return null;
    const num = (n: number, digits = 0) => n.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });
    return {
      t,
      tn,
      locale: lang,
      num,
      pct: (n, digits = 1) => (n / 100).toLocaleString(lang, { style: 'percent', maximumFractionDigits: digits, minimumFractionDigits: digits }),
      roas: (v) => (v === null || v === undefined ? '—' : num(v, v < 10 ? 1 : 0) + 'x'),
      ctx,
      q: route.q,
      notify,
      fail: (e) => notify('bad', e instanceof Error && e.message ? e.message : t('The action could not be completed.')),
      ask: setQuestion,
      go,
    };
  }, [ctx, t, tn, lang, route.q, notify, go]);

  const texts: Record<Tab, [string, string?]> = {
    report: [t('Report'), t('Which ad, campaign and ad text brought which donation. Paid donations and orders only; bank transfers count when approved.')],
    campaigns: [t('Campaigns'), t('Your Meta campaigns, ad sets and ads with spend and the donations they brought on this site. Pause, turn on or change the daily budget here; every change goes to Meta at once and is written to the change history.')],
    suggestions: [t('Suggestions'), t('Flux Ads checks your active Meta campaigns every day against what they brought on this site, and suggests what to change. Nothing changes until you press Apply; every change goes to the change history under Campaigns.')],
    studio: [
      t('Studio'),
      t('Flux AI writes a campaign draft from your brief and this site\'s numbers: ad sets, audiences, budget split and ad text variants. You read and edit it here. "Send to Meta" creates everything paused; nothing is shown or spent until you turn it on under Campaigns.'),
    ],
    planner: [
      t('Season plan'),
      t('The periods when giving peaks, with what the same period brought last year. Start the campaign before the period: Meta needs a few days to review and learn. "Write a draft" opens Studio with the brief and dates filled in; nothing goes to Meta from here.'),
    ],
    experiments: [
      t('Tests'),
      t('Find out what really works. A/B: two ads in the same campaign, compared by donations per click on this site. Holdout: a fixed share of an audience does not see the ads; comparing the two groups shows how many donations the ads really added.'),
    ],
    value: [t('Donor value'), t('What the people an ad brought in gave in total, not only their first payment. A campaign whose first gifts are cheap but never come back shows up here.')],
    spend: [t('Ad spend')],
    audiences: [
      t('Audiences'),
      t('Send a group of people from Flux CRM to Meta as an audience: to show ads to similar people, or to stop showing ads to people who just donated. Only people who gave ad consent are sent, as encrypted (hashed) email and phone. The list is updated every day; someone who withdraws consent is removed straight away.'),
    ],
    log: [t('Send log')],
    links: [t('Ad link')],
    settings: [t('Settings')],
  };
  const tabs = (ctx?.tabs ?? []).filter(isTab);
  const asked: Tab = isTab(route.name) ? route.name : 'report';
  const tab = !ctx || tabs.includes(asked) ? asked : 'report';

  return (
    <Screen<Tab>
      className="flxads-app flxpt-app flx-reui"
      width="wide"
      icon={host.appIcon}
      title={t('Ad conversions')}
      subtitle={texts[tab][1]}
      actions={<div className="flxpt-row" ref={head.setSlot} />}
      notice={<NoticeBar notice={notice} close={t('Close')} onClose={() => setNotice(null)} />}
      sections={{
        label: t('Ad conversions'),
        items: (ctx ? tabs : [tab]).map((id) => {
          const Icon = ICONS[id];
          return { id, label: texts[id][0], icon: <Icon size={16} aria-hidden="true" />, badge: id === 'suggestions' ? (ctx?.openSuggestions ?? null) : null };
        }),
        current: tab,
        onChange: go,
        onReselect: go,
      }}
    >
      <ScreenHeadProvider value={head.api}>
        {env ? (
          <EnvContext.Provider value={env}>
            <Page tab={tab} route={route} />
            {question && (
              <ConfirmDialog
                title={question.ok}
                text={question.text}
                cancel={t('Cancel')}
                action={question.ok}
                safe={!question.danger}
                onClose={() => setQuestion(null)}
                onConfirm={() => {
                  question.run();
                  setQuestion(null);
                }}
              />
            )}
          </EnvContext.Provider>
        ) : ctxq.isLoading ? (
          <Loading />
        ) : (
          <Failed q={ctxq} t={t} />
        )}
      </ScreenHeadProvider>
    </Screen>
  );
}

function Page({ tab, route }: { tab: Tab; route: MenuRoute }) {
  switch (tab) {
    case 'campaigns':
      return <CampaignsTab id={decodeURIComponent(route.id)} />;
    case 'suggestions':
      return <SuggestionsTab />;
    case 'studio':
      return route.id ? <DraftEditor key={route.id} id={decodeURIComponent(route.id)} /> : <StudioTab key={route.key} />;
    case 'planner':
      return <PlannerTab />;
    case 'experiments':
      return <ExperimentsTab />;
    case 'value':
      return <ValueTab />;
    case 'spend':
      return <SpendTab />;
    case 'audiences':
      return <AudiencesTab />;
    case 'log':
      return <LogTab />;
    case 'links':
      return <LinksTab />;
    case 'settings':
      return <SettingsTab />;
    default:
      return <ReportTab />;
  }
}
