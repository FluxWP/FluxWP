import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxPosAccounts, FlxPosSettingsUpdate } from '@fluxwp/graphql/operations';
import { Check, Loading } from '@fluxwp/ui';
import { Field, Input, SaveBar, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Section, useLeaveGuard } from '../parts';
import { Failed, msg, payloadError } from './components';
import type { AccountsData, Settings, TabProps } from './types';

export function SettingsTab({ t, say }: TabProps) {
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxPosAccounts, {});
  const [d, setD] = useState<Settings | null>(null);
  useLeaveGuard(!!d);
  const s = d ?? q.data?.flxPosSettings ?? null;
  const set = (patch: Partial<Settings>) => s && setD({ ...s, ...patch });
  const save = useFlxMutation(FlxPosSettingsUpdate, {
    onSuccess: (r) => {
      const p = r.flxPosSettingsUpdate;
      const error = payloadError(p, t);
      if (!p || error) return say({ kind: 'bad', text: error });
      const old = qc.getQueryData<AccountsData>(flxQueryKey(scope, FlxPosAccounts, {}));
      if (old) qc.setQueryData<AccountsData>(flxQueryKey(scope, FlxPosAccounts, {}), { ...old, flxPosSettings: p.settings });
      setD(null);
      say({ kind: 'ok', text: t('Saved.') });
    },
    onError: (e) => say({ kind: 'bad', text: msg(e, t) }),
  });
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data || !s) return <Failed t={t} error={q.error} />;
  const accounts = q.data.flxPosAccounts;
  const currencies = Array.from(
    new Set(
      accounts.flatMap((a) =>
        a.currencies.length ? a.currencies : (q.data.flxPosProviders.find((p) => p.id === a.provider)?.currencies ?? []),
      ),
    ),
  );
  const route = (c: string) => s.routes.find((r) => r.value === c)?.label ?? '';
  const submit = () =>
    save.mutate({
      input: {
        cardTitle: s.cardTitle,
        cardDesc: s.cardDesc,
        cardAccount: s.cardAccount,
        routes: s.routes.filter((r) => r.label).map((r) => ({ currency: r.value, account: r.label })),
        display: s.display,
        showBrands: s.showBrands,
        blockFallback: s.blockFallback,
        saveLog: s.saveLog,
      },
    });
  return (
    <>
      <Section title={t('Card payment at checkout')}>
        <Field layout="row" label={t('Title')}>
          <Input value={s.cardTitle} onChange={(e) => set({ cardTitle: e.currentTarget.value })} />
        </Field>
        <Field layout="row" label={t('Description')}>
          <Input value={s.cardDesc} onChange={(e) => set({ cardDesc: e.currentTarget.value })} />
        </Field>
        <Field layout="row" label={t('Default POS account')}>
          <SelectField value={s.cardAccount} onValueChange={(cardAccount) => set({ cardAccount })}>
            <SelectOption value="">{t('First active account')}</SelectOption>
            {accounts.map((a) => (
              <SelectOption key={a.id} value={a.id}>
                {a.name}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        <Field layout="row" label={t('Payment page')}>
          <SelectField value={s.display} onValueChange={(display) => set({ display })}>
            {s.displays.map((o) => (
              <SelectOption key={o.value} value={o.value}>
                {o.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
      </Section>
      {currencies.length > 1 && (
        <Section title={t('Account per currency')}>
          {currencies.map((c) => (
            <Field key={c} layout="row" label={c}>
              <SelectField value={route(c)} onValueChange={(label) => set({ routes: [...s.routes.filter((r) => r.value !== c), { value: c, label }] })}>
                <SelectOption value="">{t('Default account')}</SelectOption>
                {accounts.map((a) => (
                  <SelectOption key={a.id} value={a.id}>
                    {a.name}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
          ))}
        </Section>
      )}
      <Section title={t('Display and diagnostics')}>
        <Check switch checked={s.showBrands} onChange={(showBrands) => set({ showBrands })} note={t('Visa, Mastercard and Troy logos next to the card number.')}>
          {t('Show card logos')}
        </Check>
        <Check
          switch
          checked={s.blockFallback}
          onChange={(blockFallback) => set({ blockFallback })}
          note={t('If the checkout block cannot show the card form, the customer goes to the payment page.')}
        >
          {t('Payment page fallback for the checkout block')}
        </Check>
        <Check switch checked={s.saveLog} onChange={(saveLog) => set({ saveLog })} note={t('Provider requests and answers are kept for 7 days with the keys and card masked.')}>
          {t('Keep a technical log')}
        </Check>
      </Section>
      <SaveBar
        label={t('Save settings')}
        busyLabel={t('Saving…')}
        busy={save.isPending}
        dirty={!!d}
        dirtyLabel={t('Unsaved changes')}
        onSave={submit}
        resetLabel={t('Undo')}
        onReset={() => setD(null)}
      />
    </>
  );
}
