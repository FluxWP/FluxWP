import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPosAccountSave } from '@fluxwp/graphql/operations';
import { Check } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { CreditCard, Globe, Info, KeyRound, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { FieldGroup, FormSheet, Note, useLeaveGuard } from '../parts';
import { EditorButtons, msg } from './components';
import type { Translate } from './i18n';
import type { Account, Provider, Settings } from './types';

interface Draft {
  id: string;
  provider: string;
  label: string;
  enabled: boolean;
  test: boolean;
  mode: string;
  creds: Record<string, string>;
  currencies: string[];
  installments: { count: number; rate: string }[];
  instMin: string;
  title: string;
  display: string;
}

const draftOf = (a: Account | null, p: Provider): Draft => ({
  id: a?.id ?? '',
  provider: p.id,
  label: a?.label ?? '',
  enabled: a ? a.enabled : true,
  test: a ? a.test : true,
  mode: a?.mode || p.modes[0]?.value || '',
  creds: Object.fromEntries([
    ...p.fields.map((f) => [f.key, f.secret ? '' : (a?.creds.find((c) => c.key === f.key)?.value ?? f.defaultValue)] as const),
    ...(a?.creds.filter((c) => c.key.startsWith('url_')).map((c) => [c.key, c.value] as const) ?? []),
  ]),
  currencies: a?.currencies ?? [],
  installments: (a?.installments ?? []).map((i) => ({ count: i.count, rate: String(i.rate) })),
  instMin: a && a.instMin ? String(a.instMin) : '',
  title: a?.title ?? '',
  display: a?.display ?? '',
});

export function AccountEditor({
  t,
  account,
  provider: p,
  settings,
  onClose,
  onSaved,
}: {
  t: Translate;
  account: Account | null;
  provider: Provider;
  settings: Settings;
  onClose: () => void;
  onSaved: (accounts: Account[], isNew: boolean) => void;
}) {
  const [first] = useState<Draft>(() => draftOf(account, p));
  const [d, setD] = useState<Draft>(first);
  useLeaveGuard(d !== first);
  const [err, setErr] = useState('');
  const set = (patch: Partial<Draft>) => setD((o) => ({ ...o, ...patch }));
  const save = useFlxMutation(FlxPosAccountSave, {
    onSuccess: (r) => {
      const x = r.flxPosAccountSave;
      if (!x) return setErr(t('The action could not be completed.'));
      if (x.errors.length) return setErr(x.errors.map((e) => e.message).join(' '));
      onSaved(x.accounts, !account);
    },
    onError: (e) => setErr(msg(e, t)),
  });
  const submit = () => {
    setErr('');
    save.mutate({
      input: {
        ...(d.id ? { id: d.id } : {}),
        provider: d.provider,
        label: d.label.trim(),
        enabled: d.enabled,
        test: d.test,
        mode: d.mode,
        creds: Object.entries(d.creds).map(([key, value]) => ({ key, value: value.trim() })),
        currencies: d.currencies,
        installments: d.installments
          .filter((i) => i.count >= 2 && i.rate.trim() !== '')
          .map((i) => ({ count: i.count, rate: Number(i.rate.replace(',', '.')) || 0 })),
        instMin: Number(d.instMin.replace(',', '.')) || 0,
        title: d.title.trim(),
        display: d.display,
      },
    });
  };
  const saved = (key: string) => account?.creds.find((c) => c.key === key);
  const cardCaps = p.caps.includes('installment');
  return (
    <FormSheet
      title={(account ? t('Edit POS account') : t('New POS account')) + ' · ' + p.name}
      size="lg"
      busy={save.isPending}
      onClose={onClose}
      footer={<EditorButtons t={t} form="flxpos-account-form" busy={save.isPending} onClose={onClose} />}
    >
      <form
        id="flxpos-account-form"
        className="flxpt-stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending) submit();
        }}
      >
        {p.notes && <Note>{p.notes}</Note>}
        <FieldGroup icon={KeyRound} title={t('Account details')}>
          <div className="flxpt-fields">
            <Field label={t('Name in the panel')}>
              <Input value={d.label} placeholder={p.name} onChange={(e) => set({ label: e.currentTarget.value })} />
            </Field>
            {p.modes.length > 1 && (
              <Field label={t('Payment model')}>
                <SelectField value={d.mode} onValueChange={(mode) => set({ mode })}>
                  {p.modes.map((m) => (
                    <SelectOption key={m.value} value={m.value}>
                      {m.label}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
            )}
            {p.fields.map((f) => {
              const sv = saved(f.key);
              return (
                <Field key={f.key} label={f.label} help={f.help || undefined}>
                  <Input
                    type={f.secret ? 'password' : 'text'}
                    className="flxpos-code"
                    autoComplete={f.secret ? 'new-password' : 'off'}
                    value={d.creds[f.key] ?? ''}
                    placeholder={f.secret && sv?.isSet ? t('Saved (%s). Leave empty to keep it.', sv.mask) : ''}
                    onChange={(e) => set({ creds: { ...d.creds, [f.key]: e.currentTarget.value } })}
                  />
                </Field>
              );
            })}
          </div>
        </FieldGroup>
        <FieldGroup icon={SlidersHorizontal} title={t('Account status')}>
          <div className="flxpt-fields">
            <Check switch checked={d.enabled} onChange={(enabled) => set({ enabled })} note={t('Customers can pay with this account.')}>
              {t('On')}
            </Check>
            <Check switch checked={d.test} onChange={(test) => set({ test })} note={t('Uses the provider test server; no real money moves.')}>
              {t('Test mode')}
            </Check>
          </div>
        </FieldGroup>
        {p.currencies.length > 1 && (
          <FieldGroup icon={Globe} title={t('Currencies (none chosen = all)')}>
            <div className="flxpt-row">
              {p.currencies.map((c) => (
                <Check
                  key={c}
                  checked={d.currencies.includes(c)}
                  onChange={(v) => set({ currencies: v ? [...d.currencies, c] : d.currencies.filter((x) => x !== c) })}
                >
                  {c}
                </Check>
              ))}
            </div>
          </FieldGroup>
        )}
        {cardCaps && (
          <FieldGroup icon={CreditCard} title={t('Installments')}>
            <p className="flxpt-muted">{t('Extra charge in percent for each installment count. Empty table = single payment only.')}</p>
            {d.installments.map((row, i) => (
              <div key={i} className="flxpos-inst">
                <Input
                  type="number"
                  min={2}
                  max={36}
                  value={row.count}
                  aria-label={t('Installment count')}
                  onChange={(e) =>
                    set({ installments: d.installments.map((x, j) => (j === i ? { ...x, count: Number(e.currentTarget.value) } : x)) })
                  }
                />
                <span>{t('installments')}</span>
                <Input
                  inputMode="decimal"
                  value={row.rate}
                  aria-label={t('Extra charge (%)')}
                  onChange={(e) => set({ installments: d.installments.map((x, j) => (j === i ? { ...x, rate: e.currentTarget.value } : x)) })}
                />
                <span>%</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('Remove')}
                  title={t('Remove')}
                  onClick={() => set({ installments: d.installments.filter((_x, j) => j !== i) })}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            ))}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => set({ installments: [...d.installments, { count: (d.installments.at(-1)?.count ?? 1) + 1, rate: '0' }] })}
              >
                <Plus aria-hidden="true" />
                {t('Add installment')}
              </Button>
            </div>
            <div className="flxpt-fields">
              <Field label={t('Smallest amount with installments')}>
                <Input inputMode="decimal" className="flxpos-money" value={d.instMin} onChange={(e) => set({ instMin: e.currentTarget.value })} />
              </Field>
            </div>
          </FieldGroup>
        )}
        <FieldGroup icon={CreditCard} title={t('Card payment at checkout')}>
          <div className="flxpt-fields">
            <Field label={t('Name at checkout (optional)')}>
              <Input value={d.title} placeholder={settings.cardTitle} onChange={(e) => set({ title: e.currentTarget.value })} />
            </Field>
            <Field label={t('Payment page')}>
              <SelectField value={d.display} onValueChange={(display) => set({ display })}>
                <SelectOption value="">{t('General setting')}</SelectOption>
                {settings.displays.map((o) => (
                  <SelectOption key={o.value} value={o.value}>
                    {o.label}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
          </div>
        </FieldGroup>
        {account?.notifyUrl && (
          <FieldGroup icon={Info} title={t('Provider notifications')}>
            <Field label={t('Notification address (give it to the provider if it asks)')}>
              <Input className="flxpos-code" readOnly value={account.notifyUrl} onFocus={(e) => e.currentTarget.select()} />
            </Field>
          </FieldGroup>
        )}
        {err && <Note kind="bad">{err}</Note>}
      </form>
    </FormSheet>
  );
}
