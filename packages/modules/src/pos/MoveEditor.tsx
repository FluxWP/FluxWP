import { useState } from "react";
import { useFlxMutation } from "@fluxwp/graphql/react";
import { FlxPaymentMoveSave } from "@fluxwp/graphql/operations";
import { Check } from "@fluxwp/ui";
import { ArrowLeftRight, FileText } from "lucide-react";
import { Dialog, FieldGroup, InlineNotice, msg } from "./components";
import type { Translate } from "./i18n";
import type { Ledger, Move } from "./types";

export type MoveKind = "in" | "out" | "transfer";

interface Draft {
  from: number;
  to: number;
  amount: string;
  toAmount: string;
  date: string;
  bankRef: string;
  category: string;
  party: string;
  partyIban: string;
  note: string;
  pending: boolean;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Add or edit an income, an expense or a transfer. */
export function MoveEditor({
  t,
  data,
  kind,
  move,
  onClose,
  onSaved,
}: {
  t: Translate;
  data: Ledger;
  kind: MoveKind;
  move: Move | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [d, setD] = useState<Draft>(() => ({
    from: move?.fromAccount ?? 0,
    to: move?.toAccount ?? 0,
    amount: move?.amount ?? "",
    toAmount: move?.toAmountLabel ? move.toAmount : "",
    date: move?.date || today(),
    bankRef: move?.bankRef ?? "",
    category: move?.category ?? "",
    party: move?.party ?? "",
    partyIban: move?.partyIban ?? "",
    note: move?.note ?? "",
    pending: move?.status === "pending",
  }));
  const [err, setErr] = useState("");
  const set = (patch: Partial<Draft>) => setD((o) => ({ ...o, ...patch }));
  const locked = !!move?.auto;
  const usable = data.items.filter(
    (a) => a.active || a.databaseId === d.from || a.databaseId === d.to,
  );
  const fa = data.items.find((a) => a.databaseId === d.from);
  const ta = data.items.find((a) => a.databaseId === d.to);
  const otherCurrency =
    kind === "transfer" && fa && ta && fa.currency !== ta.currency;
  const titles: Record<MoveKind, [string, string]> = {
    in: [t("New income"), t("Edit income")],
    out: [t("New expense"), t("Edit expense")],
    transfer: [t("New transfer"), t("Edit transfer")],
  };

  const save = useFlxMutation(FlxPaymentMoveSave, {
    onSuccess: (r) => {
      const x = r.flxPaymentMoveSave;
      if (!x) return setErr(t("The action could not be completed."));
      if (x.errors.length)
        return setErr(x.errors.map((e) => e.message).join(" "));
      onSaved(x.message);
    },
    onError: (e) => setErr(msg(e, t)),
  });
  const submit = () => {
    setErr("");
    save.mutate({
      input: {
        ...(move ? { id: move.databaseId } : {}),
        kind,
        fromAccount: kind === "in" ? 0 : d.from,
        toAccount: kind === "out" ? 0 : d.to,
        amount: d.amount.trim(),
        toAmount: otherCurrency ? d.toAmount.trim() : "",
        date: d.date,
        bankRef: d.bankRef.trim(),
        category: d.category.trim(),
        party: d.party.trim(),
        partyIban: kind === "transfer" ? "" : d.partyIban.trim(),
        note: d.note.trim(),
        pending: d.pending,
      },
    });
  };
  const accountSelect = (
    label: string,
    value: number,
    onChange: (v: number) => void,
  ) => (
    <label className="field flxpos-field">
      <span>{label}</span>
      <select
        value={value}
        disabled={locked}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      >
        <option value={0}>{t("Choose…")}</option>
        {usable.map((a) => (
          <option key={a.databaseId} value={a.databaseId}>
            {a.name} ({a.balanceLabel})
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Dialog
      t={t}
      title={titles[kind][move ? 1 : 0] + (move ? " · " + move.ref : "")}
      onClose={() => !save.isPending && onClose()}
      wide
      actions={
        <>
          <button
            type="button"
            className="btn-ghost"
            disabled={save.isPending}
            onClick={onClose}
          >
            {t("Cancel")}
          </button>
          <button
            type="submit"
            form="flxpay-move-form"
            className="btn-primary"
            disabled={save.isPending}
          >
            {save.isPending ? t("Saving…") : t("Save")}
          </button>
        </>
      }
    >
      <form
        id="flxpay-move-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending) submit();
        }}
      >
        {locked && (
          <InlineNotice kind="info">
            {t(
              "This move was written by %s; only its description can change here.",
              move?.linkLabel || t("another package"),
            )}
          </InlineNotice>
        )}
        <FieldGroup icon={ArrowLeftRight} title={t("Money")}>
          <div className="flxpos-fields">
            {kind !== "in" &&
              accountSelect(
                kind === "transfer" ? t("From account") : t("Paid from"),
                d.from,
                (v) => set({ from: v }),
              )}
            {kind !== "out" &&
              accountSelect(
                kind === "transfer" ? t("To account") : t("Paid into"),
                d.to,
                (v) => set({ to: v }),
              )}
            <label className="field flxpos-field">
              <span>
                {t("Amount") +
                  ((fa ?? ta) ? " (" + (fa ?? ta)!.currency + ")" : "")}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={d.amount}
                disabled={locked}
                placeholder="0,00"
                onChange={(e) => set({ amount: e.currentTarget.value })}
              />
            </label>
            {otherCurrency && (
              <label className="field flxpos-field">
                <span>
                  {t("Amount that reached %s (%s)", ta!.name, ta!.currency)}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={d.toAmount}
                  disabled={locked}
                  onChange={(e) => set({ toAmount: e.currentTarget.value })}
                />
              </label>
            )}
            <label className="field flxpos-field">
              <span>{t("Date")}</span>
              <input
                type="date"
                value={d.date}
                disabled={locked}
                onChange={(e) => set({ date: e.currentTarget.value })}
              />
            </label>
          </div>
          {!locked && (
            <div className="flxpos-checks flxpay-gap">
              <Check
                checked={d.pending}
                onChange={(v) => set({ pending: v })}
                note={t(
                  "A pending move does not count in the balance until it is confirmed.",
                )}
              >
                {t("Not confirmed yet")}
              </Check>
            </div>
          )}
        </FieldGroup>
        <FieldGroup icon={FileText} title={t("Description")}>
          <div className="flxpos-fields">
            <label className="field flxpos-field">
              <span>
                {kind === "in"
                  ? t("Who paid")
                  : kind === "out"
                    ? t("Paid to")
                    : t("Handed over by")}
              </span>
              <input
                type="text"
                value={d.party}
                onChange={(e) => set({ party: e.currentTarget.value })}
              />
            </label>
            {kind !== "transfer" && (
              <label className="field flxpos-field">
                <span>
                  {kind === "in" ? t("Sender IBAN") : t("Receiver IBAN")}
                </span>
                <input
                  type="text"
                  className="code"
                  value={d.partyIban}
                  placeholder="TR"
                  onChange={(e) => set({ partyIban: e.currentTarget.value })}
                />
                {kind === "in" && (
                  <small>
                    {t(
                      "Money from a staff member's own IBAN is matched with that staff member's records first.",
                    )}
                  </small>
                )}
              </label>
            )}
            <label className="field flxpos-field">
              <span>{t("Category")}</span>
              <input
                type="text"
                list="flxpay-categories"
                value={d.category}
                onChange={(e) => set({ category: e.currentTarget.value })}
              />
              <datalist id="flxpay-categories">
                {data.categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label className="field flxpos-field">
              <span>{t("Bank transaction no")}</span>
              <input
                type="text"
                className="code"
                value={d.bankRef}
                onChange={(e) => set({ bankRef: e.currentTarget.value })}
              />
              <small>
                {t(
                  "A bank transaction number can be used once; a second entry is refused.",
                )}
              </small>
            </label>
            <label className="field flxpos-field">
              <span>{t("Note")}</span>
              <input
                type="text"
                value={d.note}
                onChange={(e) => set({ note: e.currentTarget.value })}
              />
            </label>
          </div>
          {kind === "transfer" && (
            <p className="flxpos-muted flxpay-gap">
              {t(
                'Cash given to a member of the Accounting role is marked "handed to accounting" by itself.',
              )}
            </p>
          )}
        </FieldGroup>
        {err && <InlineNotice kind="bad">{err}</InlineNotice>}
      </form>
    </Dialog>
  );
}
