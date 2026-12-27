import { useMemo, useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, useFlxQuery } from '@fluxwp/graphql/react';
import { Screen, ScreenHeadProvider, useScreenHead } from '@fluxwp/ui';
import { ArrowLeftRight, Combine, CreditCard, FileCheck, Landmark, Receipt, ScrollText, Settings, Wallet } from 'lucide-react';
import { FlxPaymentAccounts } from '@fluxwp/graphql/operations';
import posIcon from '../../../../plugins/flx-payment/assets/icon.svg?inline';
import { useHost } from '../host';
import { useMenuSections, type MenuSections } from '../menuSections';
import { NoticeBar } from '../parts';
import { AccountsTab } from './AccountsTab';
import { LedgerTab } from './LedgerTab';
import { MatchTab } from './MatchTab';
import { MovesTab } from './MovesTab';
import { ReceiptsTab } from './ReceiptsTab';
import { translator } from './i18n';
import { MethodsTab } from './MethodsTab';
import { SettingsTab } from './SettingsTab';
import { SlipTab } from './SlipTab';
import { TxnsTab } from './TxnsTab';
import type { Notice, TabProps } from './types';
import './pos.css';

const TABS = ['accounts', 'moves', 'match', 'receipts', 'methods', 'pos', 'txns', 'slip', 'settings'] as const;
type Tab = (typeof TABS)[number];
const POS_TABS: readonly Tab[] = ['methods', 'pos', 'txns', 'slip', 'settings'];
const VIEWS: Record<Tab, { icon: typeof Wallet; View: ComponentType<TabProps> }> = {
  accounts: { icon: Wallet, View: LedgerTab },
  moves: { icon: ArrowLeftRight, View: MovesTab },
  match: { icon: Combine, View: MatchTab },
  receipts: { icon: FileCheck, View: ReceiptsTab },
  methods: { icon: CreditCard, View: MethodsTab },
  pos: { icon: Landmark, View: AccountsTab },
  txns: { icon: Receipt, View: TxnsTab },
  slip: { icon: ScrollText, View: SlipTab },
  settings: { icon: Settings, View: SettingsTab },
};
const isTab = (id: string): id is Tab => TABS.some((x) => x === id);

/** Every tab is a menu item of its own: admin.php?page=flx-payment&tab=moves. */
const SECTIONS: MenuSections = {
  first: 'accounts',
  page: (name) => (isTab(name) ? { page: 'flx-payment', ...(name === 'accounts' ? {} : { tab: name }) } : null),
};

export function PosScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Pos />
    </FlxGraphQLProvider>
  );
}

function Pos() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  // POS tabs need the WooCommerce right; the Accounts tab says whether the viewer has it.
  const ledger = useFlxQuery(FlxPaymentAccounts, {});
  const canPos = ledger.data?.flxPaymentAccounts.canPos ?? false;
  const tabs = TABS.filter((id) => canPos || !POS_TABS.includes(id));
  const head = useScreenHead();
  const [route, go] = useMenuSections(head.api.slot, host.mode, host.startPage ?? '', SECTIONS);
  const tab: Tab = tabs.find((id) => id === route.name) ?? 'accounts';
  const [notice, setNotice] = useState<(Notice & { tab: Tab }) | null>(null);
  const say = (n: Notice | null) => {
    setNotice(n && { ...n, tab });
    if (n) window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  const titles: Record<Tab, string> = {
    accounts: t('Accounts'),
    moves: t('Moves'),
    match: t('Matching'),
    receipts: t('Receipts'),
    methods: t('Payment methods'),
    pos: t('POS accounts'),
    txns: t('Card transactions'),
    slip: t('Payment receipt'),
    settings: t('Settings'),
  };
  const { View } = VIEWS[tab];
  return (
    <Screen<Tab>
      title={t('Payments')}
      subtitle={head.sub ?? t('Accounts, money moves, matching, receipts, payment methods, virtual POS and card transactions in one place.')}
      icon={host.appIcon || posIcon}
      width="wide"
      className="flxpos-app flxpt-app flx-reui"
      actions={<div className="flxpt-row" ref={head.setSlot} />}
      sections={{
        label: t('Payments'),
        items: tabs.map((id) => {
          const Icon = VIEWS[id].icon;
          return { id, label: titles[id], icon: <Icon size={16} aria-hidden="true" /> };
        }),
        current: tab,
        onChange: (id) => {
          setNotice(null);
          go(id);
        },
      }}
      notice={<NoticeBar notice={notice?.tab === tab ? notice : null} close={t('Close')} onClose={() => setNotice(null)} />}
    >
      <ScreenHeadProvider value={head.api}>
        <View key={tab} t={t} say={say} />
      </ScreenHeadProvider>
    </Screen>
  );
}
