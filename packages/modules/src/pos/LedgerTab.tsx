import { Fragment, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  flxQueryKey,
  useFlxMutation,
  useFlxQuery,
  useGraphQL,
} from "@fluxwp/graphql/react";
import {
  FlxPaymentAccountDelete,
  FlxPaymentAccounts,
  FlxPaymentAccountsSheet,
} from "@fluxwp/graphql/operations";
import { Loading } from "@fluxwp/ui";
import {
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Tags,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import {
  Badge,
  Dialog,
  EmptyState,
  Failed,
  InlineNotice,
  Panel,
  SearchField,
  msg,
} from "./components";
import { LedgerEditor } from "./LedgerEditor";
import { LedgerImport } from "./LedgerImport";
import { LedgerKinds } from "./LedgerKinds";
import { saveBase64 } from "./ledger-files";
import { fold } from "./ledger-text";
import type { LedgerAccount, TabProps } from "./types";

/** Payments › Accounts: bank accounts, cash, POS, gold and the kinds added on the screen. */
export function LedgerTab({ t, say }: TabProps) {
  const { client, scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxPaymentAccounts, {});
  const [kind, setKind] = useState("");
  const [typed, setTyped] = useState("");
  const [passive, setPassive] = useState(false);
  const [group, setGroup] = useState<
    "" | "owner" | "bank" | "kind" | "currency"
  >("");
  const [edit, setEdit] = useState<LedgerAccount | "new" | null>(null);
  const [del, setDel] = useState<LedgerAccount | null>(null);
  const [delError, setDelError] = useState("");
  const [kinds, setKinds] = useState(false);
  const [upload, setUpload] = useState(false);
  const [busy, setBusy] = useState<"" | "all" | "template">("");
  const reload = () =>
    qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentAccounts, {}),
    });

  const remove = useFlxMutation(FlxPaymentAccountDelete, {
    onSuccess: (r) => {
      const p = r.flxPaymentAccountDelete;
      if (!p || p.errors.length)
        return setDelError(
          p?.errors.map((e) => e.message).join(" ") ||
            t("The action could not be completed."),
        );
      setDel(null);
      void reload();
      say({ kind: "ok", text: p.message });
    },
    onError: (e) => setDelError(msg(e, t)),
  });

  const download = async (template: boolean) => {
    setBusy(template ? "template" : "all");
    try {
      const r = await client.request(FlxPaymentAccountsSheet, { template });
      saveBase64(
        r.flxPaymentAccountsSheet.filename,
        r.flxPaymentAccountsSheet.data,
      );
    } catch (e) {
      say({ kind: "bad", text: msg(e, t) });
    } finally {
      setBusy("");
    }
  };

  const items = q.data?.flxPaymentAccounts.items;
  const shown = useMemo(() => {
    const needle = fold(typed.trim());
    return (items ?? []).filter(
      (a) =>
        (passive || a.active) &&
        (!kind || a.kind === kind) &&
        (!needle ||
          fold(
            [
              a.name,
              a.iban,
              a.ibanDisplay,
              a.bank,
              a.holder,
              a.ownerName,
              a.currency,
              a.note,
            ].join(" "),
          ).includes(needle)),
    );
  }, [items, typed, kind, passive]);
  const groups = useMemo(() => {
    if (!group) return [{ key: "", label: "", rows: shown }];
    const by = new Map<string, LedgerAccount[]>();
    for (const a of shown) {
      const key =
        group === "owner"
          ? [a.ownerTypeLabel, a.ownerName].filter(Boolean).join(" · ")
          : group === "bank"
            ? a.bank
            : group === "kind"
              ? a.kindLabel
              : a.currency;
      by.set(key, [...(by.get(key) ?? []), a]);
    }
    return [...by.entries()]
      .sort(([x], [y]) => x.localeCompare(y))
      .map(([key, rows]) => ({ key, label: key, rows }));
  }, [shown, group]);

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed t={t} error={q.error} />;
  const d = q.data.flxPaymentAccounts;
  const inactive = d.items.filter((a) => !a.active).length;
  const usedKinds = d.kindDefs.filter((k) => k.accounts > 0 || k.active);

  return (
    <>
      <Panel
        icon={Wallet}
        title={t("Accounts")}
        description={t(
          "Bank accounts, cash boxes, virtual POS, gold and every other place money is kept. Each IBAN belongs to one account.",
        )}
        action={
          d.canManage && (
            <div className="flxpos-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setKinds(true)}
              >
                <Tags size={16} aria-hidden="true" />
                {t("Account types")}
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setEdit("new")}
              >
                <Plus size={17} aria-hidden="true" />
                {t("Add account")}
              </button>
            </div>
          )
        }
      >
        <div className="flxpos-filters flxpay-filters">
          <SearchField
            label={t("Search name, IBAN, bank or owner")}
            value={typed}
            onChange={(e) => setTyped(e.currentTarget.value)}
          />
          <select
            value={kind}
            aria-label={t("Account type")}
            onChange={(e) => setKind(e.currentTarget.value)}
          >
            <option value="">{t("All types")}</option>
            {usedKinds.map((k) => (
              <option key={k.key} value={k.key}>
                {k.label}
              </option>
            ))}
          </select>
          <select
            value={group}
            aria-label={t("Group by")}
            onChange={(e) => setGroup(e.currentTarget.value as typeof group)}
          >
            <option value="">{t("No grouping")}</option>
            <option value="owner">{t("Group by owner")}</option>
            <option value="bank">{t("Group by bank")}</option>
            <option value="kind">{t("Group by type")}</option>
            <option value="currency">{t("Group by currency")}</option>
          </select>
        </div>
        <div className="flxpay-bar">
          {inactive > 0 ? (
            <label className="flxpay-inline">
              <input
                type="checkbox"
                checked={passive}
                onChange={(e) => setPassive(e.currentTarget.checked)}
              />
              {t("Show inactive accounts (%d)", inactive)}
            </label>
          ) : (
            <span />
          )}
          <div className="flxpos-actions">
            <button
              type="button"
              className="btn-ghost small"
              disabled={busy !== ""}
              onClick={() => void download(false)}
            >
              <Download size={15} aria-hidden="true" />
              {busy === "all" ? t("Preparing…") : t("Download Excel")}
            </button>
            {d.canManage && (
              <>
                <button
                  type="button"
                  className="btn-ghost small"
                  disabled={busy !== ""}
                  onClick={() => void download(true)}
                >
                  <FileSpreadsheet size={15} aria-hidden="true" />
                  {busy === "template"
                    ? t("Preparing…")
                    : t("Download template")}
                </button>
                <button
                  type="button"
                  className="btn-ghost small"
                  onClick={() => setUpload(true)}
                >
                  <Upload size={15} aria-hidden="true" />
                  {t("Upload Excel")}
                </button>
              </>
            )}
          </div>
        </div>
        {d.items.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title={t("No accounts yet")}
            body={t(
              "Add the bank accounts and cash boxes of the site, or fill in the Excel template and upload it.",
            )}
          />
        ) : shown.length === 0 ? (
          <EmptyState icon={Wallet} title={t("No account matches.")} />
        ) : (
          <div className="flxpos-tablewrap">
            <table className="flxpos-table flxpay-table">
              <thead>
                <tr>
                  <th scope="col">{t("Account")}</th>
                  <th scope="col">{t("Type")}</th>
                  <th scope="col">{t("IBAN")}</th>
                  <th scope="col">{t("Owner")}</th>
                  <th scope="col">{t("Balance")}</th>
                  {d.canManage && (
                    <th scope="col">
                      <span className="flxpos-sr">{t("Actions")}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <Fragment key={g.key}>
                    {group && (
                      <tr className="flxpay-group">
                        <th scope="rowgroup" colSpan={d.canManage ? 6 : 5}>
                          {g.label || t("Not set")}{" "}
                          <span className="flxpos-muted">
                            ({g.rows.length})
                          </span>
                        </th>
                      </tr>
                    )}
                    {g.rows.map((a) => (
                      <tr
                        key={a.databaseId}
                        className={a.active ? "" : "is-off"}
                      >
                        <td data-label={t("Account")}>
                          <strong>{a.name}</strong>
                          {!a.active && <Badge>{t("inactive")}</Badge>}
                          {(a.bank || a.holder) && (
                            <small className="flxpos-cell-sub">
                              {[a.bank, a.holder].filter(Boolean).join(" · ")}
                            </small>
                          )}
                          {a.source && (
                            <small className="flxpos-cell-sub">
                              {a.source}
                            </small>
                          )}
                        </td>
                        <td data-label={t("Type")}>
                          <Badge>{a.kindLabel}</Badge>
                          <small className="flxpos-cell-sub">
                            {a.currency}
                          </small>
                        </td>
                        <td data-label={t("IBAN")}>
                          {a.ibanDisplay ? (
                            <code className="flxpay-iban">{a.ibanDisplay}</code>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td data-label={t("Owner")}>
                          {a.ownerName}
                          <small className="flxpos-cell-sub">
                            {a.ownerTypeLabel}
                          </small>
                        </td>
                        <td data-label={t("Balance")}>
                          <strong className="flxpos-amount">
                            {a.balanceLabel}
                          </strong>
                          {a.pendingLabel && (
                            <small className="flxpos-cell-sub">
                              {t("pending %s", a.pendingLabel)}
                            </small>
                          )}
                          {a.opening && (
                            <small className="flxpos-cell-sub">
                              {t("opening %s", a.openingLabel) +
                                (a.openingAt ? " · " + a.openingAt : "")}
                            </small>
                          )}
                        </td>
                        {d.canManage && (
                          <td data-label={t("Actions")}>
                            <div className="flxpos-account__tools">
                              <button
                                type="button"
                                className="btn-ghost small"
                                onClick={() => setEdit(a)}
                              >
                                <Pencil size={14} aria-hidden="true" />
                                {t("Edit")}
                              </button>
                              <button
                                type="button"
                                className="icon-btn flxpos-danger"
                                aria-label={t("Delete")}
                                title={t("Delete")}
                                onClick={() => {
                                  setDelError("");
                                  setDel(a);
                                }}
                              >
                                <Trash2 size={16} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {edit && (
        <LedgerEditor
          t={t}
          data={d}
          account={edit === "new" ? null : edit}
          onClose={() => setEdit(null)}
          onSaved={(text) => {
            setEdit(null);
            void reload();
            say({ kind: "ok", text });
          }}
        />
      )}
      {kinds && (
        <LedgerKinds
          t={t}
          kinds={d.kindDefs}
          onClose={() => setKinds(false)}
          onSaved={(text) => {
            setKinds(false);
            void reload();
            say({ kind: "ok", text });
          }}
        />
      )}
      {upload && (
        <LedgerImport
          t={t}
          onClose={() => setUpload(false)}
          onDone={(text) => {
            setUpload(false);
            void reload();
            say({ kind: "ok", text });
          }}
        />
      )}
      {del && (
        <Dialog
          t={t}
          title={t("Delete the account?")}
          onClose={() => !remove.isPending && setDel(null)}
          actions={
            <>
              <button
                type="button"
                className="btn-ghost"
                disabled={remove.isPending}
                onClick={() => setDel(null)}
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                className="btn-primary danger-bg"
                disabled={remove.isPending}
                onClick={() => remove.mutate({ input: { id: del.databaseId } })}
              >
                <Trash2 size={16} aria-hidden="true" />
                {t("Delete")}
              </button>
            </>
          }
        >
          <p>
            {t(
              "%s will be deleted. An account with payments is switched off instead, so its history stays.",
              del.name,
            )}
          </p>
          {delError && <InlineNotice kind="bad">{delError}</InlineNotice>}
        </Dialog>
      )}
    </>
  );
}
