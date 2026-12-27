import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxPaymentSlip, FlxPaymentSlipSave } from '@fluxwp/graphql/operations';
import { Check, Loading } from '@fluxwp/ui';
import { Button, ColorField, Field, Input, SaveBar, Textarea } from '@fluxwp/ui/reui';
import { ExternalLink } from 'lucide-react';
import { Section, useLeaveGuard } from '../parts';
import { Failed, msg, payloadError } from './components';
import type { SlipSettings, TabProps } from './types';

/** Payments › Receipt: one switch, where it is sent, and the few texts the site does not know by itself. */
export function SlipTab({ t, say }: TabProps) {
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxPaymentSlip, {});
  const [d, setD] = useState<SlipSettings | null>(null);
  useLeaveGuard(!!d);
  const s = d ?? q.data?.flxPaymentSlip ?? null;
  const set = (patch: Partial<SlipSettings>) => s && setD({ ...s, ...patch });
  const save = useFlxMutation(FlxPaymentSlipSave, {
    onSuccess: (r) => {
      const p = r.flxPaymentSlipSave;
      const error = payloadError(p, t);
      if (!p || error) return say({ kind: 'bad', text: error });
      qc.setQueryData(flxQueryKey(scope, FlxPaymentSlip, {}), { flxPaymentSlip: p.settings });
      setD(null);
      say({ kind: 'ok', text: t('Saved.') });
    },
    onError: (e) => say({ kind: 'bad', text: msg(e, t) }),
  });
  if (q.isLoading) return <Loading />;
  if (q.isError || !s) return <Failed t={t} error={q.error} />;
  const submit = () => {
    const { on, orders, whatsapp, email, prefix, color, accent, signer, signerTitle, thanks, note } = s;
    save.mutate({ input: { on, orders, whatsapp, email, prefix, color, accent, signer, signerTitle, thanks, note } });
  };
  return (
    <>
      <Section title={t('Receipt')}>
        <Check
          switch
          checked={s.on}
          onChange={(on) => set({ on })}
          note={t('A numbered receipt with a link and a PDF. Name, logo and colours come from your site. It does not replace an official document; you can add one to each payment.')}
        >
          {t('Make a receipt for paid payments')}
        </Check>
        {s.donations && (
          <Check switch checked={s.orders} disabled={!s.on} onChange={(orders) => set({ orders })} note={t('Off: only donations get a receipt.')}>
            {t('Product orders too')}
          </Check>
        )}
        <Check switch checked={s.whatsapp} disabled={!s.on} onChange={(whatsapp) => set({ whatsapp })}>
          {t('Send by WhatsApp when the payment is confirmed')}
        </Check>
        <Check switch checked={s.email} disabled={!s.on} onChange={(email) => set({ email })}>
          {t('Send by e-mail when the payment is confirmed')}
        </Check>
      </Section>
      <Section title={t('On the receipt')}>
        <Field layout="row" label={t('Name at the bottom')}>
          <Input value={s.signer} placeholder={s.orgName} onChange={(e) => set({ signer: e.currentTarget.value })} />
        </Field>
        <Field layout="row" label={t('Title under the name')}>
          <Input value={s.signerTitle} onChange={(e) => set({ signerTitle: e.currentTarget.value })} />
        </Field>
        <Field layout="row" label={t('Thank-you text')} help={t('Empty: a short thank-you that fits the payment.')}>
          <Textarea rows={3} value={s.thanks} onChange={(e) => set({ thanks: e.currentTarget.value })} />
        </Field>
        <Field layout="row" label={t('Small text at the bottom')}>
          <Textarea rows={3} value={s.note} placeholder={s.noteHolder} onChange={(e) => set({ note: e.currentTarget.value })} />
        </Field>
        <Field layout="row" label={t('Header colour')} help={t('Empty: the dark colour of your site.')}>
          <ColorField value={s.color} fallback={s.colorHolder} onValueChange={(color) => set({ color })} />
        </Field>
        <Field layout="row" label={t('Second colour')} help={t('Empty: the accent colour of your site.')}>
          <ColorField value={s.accent} fallback={s.accentHolder} onValueChange={(accent) => set({ accent })} />
        </Field>
        <Field layout="row" label={t('Letters before the number')}>
          <Input value={s.prefix} maxLength={8} onChange={(e) => set({ prefix: e.currentTarget.value })} />
        </Field>
        <div className="flxpt-row">
          <Button asChild variant="outline">
            <a href={s.sampleUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden="true" />
              {t('Open a sample')}
            </a>
          </Button>
          {d ? <span className="flxpt-muted">{t('The sample shows the saved settings.')}</span> : null}
        </div>
        {!s.pdf && <p className="flxpt-muted">{t('Flux Certificates is not active: the receipt has a page but no PDF.')}</p>}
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
