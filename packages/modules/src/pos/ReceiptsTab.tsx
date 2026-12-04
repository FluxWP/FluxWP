import { useEffect, useState } from "react";
import { useFlxQuery } from "@fluxwp/graphql/react";
import { FlxPaymentReceipts } from "@fluxwp/graphql/operations";
import { Loading } from "@fluxwp/ui";
import { ChevronLeft, ChevronRight, FileCheck } from "lucide-react";
import { Badge, EmptyState, Failed, Panel, SearchField } from "./components";
import type { TabProps } from "./types";

/** Payments › Receipts: every receipt sent from WhatsApp, the site or a bank statement, with repeats marked. */
export function ReceiptsTab({ t }: TabProps) {
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("");
  const [linked, setLinked] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const next = typed.trim();
    if (next === search) return;
    const id = setTimeout(() => {
      setSearch(next);
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [typed, search]);
  const q = useFlxQuery(FlxPaymentReceipts, {
    search: search || null,
    source: source || null,
    linked: linked || null,
    page,
  });
  const data = q.data?.flxPaymentReceipts;

  return (
    <Panel
      icon={FileCheck}
      title={t("Receipts")}
      description={t(
        "Receipts people sent from WhatsApp or the site. The same receipt sent again is marked; one with the same bank number as a move is tied to it.",
      )}
    >
      <div className="flxpos-filters flxpay-filters">
        <SearchField
          label={t("Search sender, receipt no, receiver or IBAN")}
          value={typed}
          onChange={(e) => setTyped(e.currentTarget.value)}
        />
        <select
          value={source}
          aria-label={t("Source")}
          onChange={(e) => {
            setSource(e.currentTarget.value);
            setPage(1);
          }}
        >
          <option value="">{t("All sources")}</option>
          {(data?.sources ?? []).map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          value={linked}
          aria-label={t("Tied")}
          onChange={(e) => {
            setLinked(e.currentTarget.value);
            setPage(1);
          }}
        >
          <option value="">{t("All receipts")}</option>
          <option value="no">{t("Not tied to a payment yet")}</option>
          <option value="yes">{t("Tied to a payment")}</option>
        </select>
      </div>
      {q.isLoading ? (
        <Loading />
      ) : q.isError || !data ? (
        <Failed t={t} error={q.error} />
      ) : data.nodes.length === 0 ? (
        <EmptyState
          icon={FileCheck}
          title={t("No receipts.")}
          body={t(
            "Receipts sent on WhatsApp or uploaded on the site appear here by themselves.",
          )}
        />
      ) : (
        <div className="flxpos-tablewrap">
          <table className="flxpos-table flxpay-table">
            <thead>
              <tr>
                <th scope="col">{t("Received")}</th>
                <th scope="col">{t("Sender")}</th>
                <th scope="col">{t("Receipt no")}</th>
                <th scope="col">{t("Amount")}</th>
                <th scope="col">{t("Belongs to")}</th>
              </tr>
            </thead>
            <tbody>
              {data.nodes.map((r) => (
                <tr key={r.databaseId}>
                  <td data-label={t("Received")}>
                    {r.createdAt}
                    <small className="flxpos-cell-sub">
                      {[r.sourceLabel, r.createdBy].filter(Boolean).join(" · ")}
                    </small>
                  </td>
                  <td data-label={t("Sender")}>
                    <strong>{r.payer || "—"}</strong>
                    {r.recipient && (
                      <small className="flxpos-cell-sub">→ {r.recipient}</small>
                    )}
                    {r.iban && (
                      <small className="flxpos-cell-sub">
                        <code className="flxpay-iban">{r.iban}</code>
                      </small>
                    )}
                  </td>
                  <td data-label={t("Receipt no")}>
                    {r.dekontNo ? <code>{r.dekontNo}</code> : "—"}
                    {r.twins > 0 && (
                      <Badge tone="is-warn">
                        {t("sent %d more times", r.twins)}
                      </Badge>
                    )}
                    {r.date && (
                      <small className="flxpos-cell-sub">{r.date}</small>
                    )}
                  </td>
                  <td data-label={t("Amount")}>
                    <strong className="flxpos-amount">
                      {r.amountLabel || "—"}
                    </strong>
                  </td>
                  <td data-label={t("Belongs to")}>
                    {r.moveRef && <Badge tone="is-ok">{r.moveRef}</Badge>}
                    {r.orderLabel && (
                      <small className="flxpos-cell-sub">
                        {r.orderUrl ? (
                          <a href={r.orderUrl}>{r.orderLabel}</a>
                        ) : (
                          r.orderLabel
                        )}
                      </small>
                    )}
                    {!r.moveRef && !r.orderLabel && (
                      <span className="flxpos-muted">{t("not tied yet")}</span>
                    )}
                  </td>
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
              "%1$d receipts · page %2$d of %3$d",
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
  );
}
