// FluxWP Panel connection form (server URL, site key, post-update check, automatic updates, usage data). Settings shows it always; Packages shows it when the server cannot be
// reached and no FluxWP package is listed.
import { Check } from '@fluxwp/ui';
import { Button, Card, CardContent, CardHeader, CardTitle, Field, Input } from '@fluxwp/ui/reui';
import { useEffect, useState, type FormEvent } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxSetupSettingsSave } from '@fluxwp/graphql/operations';
import type { FlxSetupSettingsScreenQuery } from '@fluxwp/graphql/types';
import { errorText, useSetup, type Notice } from './shared';

type Settings = FlxSetupSettingsScreenQuery['flxSetupSettings'];

export function ConnectionForm({ s, onNotice }: { s: Settings; onNotice: (n: Notice) => void }) {
  const { t, refresh } = useSetup();
  const [form, setForm] = useState({ server: s.server, key: '', clearKey: false, auto: s.auto, health: s.health, usage: s.usage });
  useEffect(() => setForm({ server: s.server, key: '', clearKey: false, auto: s.auto, health: s.health, usage: s.usage }), [s]);
  const fail = (e: unknown) => onNotice({ kind: 'error', text: errorText(e, t('The action could not be completed.')) });
  const save = useFlxMutation(FlxSetupSettingsSave, {
    onSuccess: (r) => {
      const p = r.flxSetupSettingsSave;
      if (!p) return fail(null);
      if (p.errors.length) return onNotice({ kind: 'error', text: p.errors.map((e) => e.message).join(' ') });
      onNotice({ kind: 'success', text: t('Settings saved and updates checked.') });
      void refresh();
    },
    onError: fail,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      input: {
        ...(s.serverFromConfig ? {} : { server: form.server }),
        ...(s.keyFromConfig ? {} : { key: form.key, clearKey: form.clearKey }),
        auto: form.auto,
        health: form.health,
        ...(s.usageAvailable ? { usage: form.usage } : {}),
      },
    });
  };
  const check = (key: 'auto' | 'health' | 'usage', label: string) => (
    <Check checked={form[key]} onChange={(on) => setForm({ ...form, [key]: on })}>{label}</Check>
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t('Connection')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="flxk-fields" onSubmit={submit}>
          {s.serverFromConfig ? (
            <Field layout="row" group label={t('Server URL')} help={t('Set by the FLX_UPDATE_SERVER constant in wp-config.php.')}>
              <code>{s.effectiveServer}</code>
            </Field>
          ) : (
            <Field layout="row" label={t('Server URL')} help={t('Leave empty to use the default server. https only.')}>
              <Input type="url" value={form.server} placeholder={s.defaultServer} onChange={(e) => setForm({ ...form, server: e.target.value })} />
            </Field>
          )}
          {s.keyFromConfig ? (
            <Field layout="row" group label={t('Site key')} help={t('Set by the FLX_UPDATE_KEY constant in wp-config.php.')}>
              <code>••••••••</code>
            </Field>
          ) : (
            <Field
              layout="row"
              label={t('Site key')}
              help={
                <>
                  {s.hasKey && (
                    <Check checked={form.clearKey} onChange={(on) => setForm({ ...form, clearKey: on })}>
                      {t('Remove key')}
                    </Check>
                  )}
                  {t('Optional. Public packages need no key; for private packages, get one from the update server panel (/admin) with "Add site". Give each site its own key.')}
                </>
              }
            >
              <Input
                type="password"
                autoComplete="off"
                value={form.key}
                placeholder={s.hasKey ? t('Saved (type a new key to change it)') : 'flxu_…'}
                onChange={(e) => setForm({ ...form, key: e.target.value })}
              />
            </Field>
          )}
          <Field layout="row" group label={t('Post-update check')} help={t('Only HTTP 500 (critical error) triggers a rollback; network or firewall errors do not.')}>
            {check('health', t('Check that the site still loads after updating; roll the package back if it fails'))}
          </Field>
          <Field layout="row" group label={t('Automatic updates')} help={t('When this is off, WordPress\'s per-plugin "Enable auto-updates" setting applies.')}>
            {check('auto', t('Install new versions of FluxWP packages automatically'))}
          </Field>
          {s.usageAvailable && (
            <Field
              layout="row"
              group
              label={t('Usage data')}
              help={
                <>
                  {t(
                    'Update checks always send the site address; the server also looks up the country from the IP and does not store the IP (mandatory record). When on, update checks also send the WordPress and PHP version, time zone and language, and FluxWP plugin versions and errors are sent anonymously. When off, only what updates need is sent and updates work the same. You can withdraw consent here at any time.',
                  )}{' '}
                  <a href={s.legal.kvkk} target="_blank" rel="noopener noreferrer">
                    {t('KVKK Privacy Notice')}
                  </a>{' '}
                  ·{' '}
                  <a href={s.legal.privacy} target="_blank" rel="noopener noreferrer">
                    {t('Privacy Policy')}
                  </a>{' '}
                  ·{' '}
                  <a href={s.legal.terms} target="_blank" rel="noopener noreferrer">
                    {t('Terms of Use')}
                  </a>
                </>
              }
            >
              {check('usage', t('Help us improve FluxWP (send usage data)'))}
            </Field>
          )}
          <Button type="submit" className="flxk-save" disabled={save.isPending}>
            {t('Save and check')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
