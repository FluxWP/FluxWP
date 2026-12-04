import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPaymentAccountSave } from '@fluxwp/graphql/operations';
import { Check } from '@fluxwp/ui';
import { CalendarDays, Landmark, UserRound } from 'lucide-react';
import { Dialog, FieldGroup, InlineNotice, msg } from './components';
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
  const [d, setD] = useState<Draft>(() => draftOf(account, data));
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
    <Dialog
      t={t}
      title={account ? t('Edit account') : t('New account')}
      onClose={() => !save.isPending && onClose()}
      wide
      actions={
        <>
          <button type="button" className="btn-ghost" disabled={save.isPending} onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" form="flxpay-account-form" className="btn-primary" disabled={save.isPending}>
            {save.isPending ? t('Saving…') : t('Save')}
          </button>
        </>
      }
    >
      <form
        id="flxpay-account-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending) submit();
        }}
      >
        {account?.source && <InlineNotice kind="info">{t('Came from: %s.', account.source)}</InlineNotice>}
        <FieldGroup icon={Landmark} title={t('Account details')}>
          <div className="flxpos-fields">
            <label className="field flxpos-field">
              <span>{t('Account type')}</span>
              <select value={d.kind} onChange={(e) => set({ kind: e.currentTarget.value })}>
                {kinds.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
            </label>
            {def?.unit ? (
              <label className="field flxpos-field">
                <span>{t('Unit')}</span>
                <input type="text" readOnly value={def.unitLabel || def.unit} />
              </label>
            ) : (
              <label className="field flxpos-field">
                <span>{t('Currency')}</span>
                <select value={d.currency} onChange={(e) => set({ currency: e.currentTarget.value })}>
                  {(currencies.includes(d.currency) ? currencies : [d.currency, ...currencies]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field flxpos-field">
              <span>{t('Name')}</span>
              <input type="text" value={d.name} placeholder={t('Empty: made from the type, bank and owner')} onChange={(e) => set({ name: e.currentTarget.value })} />
            </label>
            <label className="field flxpos-field">
              <span>{def?.iban ? t('IBAN (required)') : t('IBAN')}</span>
              <input
                type="text"
                className="code"
                autoComplete="off"
                spellCheck={false}
                value={d.iban}
                placeholder="TR00 0000 0000 0000 0000 0000 00"
                onChange={(e) => set({ iban: e.currentTarget.value.toUpperCase() })}
              />
            </label>
            <label className="field flxpos-field">
              <span>{t('Bank')}</span>
              <input type="text" value={d.bank} onChange={(e) => set({ bank: e.currentTarget.value })} />
            </label>
            <label className="field flxpos-field">
              <span>{t('Name on the account')}</span>
              <input type="text" value={d.holder} onChange={(e) => set({ holder: e.currentTarget.value })} />
            </label>
          </div>
        </FieldGroup>
        <FieldGroup icon={UserRound} title={t('Owner')}>
          <div className="flxpos-fields">
            <label className="field flxpos-field">
              <span>{t('Owner type')}</span>
              <select value={d.ownerType} onChange={(e) => set({ ownerType: e.currentTarget.value, ownerId: '' })}>
                {data.ownerTypes.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            {d.ownerType !== 'site' && (
              <label className="field flxpos-field">
                <span>{d.ownerType === 'user' ? t('Staff member') : t('Organization or partner')}</span>
                <select value={d.ownerId} onChange={(e) => set({ ownerId: e.currentTarget.value })}>
                  <option value="">{t('Choose…')}</option>
                  {owners.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </FieldGroup>
        <FieldGroup icon={CalendarDays} title={t('Opening and status')}>
          <div className="flxpos-fields">
            <label className="field flxpos-field">
              <span>{t('Opening balance')}</span>
              <input type="text" inputMode="decimal" value={d.opening} placeholder="0" onChange={(e) => set({ opening: e.currentTarget.value })} />
            </label>
            <label className="field flxpos-field">
              <span>{t('Opening date')}</span>
              <input type="date" value={d.openingAt} onChange={(e) => set({ openingAt: e.currentTarget.value })} />
            </label>
            <label className="field flxpos-field flxpay-wide">
              <span>{t('Note')}</span>
              <input type="text" value={d.note} onChange={(e) => set({ note: e.currentTarget.value })} />
            </label>
          </div>
          <div className="flxpos-checks flxpay-gap">
            <Check switch checked={d.active} onChange={(v) => set({ active: v })} note={t('Inactive accounts stay in history but are not offered for new payments.')}>
              {t('Active')}
            </Check>
          </div>
        </FieldGroup>
        {err && <InlineNotice kind="bad">{err}</InlineNotice>}
      </form>
    </Dialog>
  );
}
