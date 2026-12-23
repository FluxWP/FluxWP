// Flux Commerce store screens. Same component in wp-admin and the FluxWP app.
// Reads and writes go through plugins/flx-commerce/graphql/operations.
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartColumn, LayoutDashboard, RefreshCw, Settings, Users } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, useFlxCan, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxCommerceCustomers } from '@fluxwp/graphql/operations';
import { Loading, Screen, ScreenHeadProvider, useScreenHead } from '@fluxwp/ui';
import { useHost } from '../host';
import { useMenuSections, type MenuSections } from '../menuSections';
import { NoticeBar, type NoticeText } from '../parts';
import type { TabProps } from './common';
import { CustomerPage } from './CustomerPage';
import { CustomersTab } from './CustomersTab';
import { translator } from './i18n';
import { OverviewTab } from './OverviewTab';
import { ReportsTab } from './ReportsTab';
import { SettingsTab } from './SettingsTab';
import { SubscriptionsTab } from './SubscriptionsTab';
import './commerce.css';

const TABS = ['overview', 'customers', 'subscriptions', 'reports', 'settings'] as const;
type Tab = (typeof TABS)[number];
const ICONS = { overview: LayoutDashboard, customers: Users, subscriptions: RefreshCw, reports: ChartColumn, settings: Settings };
const isTab = (name: string): name is Tab => TABS.some((x) => x === name);

/** Every tab is a menu page of its own; one customer (#/customer/12) belongs to Customers. */
const SECTIONS: MenuSections = {
  first: 'overview',
  page: (name) => {
    const tab = name === 'customer' ? 'customers' : name;
    return isTab(tab) ? { page: tab === 'overview' ? 'flx-commerce' : 'flx-commerce-' + tab } : null;
  },
  // PHP names one record as customer:12 or email:a@b.c (?customer=12, ?email=…).
  start: (raw) => {
    const [head = '', query = ''] = raw.split('?');
    if (head.startsWith('customer:')) return 'customer/' + encodeURIComponent(head.slice('customer:'.length));
    if (head.startsWith('email:')) return 'customers?email=' + encodeURIComponent(head.slice('email:'.length));
    return query ? head + '?' + query : head;
  },
};

export function CommerceScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Store />
    </FlxGraphQLProvider>
  );
}

function Store() {
  const host = useHost();
  const { i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  const num = useMemo(() => {
    const f = new Intl.NumberFormat(i18n.language || undefined);
    return (n: number) => f.format(n);
  }, [i18n.language]);
  const can = useFlxCan('manage_woocommerce');
  const manage = can === true;
  const head = useScreenHead();
  const [route, go] = useMenuSections(head.api.slot, host.mode, host.startPage ?? '', SECTIONS);
  const [notice, setNotice] = useState<(NoticeText & { at: string }) | null>(null);

  // A customer known only by the e-mail: open the record, or the list searched for it.
  const [email, setEmail] = useState(route.q.get('email') ?? '');
  const found = useFlxQuery(FlxCommerceCustomers, { first: 10, search: email || null }, { enabled: email !== '' });
  useEffect(() => {
    if (!email || found.isLoading || !found.data) return;
    const nodes = found.data.flxCommerceCustomers?.nodes ?? [];
    const hit = nodes.find((n) => n.email.toLowerCase() === email.toLowerCase()) ?? nodes[0];
    setEmail('');
    go(hit ? 'customer/' + encodeURIComponent(hit.id) : 'customers?s=' + encodeURIComponent(email));
  }, [found.data, found.isLoading, email, go]);

  const texts: Record<Tab, [string, string]> = {
    overview: [t('Overview'), t('Sales, orders awaiting payment and stock at a glance.')],
    customers: [t('Customers'), t('Members and guests, one row per e-mail, with order count and total spent.')],
    subscriptions: [
      t('Subscriptions'),
      t('Monthly and yearly payments. Renewal orders are created before each period ends; a stored card is charged automatically, otherwise the customer pays by bank transfer or through the payment link.'),
    ],
    reports: [t('Sales report'), t('Paid orders in the period you pick; net amounts after refunds.')],
    settings: [t('Settings'), t('Dashboard, checkout, bank transfer, subscriptions, product feed and notifications.')],
  };
  const tabs = TABS.filter((id) => id !== 'settings' || manage);
  const name = route.name === 'customer' ? 'customers' : route.name;
  const tab: Tab = tabs.find((id) => id === name) ?? 'overview';
  const props: TabProps = {
    t,
    lang,
    num,
    manage,
    adminUrl: host.adminUrl,
    q: route.q,
    tell: (kind, text) => setNotice({ kind, text, at: route.key }),
    go,
  };

  return (
    <Screen<Tab>
      className="flxcm-app flxpt-app flx-reui"
      width="wide"
      icon={host.appIcon}
      title={t('Store')}
      subtitle={head.sub ?? texts[tab][1]}
      actions={<div className="flxpt-row" ref={head.setSlot} />}
      notice={<NoticeBar notice={notice?.at === route.key ? notice : null} close={t('Close')} onClose={() => setNotice(null)} />}
      sections={{
        label: t('Store'),
        items: tabs.map((id) => {
          const Icon = ICONS[id];
          return { id, label: texts[id][0], icon: <Icon size={16} aria-hidden="true" /> };
        }),
        current: tab,
        onChange: (id) => {
          setNotice(null);
          go(id);
        },
      }}
    >
      <ScreenHeadProvider value={head.api}>
        {route.name === 'settings' && can === undefined ? (
          <Loading />
        ) : route.name === 'customer' ? (
          <CustomerPage key={route.id} {...props} id={decodeURIComponent(route.id)} />
        ) : tab === 'customers' ? (
          <CustomersTab key={route.key} {...props} />
        ) : tab === 'subscriptions' ? (
          <SubscriptionsTab key={route.key} {...props} openByEmail={setEmail} />
        ) : tab === 'reports' ? (
          <ReportsTab key={route.key} {...props} />
        ) : tab === 'settings' ? (
          <SettingsTab {...props} />
        ) : (
          <OverviewTab {...props} />
        )}
      </ScreenHeadProvider>
    </Screen>
  );
}
