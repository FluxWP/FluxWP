import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPaymentMoveSave } from '@fluxwp/graphql/operations';
import { Check, DatePicker } from '@fluxwp/ui';
import { Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ArrowLeftRight, FileText } from 'lucide-react';
import { FieldGroup, FormSheet, Note, useLeaveGuard } from '../parts';
import { EditorButtons, msg } from './components';
import type { Translate } from './i18n';
import type { Ledger, Move } from './types';

export type MoveKind = 'in' | 'out' | 'transfer';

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
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
  const [first] = useState<Draft>(() => ({
    from: move?.fromAccount ?? 0,
    to: move?.toAccount ?? 0,
    amount: move?.amount ?? '',
    toAmount: move?.toAmountLabel ? move.toAmount : '',
    date: move?.date || today(),
    bankRef: move?.bankRef ?? '',
    category: move?.category ?? '',
    party: move?.party ?? '',
    partyIban: move?.partyIban ?? '',
    note: move?.note ?? '',
    pending: move?.status === 'pending',
  }));
  const [d, setD] = useState<Draft>(first);
  useLeaveGuard(d !== first);
  const [err, setErr] = useState('');
  const set = (patch: Partial<Draft>) => setD((o) => ({ ...o, ...patch }));
  const locked = !!move?.auto;
  const usable = data.items.filter((a) => a.active || a.databaseId === d.from || a.databaseId === d.to);
  const fa = data.items.find((a) => a.databaseId === d.from);
  const ta = data.items.find((a) => a.databaseId === d.to);
  const otherCurrency = kind === 'transfer' && fa && ta && fa.currency !== ta.currency;
  const titles: Record<MoveKind, [string, string]> = {
    in: [t('New income'), t('Edit income')],
    out: [t('New expense'), t('Edit expense')],
    transfer: [t('New transfer'), t('Edit transfer')],
  };

  const save = useFlxMutation(FlxPaymentMoveSave, {
    onSuccess: (r) => {
      const x = r.flxPaymentMoveSave;
      if (!x) return setErr(t('The action could not be completed.'));
      if (x.errors.length) return setErr(x.errors.map((e) => e.message).join(' '));
      onSaved(x.message);
    },
    onError: (e) => setErr(msg(e, t)),
  });
  const submit = () => {
    setErr('');
    save.mutate({
      input: {
        ...(move ? { id: move.databaseId } : {}),
        kind,
        fromAccount: kind === 'in' ? 0 : d.from,
        toAccount: kind === 'out' ? 0 : d.to,
        amount: d.amount.trim(),
        toAmount: otherCurrency ? d.toAmount.trim() : '',
        date: d.date,
        bankRef: d.bankRef.trim(),
        category: d.category.trim(),
        party: d.party.trim(),
        partyIban: kind === 'transfer' ? '' : d.partyIban.trim(),
        note: d.note.trim(),
        pending: d.pending,
      },
    });
  };
  const accountSelect = (label: string, value: number, onChange: (v: number) => void) => (
    <Field label={label}>
      <SelectField value={value} disabled={locked} onValueChange={(v) => onChange(Number(v))}>
        <SelectOption value={0}>{t('Choose…')}</SelectOption>
        {usable.map((a) => (
          <SelectOption key={a.databaseId} value={a.databaseId}>
            {a.name} ({a.balanceLabel})
          </SelectOption>
        ))}
      </SelectField>
    </Field>
  );

  return (
    <FormSheet
      title={titles[kind][move ? 1 : 0] + (move ? ' · ' + move.ref : '')}
      size="lg"
      busy={save.isPending}
      onClose={onClose}
      footer={<EditorButtons t={t} form="flxpay-move-form" busy={save.isPending} onClose={onClose} />}
    >
      <form
        id="flxpay-move-form"
        className="flxpt-stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending) submit();
        }}
      >
        {locked && <Note>{t('This move was written by %s; only its description can change here.', move?.linkLabel || t('another package'))}</Note>}
        <FieldGroup icon={ArrowLeftRight} title={t('Money')}>
          <div className="flxpt-fields">
            {kind !== 'in' && accountSelect(kind === 'transfer' ? t('From account') : t('Paid from'), d.from, (from) => set({ from }))}
            {kind !== 'out' && accountSelect(kind === 'transfer' ? t('To account') : t('Paid into'), d.to, (to) => set({ to }))}
            <Field label={t('Amount') + ((fa ?? ta) ? ' (' + (fa ?? ta)!.currency + ')' : '')}>
              <Input inputMode="decimal" className="flxpos-money" value={d.amount} disabled={locked} placeholder="0,00" onChange={(e) => set({ amount: e.currentTarget.value })} />
            </Field>
            {otherCurrency && (
              <Field label={t('Amount that reached %s (%s)', ta!.name, ta!.currency)}>
                <Input inputMode="decimal" className="flxpos-money" value={d.toAmount} disabled={locked} onChange={(e) => set({ toAmount: e.currentTarget.value })} />
              </Field>
            )}
            <Field label={t('Date')}>
              <DatePicker value={d.date} disabled={locked} required placeholder={t('Choose…')} onChange={(date) => set({ date })} />
            </Field>
          </div>
          {!locked && (
            <Check checked={d.pending} onChange={(pending) => set({ pending })} note={t('A pending move does not count in the balance until it is confirmed.')}>
              {t('Not confirmed yet')}
            </Check>
          )}
        </FieldGroup>
        <FieldGroup icon={FileText} title={t('Description')}>
          <div className="flxpt-fields">
            <Field label={kind === 'in' ? t('Who paid') : kind === 'out' ? t('Paid to') : t('Handed over by')}>
              <Input value={d.party} onChange={(e) => set({ party: e.currentTarget.value })} />
            </Field>
            {kind !== 'transfer' && (
              <Field
                label={kind === 'in' ? t('Sender IBAN') : t('Receiver IBAN')}
                help={kind === 'in' ? t("Money from a staff member's own IBAN is matched with that staff member's records first.") : undefined}
              >
                <Input className="flxpos-code" value={d.partyIban} placeholder="TR" onChange={(e) => set({ partyIban: e.currentTarget.value })} />
              </Field>
            )}
            <Field label={t('Category')}>
              <Input list="flxpay-categories" value={d.category} onChange={(e) => set({ category: e.currentTarget.value })} />
            </Field>
            <Field label={t('Bank transaction no')} help={t('A bank transaction number can be used once; a second entry is refused.')}>
              <Input className="flxpos-code" value={d.bankRef} onChange={(e) => set({ bankRef: e.currentTarget.value })} />
            </Field>
            <Field label={t('Note')} className="is-wide">
              <Input value={d.note} onChange={(e) => set({ note: e.currentTarget.value })} />
            </Field>
          </div>
          <datalist id="flxpay-categories">
            {data.categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          {kind === 'transfer' && <p className="flxpt-muted">{t('Cash given to a member of the Accounting role is marked "handed to accounting" by itself.')}</p>}
        </FieldGroup>
        {err && <Note kind="bad">{err}</Note>}
      </form>
    </FormSheet>
  );
}
