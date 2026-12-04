import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  flxQueryKey,
  useFlxMutation,
  useFlxQuery,
  useGraphQL,
} from "@fluxwp/graphql/react";
import {
  FlxPaymentAccounts,
  FlxPaymentMatchDecide,
  FlxPaymentMatchScan,
  FlxPaymentMatches,
  FlxPaymentMoves,
} from "@fluxwp/graphql/operations";
import { Loading } from "@fluxwp/ui";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Combine,
  MessageCircleQuestionMark,
  ScanSearch,
  Sparkles,
  X,
} from "lucide-react";
import {
  Badge,
  Dialog,
  EmptyState,
  Failed,
  InlineNotice,
  Panel,
  msg,
} from "./components";
import type { Match, TabProps } from "./types";

const tones: Record<string, string> = {
  draft: "",
  asked: "is-warn",
  accepted: "is-ok",
  rejected: "",
};

/** Payments › Matching: which open donation or order an incoming payment belongs to. Drafts until merged. */
export function MatchTab({ t, say }: TabProps) {
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [ask, setAsk] = useState<Match | null>(null);
  const [user, setUser] = useState(0);
  const [err, setErr] = useState("");
  const q = useFlxQuery(FlxPaymentMatches, {
    status: status || null,
    mine: null,
    page,
  });
  const accounts = useFlxQuery(FlxPaymentAccounts, {});
  const canManage = accounts.data?.flxPaymentAccounts.canManage ?? false;
  const reload = () => {
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentMatches),
    });
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentMoves),
    });
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentAccounts, {}),
    });
  };
  const decide = useFlxMutation(FlxPaymentMatchDecide, {
    onSuccess: (r) => {
      const p = r.flxPaymentMatchDecide;
      if (!p || p.errors.length) {
        const text =
          p?.errors.map((e) => e.message).join(" ") ||
          t("The action could not be completed.");
        return ask ? setErr(text) : say({ kind: "bad", text });
      }
      setAsk(null);
      reload();
      say({ kind: "ok", text: p.message });
    },
    onError: (e) =>
      ask ? setErr(msg(e, t)) : say({ kind: "bad", text: msg(e, t) }),
  });
  const scan = useFlxMutation(FlxPaymentMatchScan, {
    onSuccess: (r) => {
      const p = r.flxPaymentMatchScan;
      if (!p || p.errors.length)
        return say({
          kind: "bad",
          text:
            p?.errors.map((e) => e.message).join(" ") ||
            t("The action could not be completed."),
        });
      reload();
      say({ kind: p.count ? "ok" : "warn", text: p.message });
    },
    onError: (e) => say({ kind: "bad", text: msg(e, t) }),
  });
  const data = q.data?.flxPaymentMatches;
  const busy = decide.isPending || scan.isPending;
  const open = (m: Match) => m.status === "draft" || m.status === "asked";

  return (
    <>
      <Panel
        icon={Combine}
        title={t("Matching")}
        description={t(
          "The system compares incoming payments with open, unpaid donations and orders and suggests a match. Nothing changes until you merge it; when unsure, ask the staff member.",
        )}
        action={
          canManage && (
            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={() => scan.mutate({ input: {} })}
            >
              <ScanSearch size={16} aria-hidden="true" />
              {scan.isPending ? t("Looking…") : t("Look for matches")}
            </button>
          )
        }
      >
        <div className="flxpos-filters flxpay-filters">
          <select
            value={status}
            aria-label={t("Status")}
            onChange={(e) => {
              setStatus(e.currentTarget.value);
              setPage(1);
            }}
          >
            <option value="">{t("Waiting for a decision")}</option>
            <option value="asked">{t("Asked to staff")}</option>
            <option value="accepted">{t("Merged")}</option>
            <option value="rejected">{t("Rejected")}</option>
          </select>
          {data && (
            <span className="flxpos-muted">
              {data.ai
                ? t("Rules and AI suggest matches.")
                : t("Rules suggest matches; AI suggestions are off (Flux AI).")}
            </span>
          )}
        </div>
        {q.isLoading ? (
          <Loading />
        ) : q.isError || !data ? (
          <Failed t={t} error={q.error} />
        ) : data.nodes.length === 0 ? (
          <EmptyState
            icon={Combine}
            title={t("No suggestions.")}
            body={t(
              'Suggestions appear here by themselves when a payment comes in; "Look for matches" checks the last 60 days again.',
            )}
          />
        ) : (
          <div className="flxpay-matches">
            {data.nodes.map((m) => (
              <article key={m.databaseId} className="flxpay-match">
                <div className="flxpay-match__side">
                  <small className="flxpos-muted">{t("Payment")}</small>
                  <strong className="flxpos-amount">{m.moveAmountLabel}</strong>
                  <span>{m.moveParty || "—"}</span>
                  <small className="flxpos-cell-sub">
                    {[m.moveDate, m.moveRef, m.moveAccount]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  {m.moveNote && (
                    <small className="flxpos-cell-sub">{m.moveNote}</small>
                  )}
                </div>
                <div className="flxpay-match__mid">
                  <span
                    className={
                      "flxpay-score" +
                      (m.score >= 75
                        ? " is-high"
                        : m.score >= 55
                          ? " is-mid"
                          : "")
                    }
                  >
                    {m.score}
                  </span>
                  {m.source === "ai" && (
                    <Badge>
                      <Sparkles size={12} aria-hidden="true" /> {t("AI")}
                    </Badge>
                  )}
                </div>
                <div className="flxpay-match__side">
                  <small className="flxpos-muted">{m.targetTypeLabel}</small>
                  <strong>
                    {m.targetUrl ? (
                      <a href={m.targetUrl}>{m.targetLabel}</a>
                    ) : (
                      m.targetLabel
                    )}
                  </strong>
                  <span>{m.targetParty || "—"}</span>
                  <small className="flxpos-cell-sub">
                    {m.targetAmountLabel +
                      (m.staffName ? " · " + m.staffName : "")}
                  </small>
                </div>
                <ul className="flxpay-match__why">
                  {m.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <div className="flxpay-match__foot">
                  <Badge tone={tones[m.status] ?? ""}>{m.statusLabel}</Badge>
                  {m.askedName && (
                    <small className="flxpos-muted">
                      {t("asked to %s", m.askedName)}
                    </small>
                  )}
                  {canManage && open(m) && (
                    <div className="flxpos-actions">
                      <button
                        type="button"
                        className="btn-ghost small"
                        disabled={busy}
                        onClick={() =>
                          decide.mutate({
                            input: { id: m.databaseId, decision: "reject" },
                          })
                        }
                      >
                        <X size={14} aria-hidden="true" />
                        {t("Reject")}
                      </button>
                      <button
                        type="button"
                        className="btn-ghost small"
                        disabled={busy}
                        onClick={() => {
                          setErr("");
                          setUser(m.staffId);
                          setAsk(m);
                        }}
                      >
                        <MessageCircleQuestionMark
                          size={14}
                          aria-hidden="true"
                        />
                        {t("Ask staff")}
                      </button>
                      <button
                        type="button"
                        className="btn-primary small"
                        disabled={busy}
                        onClick={() =>
                          decide.mutate({
                            input: { id: m.databaseId, decision: "accept" },
                          })
                        }
                      >
                        <Check size={14} aria-hidden="true" />
                        {t("Merge")}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        {data && data.pages > 1 && (
          <div className="flxpos-pager">
            <span className="flxpos-muted">
              {t(
                "%1$d suggestions · page %2$d of %3$d",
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
      {ask && data && (
        <Dialog
          t={t}
          title={t("Ask the staff member")}
          onClose={() => !decide.isPending && setAsk(null)}
          actions={
            <>
              <button
                type="button"
                className="btn-ghost"
                disabled={decide.isPending}
                onClick={() => setAsk(null)}
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={decide.isPending || !user}
                onClick={() =>
                  decide.mutate({
                    input: { id: ask.databaseId, decision: "ask", user },
                  })
                }
              >
                <MessageCircleQuestionMark size={16} aria-hidden="true" />
                {t("Ask")}
              </button>
            </>
          }
        >
          <p>{ask.question}</p>
          <label className="field flxpos-field">
            <span>{t("Staff member")}</span>
            <select
              value={user}
              onChange={(e) => setUser(Number(e.currentTarget.value))}
            >
              <option value={0}>{t("Choose…")}</option>
              {data.users.map((u) => (
                <option key={u.value} value={Number(u.value)}>
                  {u.label}
                </option>
              ))}
            </select>
          </label>
          <p className="flxpos-muted">
            {t(
              "The staff member gets a notification; their yes merges, their no rejects.",
            )}
          </p>
          {err && <InlineNotice kind="bad">{err}</InlineNotice>}
        </Dialog>
      )}
    </>
  );
}
