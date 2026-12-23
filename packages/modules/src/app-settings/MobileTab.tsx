// Application › Applications: which apps may connect, store links, notifications (Expo push), web view, branded apps.
import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAppAdminMobile, FlxAppAdminMobileSave, FlxAppAdminPushTest } from '@fluxwp/graphql/operations';
import type { FlxAppAdminMobileQuery } from '@fluxwp/graphql/types';
import { Check, Loading } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { Callout, Section } from '../panelParts';
import { FormSave, Lead, LoadError, Meta, payloadError, useScreen } from './common';

type Mobile = FlxAppAdminMobileQuery['flxAppAdminMobile'];
interface AppRow {
  id: string;
  name: string;
  platform: string;
  uris: string;
}
interface Draft {
  genericApp: boolean;
  storeIos: string;
  storeAndroid: string;
  pushEnabled: boolean;
  pushHide: boolean;
  expoToken: string;
  clearExpoToken: boolean;
  embedFront: boolean;
  devRedirects: boolean;
  apps: AppRow[];
}

const blank = (): AppRow => ({ id: '', name: '', platform: 'mobile', uris: '' });
const draftOf = (m: Mobile): Draft => ({
  genericApp: m.genericApp,
  storeIos: m.storeIos,
  storeAndroid: m.storeAndroid,
  pushEnabled: m.pushEnabled,
  pushHide: m.pushHide,
  expoToken: '',
  clearExpoToken: false,
  embedFront: m.embedFront,
  devRedirects: m.devRedirects,
  apps: [...m.apps.map((a) => ({ id: a.id, name: a.name, platform: a.platform, uris: a.redirectUris.join('\n') })), blank()],
});

