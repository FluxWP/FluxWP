// Application › General: access and session lifetime, MCP self-registration, admin sessions, sign-in with code, API key rights.
import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAppAdminSettings, FlxAppAdminSettingsSave } from '@fluxwp/graphql/operations';
import type { FlxAppAdminSettingsQuery } from '@fluxwp/graphql/types';
import { Check, Loading } from '@fluxwp/ui';
import { Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Section } from '../panelParts';
import { FormSave, Lead, LoadError, payloadError, useScreen } from './common';

type Settings = FlxAppAdminSettingsQuery['flxAppAdminSettings'];
type Draft = { accessMinutes: string; refreshDays: string; dynamicClients: boolean; webSession: boolean; otpEnabled: boolean; otpCreate: boolean; otpStaff: boolean; phoneSelfVerify: boolean; keysCap: string };

const draftOf = (s: Settings): Draft => ({
  accessMinutes: String(s.accessMinutes),
  refreshDays: String(s.refreshDays),
  dynamicClients: s.dynamicClients,
  webSession: s.webSession,
  otpEnabled: s.otpEnabled,
  otpCreate: s.otpCreate,
  otpStaff: s.otpStaff,
  phoneSelfVerify: s.phoneSelfVerify,
  keysCap: s.keysCap,
});

export function GeneralTab() {
  const { t, told, fail } = useScreen();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAppAdminSettings, {});
  const [draft, setDraft] = useState<Draft | null>(() => (q.data ? draftOf(q.data.flxAppAdminSettings) : null));
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (q.data && !dirty) setDraft(draftOf(q.data.flxAppAdminSettings));
  }, [q.data, dirty]);

  const save = useFlxMutation(FlxAppAdminSettingsSave, {
    onSuccess: (r) => {
      const p = r.flxAppAdminSettingsSave;
      const err = payloadError(p?.errors);
      if (!p?.settings || err) return fail(err ? new Error(err) : null);
      qc.setQueryData(flxQueryKey(scope, FlxAppAdminSettings, {}), { flxAppAdminSettings: p.settings });
      setDirty(false);
      told(t('Saved.'));
    },
    onError: fail,
  });

  if (q.isLoading || (!draft && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !draft) return <LoadError error={q.error} />;
  const s = q.data.flxAppAdminSettings;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => d && { ...d, [k]: v });
    setDirty(true);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      input: {
        accessMinutes: Number.parseInt(draft.accessMinutes, 10) || 60,
        refreshDays: Number.parseInt(draft.refreshDays, 10) || 60,
        dynamicClients: draft.dynamicClients,
        webSession: draft.webSession,
        otpEnabled: draft.otpEnabled,
        otpCreate: draft.otpCreate,
        otpStaff: draft.otpStaff,
        phoneSelfVerify: draft.phoneSelfVerify,
        keysCap: draft.keysCap,
      },
    });
  };

  return (
    <form onSubmit={submit}>
      <Section title={t('General')}>
        <Lead>{t('Sign-in, session and panel settings for the desktop (macOS, Windows) and mobile (iOS, Android) app.')}</Lead>
        <Field layout="row" label={t('Access token lifetime')} group>
          <span className="flxpp-row">
            <Input type="number" min={5} max={1440} className="flxpp-short" aria-label={t('Access token lifetime')} value={draft.accessMinutes} onChange={(e) => set('accessMinutes', e.currentTarget.value)} />
            {t('minutes')}
          </span>
        </Field>
        <Field layout="row" label={t('Session lifetime (when unused)')} group help={t('The period renews while the app is used; after this many days without use, sign-in is required again.')}>
          <span className="flxpp-row">
            <Input type="number" min={1} max={365} className="flxpp-short" aria-label={t('Session lifetime (when unused)')} value={draft.refreshDays} onChange={(e) => set('refreshDays', e.currentTarget.value)} />
            {t('days')}
          </span>
        </Field>
        <Field layout="row" label={t('MCP clients')} group>
          <Check checked={draft.dynamicClients} onChange={(v) => set('dynamicClients', v)}>
            {t('Allow self-registration (MCP clients such as Claude connect via OAuth; every connection still needs your approval)')}
          </Check>
        </Field>
        <Field layout="row" label={t('Admin session')} group>
          <Check checked={draft.webSession} onChange={(v) => set('webSession', v)}>
            {t('Let the app open menus without a native screen as admin pages (one-time sign-in link)')}
          </Check>
        </Field>
        <Field
          layout="row"
          label={t('Sign in with code')}
          group
          help={t('Phone codes go out through Flux Call Center (WhatsApp) when that channel is available; otherwise the code is emailed to the account. A phone code signs in only the account whose saved number is exactly that full number. Donations and orders never open or claim an account.')}
        >
          <Check checked={draft.otpEnabled} onChange={(v) => set('otpEnabled', v)}>
            {t('Let donors sign in with a code sent to their email, or to the phone number saved on their account')}
          </Check>
          <Check checked={draft.otpCreate} onChange={(v) => set('otpCreate', v)}>
            {t('Create a customer account for an email after its sign-in code is confirmed')}
          </Check>
          <Check checked={draft.otpStaff} onChange={(v) => set('otpStaff', v)}>
            {t('Let staff sign in with a code too (not recommended; staff use OAuth in the browser)')}
          </Check>
        </Field>
        <Field
          layout="row"
          label={t('Own phone number')}
          group
          help={t('The code is sent only to that phone (WhatsApp or an SMS provider), never by email. People who can edit posts keep an administrator-managed number unless staff code sign-in is turned on.')}
        >
          <Check checked={draft.phoneSelfVerify} onChange={(v) => set('phoneSelfVerify', v)}>
            {t('Let a signed-in donor confirm a phone number and save it on their account')}
          </Check>
        </Field>
        <Field layout="row" id="flxas-kc" label={t('Can create API keys')}>
          <SelectField className="flxpp-medium" value={draft.keysCap} onValueChange={(v) => set('keysCap', v)}>
            {s.keysCapChoices.map((c) => (
              <SelectOption key={c.key} value={c.key}>
                {c.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        <FormSave busy={save.isPending} dirty={dirty} />
      </Section>
    </form>
  );
}
