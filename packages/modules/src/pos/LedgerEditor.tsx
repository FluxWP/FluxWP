import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPaymentAccountSave } from '@fluxwp/graphql/operations';
import { Check, DatePicker } from '@fluxwp/ui';
import { Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { CalendarDays, Landmark, UserRound } from 'lucide-react';
import { FieldGroup, FormSheet, Note, useLeaveGuard } from '../parts';
import { EditorButtons, msg } from './components';
import type { Translate } from './i18n';
import type { Ledger, LedgerAccount } from './types';

interface Draft {
  kind: string;
  name: string;
  currency: string;
  iban: string;
  bank: string;
  holder: string;
  ownerType: string;
  ownerId: string;
  opening: string;
  openingAt: string;
  active: boolean;
  note: string;
}

const draftOf = (a: LedgerAccount | null, d: Ledger): Draft => ({
  kind: a?.kind ?? d.kinds[0]?.value ?? 'bank',
  name: a?.name ?? '',
  currency: a?.currency ?? 'TRY',
  iban: a?.ibanDisplay ?? '',
  bank: a?.bank ?? '',
  holder: a?.holder ?? '',
  ownerType: a?.ownerType ?? 'site',
  ownerId: a && a.ownerId ? String(a.ownerId) : '',
  opening: a?.opening ?? '',
  openingAt: a?.openingAt ?? '',
  active: a ? a.active : true,
  note: a?.note ?? '',
});

/** Add or edit one account. */
export function LedgerEditor({
  t,
  data,
  account,
  onClose,
  onSaved,
}: {
  t: Translate;
  data: Ledger;
  account: LedgerAccount | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [first] = useState<Draft>(() => draftOf(account, data));
  const [d, setD] = useState<Draft>(first);
  useLeaveGuard(d !== first);
  const [err, setErr] = useState('');
  const set = (patch: Partial<Draft>) => setD((o) => ({ ...o, ...patch }));
  const def = data.kindDefs.find((k) => k.key === d.kind);
  const units = new Set(data.kindDefs.map((k) => k.unit).filter(Boolean));
  const currencies = data.currencies.filter((c) => !units.has(c));
  // The account's own kind stays choosable even when it was switched off.
  const kinds = account && !data.kinds.some((k) => k.value === account.kind) ? [...data.kinds, { value: account.kind, label: account.kindLabel }] : data.kinds;
  const owners = d.ownerType === 'user' ? data.users : d.ownerType === 'partner' ? data.partners : [];

  const save = useFlxMutation(FlxPaymentAccountSave, {
    onSuccess: (r) => {
      const x = r.flxPaymentAccountSave;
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
        ...(account ? { id: account.databaseId } : {}),
        kind: d.kind,
        name: d.name.trim(),
        currency: def?.unit || d.currency,
        iban: d.iban.trim(),
        bank: d.bank.trim(),
        holder: d.holder.trim(),
        ownerType: d.ownerType,
        ownerId: d.ownerType === 'site' ? 0 : Number(d.ownerId) || 0,
        opening: d.opening.trim().replace(',', '.'),
        openingAt: d.openingAt,
        active: d.active,
        note: d.note.trim(),
      },
    });
  };

  return (
    <FormSheet
      title={account ? t('Edit account') : t('New account')}
      size="lg"
      busy={save.isPending}
      onClose={onClose}
      footer={<EditorButtons t={t} form="flxpay-account-form" busy={save.isPending} onClose={onClose} />}
    >
      <form
        id="flxpay-account-form"
        className="flxpt-stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending) submit();
        }}
      >
        {account?.source && <Note>{t('Came from: %s.', account.source)}</Note>}
        <FieldGroup icon={Landmark} title={t('Account details')}>
          <div className="flxpt-fields">
            <Field label={t('Account type')}>
              <SelectField value={d.kind} onValueChange={(kind) => set({ kind })}>
                {kinds.map((k) => (
                  <SelectOption key={k.value} value={k.value}>
                    {k.label}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
            {def?.unit ? (
              <Field label={t('Unit')}>
                <Input readOnly value={def.unitLabel || def.unit} />
              </Field>
            ) : (
              <Field label={t('Currency')}>
                <SelectField value={d.currency} onValueChange={(currency) => set({ currency })}>
                  {(currencies.includes(d.currency) ? currencies : [d.currency, ...currencies]).map((c) => (
                    <SelectOption key={c} value={c}>
                      {c}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
            )}
            <Field label={t('Name')}>
              <Input value={d.name} placeholder={t('Empty: made from the type, bank and owner')} onChange={(e) => set({ name: e.currentTarget.value })} />
            </Field>
            <Field label={def?.iban ? t('IBAN (required)') : t('IBAN')}>
              <Input
                className="flxpos-code"
                autoComplete="off"
                spellCheck={false}
                value={d.iban}
                placeholder="TR00 0000 0000 0000 0000 0000 00"
                onChange={(e) => set({ iban: e.currentTarget.value.toUpperCase() })}
              />
            </Field>
            <Field label={t('Bank')}>
              <Input value={d.bank} onChange={(e) => set({ bank: e.currentTarget.value })} />
            </Field>
            <Field label={t('Name on the account')}>
              <Input value={d.holder} onChange={(e) => set({ holder: e.currentTarget.value })} />
            </Field>
          </div>
        </FieldGroup>
        <FieldGroup icon={UserRound} title={t('Owner')}>
          <div className="flxpt-fields">
            <Field label={t('Owner type')}>
              <SelectField value={d.ownerType} onValueChange={(ownerType) => set({ ownerType, ownerId: '' })}>
                {data.ownerTypes.map((o) => (
                  <SelectOption key={o.value} value={o.value}>
                    {o.label}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
            {d.ownerType !== 'site' && (
              <Field label={d.ownerType === 'user' ? t('Staff member') : t('Organization or partner')}>
                <SelectField value={d.ownerId} onValueChange={(ownerId) => set({ ownerId })}>
                  <SelectOption value="">{t('Choose…')}</SelectOption>
                  {owners.map((o) => (
                    <SelectOption key={o.value} value={o.value}>
                      {o.label}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
            )}
          </div>
        </FieldGroup>
        <FieldGroup icon={CalendarDays} title={t('Opening and status')}>
          <div className="flxpt-fields">
            <Field label={t('Opening balance')}>
              <Input inputMode="decimal" className="flxpos-money" value={d.opening} placeholder="0" onChange={(e) => set({ opening: e.currentTarget.value })} />
            </Field>
            <Field label={t('Opening date')}>
              <DatePicker value={d.openingAt} placeholder={t('Choose…')} onChange={(openingAt) => set({ openingAt })} />
            </Field>
            <Field label={t('Note')} className="is-wide">
              <Input value={d.note} onChange={(e) => set({ note: e.currentTarget.value })} />
            </Field>
          </div>
          <Check switch checked={d.active} onChange={(active) => set({ active })} note={t('Inactive accounts stay in history but are not offered for new payments.')}>
            {t('Active')}
          </Check>
        </FieldGroup>
        {err && <Note kind="bad">{err}</Note>}
      </form>
    </FormSheet>
  );
}
