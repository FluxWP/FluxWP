import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  flxQueryKey,
  useFlxMutation,
  useFlxQuery,
  useGraphQL,
} from "@fluxwp/graphql/react";
import {
  FlxPaymentAccounts,
  FlxPaymentMoveVoid,
  FlxPaymentMoves,
} from "@fluxwp/graphql/operations";
import { Loading } from "@fluxwp/ui";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Ban,
  ChevronLeft,
  ChevronRight,
  Pencil,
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
import { MoveEditor, type MoveKind } from "./MoveEditor";
import type { Move, TabProps } from "./types";

const tones: Record<string, string> = {
  confirmed: "is-ok",
  pending: "is-warn",
  void: "",
};

/** Payments › Moves: income, expenses and transfers between accounts. */
export function MovesTab({ t, say }: TabProps) {
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [account, setAccount] = useState(0);
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<{
    kind: MoveKind;
    move: Move | null;
  } | null>(null);
  const [voiding, setVoiding] = useState<Move | null>(null);
  const [voidError, setVoidError] = useState("");
  useEffect(() => {
    const next = typed.trim();
    if (next === search) return;
    const id = setTimeout(() => {
      setSearch(next);
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [typed, search]);

  const accounts = useFlxQuery(FlxPaymentAccounts, {});
  const q = useFlxQuery(FlxPaymentMoves, {
    account: account || null,
    kind: kind || null,
    status: status || null,
    search: search || null,
    from: from || null,
    to: to || null,
    page,
  });
  const reload = () => {
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentMoves),
    });
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentAccounts, {}),
    });
  };
  const doVoid = useFlxMutation(FlxPaymentMoveVoid, {
    onSuccess: (r) => {
      const p = r.flxPaymentMoveVoid;
      if (!p || p.errors.length)
        return setVoidError(
          p?.errors.map((e) => e.message).join(" ") ||
            t("The action could not be completed."),
        );
      setVoiding(null);
      reload();
      say({ kind: "ok", text: p.message });
    },
    onError: (e) => setVoidError(msg(e, t)),
  });

  if (accounts.isLoading) return <Loading />;
  if (accounts.isError || !accounts.data)
    return <Failed t={t} error={accounts.error} />;
  const d = accounts.data.flxPaymentAccounts;
  const filter = (set: () => void) => {
    set();
    setPage(1);
  };
  const data = q.data?.flxPaymentMoves;

  return (
    <>
      <Panel
        icon={ArrowLeftRight}
        title={t("Moves")}
        description={t(
          "Where money came from and where it went: income, expenses and transfers between accounts.",
        )}
        action={
          d.canManage && (
            <div className="flxpos-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setEdit({ kind: "in", move: null })}
              >
                <ArrowDownLeft size={16} aria-hidden="true" />
                {t("Income")}
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setEdit({ kind: "out", move: null })}
              >
                <ArrowUpRight size={16} aria-hidden="true" />
                {t("Expense")}
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setEdit({ kind: "transfer", move: null })}
              >
                <ArrowLeftRight size={16} aria-hidden="true" />
                {t("Transfer")}
              </button>
            </div>
          )
        }
      >
        <div className="flxpos-filters flxpay-move-filters">
          <SearchField
            label={t("Search reference, bank no, person, IBAN or note")}
            value={typed}
            onChange={(e) => setTyped(e.currentTarget.value)}
          />
          <select
            value={account}
            aria-label={t("Account")}
            onChange={(e) =>
              filter(() => setAccount(Number(e.currentTarget.value)))
            }
          >
            <option value={0}>{t("All accounts")}</option>
            {d.items.map((a) => (
              <option key={a.databaseId} value={a.databaseId}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            value={kind}
            aria-label={t("Type")}
            onChange={(e) => filter(() => setKind(e.currentTarget.value))}
          >
            <option value="">{t("All types")}</option>
            <option value="in">{t("Income")}</option>
            <option value="out">{t("Expense")}</option>
            <option value="transfer">{t("Transfer")}</option>
          </select>
          <select
            value={status}
            aria-label={t("Status")}
            onChange={(e) => filter(() => setStatus(e.currentTarget.value))}
          >
            <option value="">{t("Not voided")}</option>
            <option value="confirmed">{t("Confirmed")}</option>
            <option value="pending">{t("Pending")}</option>
            <option value="void">{t("Voided")}</option>
          </select>
          <input
            type="date"
            value={from}
            aria-label={t("From")}
            title={t("From")}
            onChange={(e) => filter(() => setFrom(e.currentTarget.value))}
          />
          <input
            type="date"
            value={to}
            aria-label={t("Until")}
            title={t("Until")}
            onChange={(e) => filter(() => setTo(e.currentTarget.value))}
          />
        </div>
        {q.isLoading ? (
          <Loading />
        ) : q.isError || !data ? (
          <Failed t={t} error={q.error} />
        ) : data.nodes.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title={t("No moves.")}
            body={t(
              "Paid orders and donations are written here by themselves; add cash, expenses and transfers with the buttons above.",
            )}
          />
        ) : (
          <div className="flxpos-tablewrap">
            <table className="flxpos-table flxpay-table">
              <thead>
                <tr>
                  <th scope="col">{t("Date")}</th>
                  <th scope="col">{t("Move")}</th>
                  <th scope="col">{t("From → To")}</th>
                  <th scope="col">{t("Amount")}</th>
                  <th scope="col">{t("Status")}</th>
                  {d.canManage && (
                    <th scope="col">
                      <span className="flxpos-sr">{t("Actions")}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.nodes.map((m) => (
                  <tr
                    key={m.databaseId}
                    className={m.status === "void" ? "is-off" : ""}
                  >
                    <td data-label={t("Date")}>
                      {m.date}
                      <small className="flxpos-cell-sub">
                        <code>{m.ref}</code>
                      </small>
                    </td>
                    <td data-label={t("Move")}>
                      <strong>{m.kindLabel}</strong>
                      {m.category && <Badge>{m.category}</Badge>}
                      {m.handover && (
                        <Badge tone="is-ok">{t("handed to accounting")}</Badge>
                      )}
                      {m.party && (
                        <small className="flxpos-cell-sub">{m.party}</small>
                      )}
                      {m.partyIban && (
                        <small className="flxpos-cell-sub">
                          <code className="flxpay-iban">{m.partyIban}</code>
                        </small>
                      )}
                      {m.linkLabel && (
                        <small className="flxpos-cell-sub">
                          {m.linkUrl ? (
                            <a href={m.linkUrl}>{m.linkLabel}</a>
                          ) : (
                            m.linkLabel
                          )}
                        </small>
                      )}
                      {m.bankRef && (
                        <small className="flxpos-cell-sub">
                          {t("Bank no")} <code>{m.bankRef}</code>
                        </small>
                      )}
                      {m.note && (
                        <small className="flxpos-cell-sub">{m.note}</small>
                      )}
                    </td>
                    <td data-label={t("From → To")}>
                      {m.fromName || t("outside")} → {m.toName || t("outside")}
                    </td>
                    <td data-label={t("Amount")}>
                      <strong
                        className={"flxpos-amount flxpay-amount is-" + m.kind}
                      >
                        {m.kind === "in" ? "+" : m.kind === "out" ? "−" : ""}
                        {m.amountLabel}
                      </strong>
                      {m.toAmountLabel && (
                        <small className="flxpos-cell-sub">
                          → {m.toAmountLabel}
                        </small>
                      )}
                    </td>
                    <td data-label={t("Status")}>
                      <Badge tone={tones[m.status] ?? ""}>
                        {m.statusLabel}
                      </Badge>
                      {m.createdBy && (
                        <small className="flxpos-cell-sub">{m.createdBy}</small>
                      )}
                    </td>
                    {d.canManage && (
                      <td data-label={t("Actions")}>
                        {m.status !== "void" && (
                          <div className="flxpos-account__tools">
                            <button
                              type="button"
                              className="btn-ghost small"
                              onClick={() =>
                                setEdit({ kind: m.kind as MoveKind, move: m })
                              }
                            >
                              <Pencil size={14} aria-hidden="true" />
                              {t("Edit")}
                            </button>
                            <button
                              type="button"
                              className="icon-btn flxpos-danger"
                              aria-label={t("Void")}
                              title={t("Void")}
                              onClick={() => {
                                setVoidError("");
                                setVoiding(m);
                              }}
                            >
                              <Ban size={16} aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.pages > 1 && (
          <div className="flxpos-pager">
            <span className="flxpos-muted">
              {t(
                "%1$d moves · page %2$d of %3$d",
                data.total,
                data.page,
                data.pages,
              )}
            </span>
            <button
              type="button"
              className="btn-ghost small"
              disabled={page < 2}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
              {t("Newer")}
            </button>
            <button
              type="button"
              className="btn-ghost small"
              disabled={page >= data.pages}
              onClick={() => setPage(page + 1)}
            >
              {t("Older")}
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </Panel>
      {edit && (
        <MoveEditor
          t={t}
          data={d}
          kind={edit.kind}
          move={edit.move}
          onClose={() => setEdit(null)}
          onSaved={(text) => {
            setEdit(null);
            reload();
            say({ kind: "ok", text });
          }}
        />
      )}
      {voiding && (
        <Dialog
          t={t}
          title={t("Void the move?")}
          onClose={() => !doVoid.isPending && setVoiding(null)}
          actions={
            <>
              <button
                type="button"
                className="btn-ghost"
                disabled={doVoid.isPending}
                onClick={() => setVoiding(null)}
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                className="btn-primary danger-bg"
                disabled={doVoid.isPending}
                onClick={() =>
                  doVoid.mutate({ input: { id: voiding.databaseId } })
                }
              >
                <Ban size={16} aria-hidden="true" />
                {t("Void")}
              </button>
            </>
          }
        >
          <p>
            {t(
              "%1$s (%2$s) stays in the list as voided and no longer counts in the balances.",
              voiding.ref,
              voiding.amountLabel,
            )}
          </p>
          {voidError && <InlineNotice kind="bad">{voidError}</InlineNotice>}
        </Dialog>
      )}
    </>
  );
}