export function MobileTab() {
  const { t, told, fail } = useScreen();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAppAdminMobile, {});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (q.data && !dirty) setDraft(draftOf(q.data.flxAppAdminMobile));
  }, [q.data, dirty]);

  const save = useFlxMutation(FlxAppAdminMobileSave, {
    onSuccess: (r) => {
      const p = r.flxAppAdminMobileSave;
      const err = payloadError(p?.errors);
      if (!p?.mobile || err) return fail(err ? new Error(err) : null);
      qc.setQueryData(flxQueryKey(scope, FlxAppAdminMobile, {}), { flxAppAdminMobile: p.mobile });
      setDirty(false);
      setDraft(draftOf(p.mobile));
      told(t('Saved.'));
    },
    onError: fail,
  });
  const test = useFlxMutation(FlxAppAdminPushTest, {
    onSuccess: (r) => {
      const p = r.flxAppAdminPushTest;
      const err = payloadError(p?.errors);
      if (!p || err) return fail(err ? new Error(err) : null);
      told(t('Test notification: %1$d sent, %2$d failed, %3$d skipped.', p.sent ?? 0, p.failed ?? 0, p.skipped ?? 0));
    },
    onError: fail,
  });

  if (q.isLoading || (!draft && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !draft) return <LoadError error={q.error} />;
  const m = q.data.flxAppAdminMobile;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => d && { ...d, [k]: v });
    setDirty(true);
  };
  const setApp = (i: number, patch: Partial<AppRow>) => {
    setDraft((d) => d && { ...d, apps: d.apps.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
    setDirty(true);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      input: {
        genericApp: draft.genericApp,
        storeIos: draft.storeIos,
        storeAndroid: draft.storeAndroid,
        pushEnabled: draft.pushEnabled,
        pushHide: draft.pushHide,
        expoToken: draft.expoToken || undefined,
        clearExpoToken: draft.clearExpoToken,
        embedFront: draft.embedFront,
        devRedirects: draft.devRedirects,
        apps: draft.apps.filter((a) => a.id.trim()).map((a) => ({ id: a.id.trim(), name: a.name.trim(), platform: a.platform, redirectUris: a.uris.split(/[\r\n]+/).map((u) => u.trim()).filter(Boolean) })),
      },
    });
  };

  return (
    <form className="flxpp-stack" onSubmit={submit}>
      <Section title={t('Applications')}>
        <Lead>{t('Which apps may connect to this site, store links and notifications.')}</Lead>
        <Field layout="row" label={t('Main FluxWP app')} group help={t('When off, only the branded apps below can connect; open sessions of the main app end at their next refresh.')}>
          <Check checked={draft.genericApp} onChange={(v) => set('genericApp', v)}>
            {t('Allow the FluxWP desktop and mobile app (flx-masaustu, flx-mobil)')}
          </Check>
        </Field>
        <Field layout="row" label={t('Store links')} group>
          <span className="flxas-store">
            <Input type="url" placeholder="https://apps.apple.com/…" aria-label="App Store" value={draft.storeIos} onChange={(e) => set('storeIos', e.currentTarget.value)} />
            <span className="flxpp-note">App Store</span>
            <Input type="url" placeholder="https://play.google.com/…" aria-label="Google Play" value={draft.storeAndroid} onChange={(e) => set('storeAndroid', e.currentTarget.value)} />
            <span className="flxpp-note">Google Play</span>
          </span>
        </Field>
        <Field layout="row" label={t('Notifications')} group help={t('Only needed when enhanced push security is on in the Expo account. The desktop app does not receive push; it shows notifications through sync while open.')}>
          <Check checked={draft.pushEnabled} onChange={(v) => set('pushEnabled', v)}>
            {t('Send push notifications to mobile devices (Expo)')}
          </Check>
          <Check checked={draft.pushHide} onChange={(v) => set('pushHide', v)}>
            {t('Hide content on the lock screen (only the notification type shows)')}
          </Check>
          <p className="flxpp-note">
            {t('Devices: %1$d · notifications on: %2$d', m.deviceCount, m.pushCount)}
            {m.lastPush && ' · ' + t('Last send %1$s: %2$d sent, %3$d failed', m.lastPush.ago, m.lastPush.sent, m.lastPush.failed)}
          </p>
          {m.lastPush?.error && <Callout kind="error">{m.lastPush.error}</Callout>}
          <span className="flxpp-row">
            <Input
              type="password"
              className="flxpp-medium"
              autoComplete="new-password"
              aria-label={t('Expo access token (optional)')}
              placeholder={m.hasExpoToken ? t('Saved (type to replace)') : t('Expo access token (optional)')}
              value={draft.expoToken}
              onChange={(e) => set('expoToken', e.currentTarget.value)}
            />
            <Check checked={draft.clearExpoToken} onChange={(v) => set('clearExpoToken', v)}>
              {t('Delete')}
            </Check>
          </span>
        </Field>
        <Field layout="row" label={t('Web view')} group>
          <Check checked={draft.embedFront} onChange={(v) => set('embedFront', v)}>
            {t('Hide the admin bar on site pages opened in the app')}
          </Check>
        </Field>
        <Field layout="row" label={t('Developer mode')} group help={t('Turn on only on test sites.')}>
          <Check checked={draft.devRedirects} onChange={(v) => set('devRedirects', v)}>
            {t('Allow Expo development redirects (exp://…/--/oauth/callback)')}
          </Check>
        </Field>
      </Section>

      <Section title={t('Branded apps')}>
        <p className="flxpp-note">{t("An app published under the organisation's own name connects to this site only if it is listed here. Usually filled in by the preset.")}</p>
        <ul className="flxpp-list">
          {draft.apps.map((a, i) => (
            <li key={i} className="flxas-brand">
              <Field label="client_id">
                <Input className="flxpp-mono" placeholder="flx-mobil-marka" value={a.id} onChange={(e) => setApp(i, { id: e.currentTarget.value })} />
              </Field>
              <Field label={t('Name')}>
                <Input value={a.name} onChange={(e) => setApp(i, { name: e.currentTarget.value })} />
              </Field>
              <Field label={t('Platform')}>
                <SelectField value={a.platform} onValueChange={(v) => setApp(i, { platform: v })}>
                  <SelectOption value="mobile">{t('Mobile')}</SelectOption>
                  <SelectOption value="desktop">{t('Desktop')}</SelectOption>
                </SelectField>
              </Field>
              <Field label={t('Redirect URIs (one per line)')} className="is-wide">
                <Textarea rows={2} className="flxpp-mono" placeholder="marka://oauth/callback" value={a.uris} onChange={(e) => setApp(i, { uris: e.currentTarget.value })} />
              </Field>
            </li>
          ))}
        </ul>
      </Section>
      <FormSave busy={save.isPending} dirty={dirty}>
        <Button type="button" variant="outline" disabled={test.isPending} onClick={() => test.mutate({})}>
          {t('Send me a test notification')}
        </Button>
      </FormSave>

      <Section title={t('Connection details')}>
        <Meta
          rows={[
            ['bootstrap', [m.bootstrapUrl]],
            ['flx-mobil', ['fluxwp://oauth/callback']],
            ['flx-masaustu', ['http://127.0.0.1:<port>/callback', 'fluxapp://oauth/callback']],
            [t('Active preset'), [m.preset || '—']],
          ]}
        />
      </Section>
    </form>
  );
}
