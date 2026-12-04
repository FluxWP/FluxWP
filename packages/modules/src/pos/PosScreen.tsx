import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { createGraphQLClient } from "@fluxwp/graphql";
import { FlxGraphQLProvider, useFlxQuery } from "@fluxwp/graphql/react";
import { Screen } from "@fluxwp/ui";
import {
  ArrowLeftRight,
  Combine,
  CreditCard,
  FileCheck,
  Landmark,
  Receipt,
  Settings,
  Wallet,
} from "lucide-react";
import { FlxPaymentAccounts } from "@fluxwp/graphql/operations";
import posIcon from "../../../../plugins/flx-payment/assets/icon.svg?inline";
import { useHost } from "../host";
import { AccountsTab } from "./AccountsTab";
import { InlineNotice } from "./components";
import { LedgerTab } from "./LedgerTab";
import { MatchTab } from "./MatchTab";
import { MovesTab } from "./MovesTab";
import { ReceiptsTab } from "./ReceiptsTab";
import { translator } from "./i18n";
import { MethodsTab } from "./MethodsTab";
import { SettingsTab } from "./SettingsTab";
import { TxnsTab } from "./TxnsTab";
import type { Notice } from "./types";
import "./pos.css";

const TABS = [
  "accounts",
  "moves",
  "match",
  "receipts",
  "methods",
  "pos",
  "txns",
  "settings",
] as const;
type Tab = (typeof TABS)[number];
const POS_TABS: readonly Tab[] = ["methods", "pos", "txns", "settings"];
const icons = {
  accounts: Wallet,
  moves: ArrowLeftRight,
  match: Combine,
  receipts: FileCheck,
  methods: CreditCard,
  pos: Landmark,
  txns: Receipt,
  settings: Settings,
};

export function PosScreen() {
  const host = useHost();
  const client = useMemo(
    () => createGraphQLClient({ api: host.client }),
    [host.client],
  );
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
  const start = TABS.find((id) => id === host.startPage) ?? "accounts";
  const [picked, setTab] = useState<Tab>(start);
  const tab: Tab = tabs.includes(picked) ? picked : "accounts";
  const [notice, setNotice] = useState<Notice | null>(null);
  const say = (n: Notice | null) => {
    setNotice(n);
    if (n) window.scrollTo?.({ top: 0, behavior: "smooth" });
  };
  const titles: Record<Tab, string> = {
    accounts: t("Accounts"),
    moves: t("Moves"),
    match: t("Matching"),
    receipts: t("Receipts"),
    methods: t("Payment methods"),
    pos: t("POS accounts"),
    txns: t("Card transactions"),
    settings: t("Settings"),
  };
  return (
    <Screen
      title={t("Payments")}
      subtitle={t(
        "Accounts, money moves, matching, receipts, payment methods, virtual POS and card transactions in one place.",
      )}
      icon={host.appIcon || posIcon}
      width="wide"
      className="flxpos-app"
      tabs={tabs.map((id) => {
        const Icon = icons[id];
        return {
          id,
          label: (
            <span className="flxpos-tab">
              <Icon size={16} aria-hidden="true" />
              {titles[id]}
            </span>
          ),
        };
      })}
      tab={tab}
      onTab={(id) => {
        setTab(id);
        setNotice(null);
      }}
      notice={
        notice && (
          <InlineNotice
            kind={notice.kind}
            close={{ label: t("Close"), action: () => setNotice(null) }}
          >
            {notice.text}
          </InlineNotice>
        )
      }
    >
      {tab === "accounts" && <LedgerTab t={t} say={say} />}
      {tab === "moves" && <MovesTab t={t} say={say} />}
      {tab === "match" && <MatchTab t={t} say={say} />}
      {tab === "receipts" && <ReceiptsTab t={t} say={say} />}
      {tab === "methods" && <MethodsTab t={t} say={say} />}
      {tab === "pos" && <AccountsTab t={t} say={say} />}
      {tab === "txns" && <TxnsTab t={t} say={say} />}
      {tab === "settings" && <SettingsTab t={t} say={say} />}
    </Screen>
  );
}
