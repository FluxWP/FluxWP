// Flux AI › Connected systems › <plugin>: the AI switch, the model of one plugin and the settings it declared
// with the Flux AI SDK. Goes over flxAiSystemSettings / ...Update.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FlxAiSystemSettings, FlxAiSystemSettingsUpdate } from '@fluxwp/graphql/operations';
import type { FlxAiSystemSettingsFieldsFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Check, Loading } from '@fluxwp/ui';
import { Field, Input, SaveBar, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { BackLink, Failed, NoticeBar, Section, errText, firstError, useAi, useLeaveGuard, type Notice } from './common';
import { ModelInput } from './ModelInput';

type S = FlxAiSystemSettingsFieldsFragment;

export function SystemSettings({ source }: { source: string }) {
  const { t } = useAi();
  const { scope } = useGraphQL();
  const q = useFlxQuery(FlxAiSystemSettings, { source });
  const key = flxQueryKey(scope, FlxAiSystemSettings, { source });
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  return <Form s={q.data.flxAiSystemSettings} cacheKey={key} />;
}

function Form({ s, cacheKey }: { s: S; cacheKey: ReturnType<typeof flxQueryKey> }) {
  const { t, num } = useAi();
  const host = useHost();
  const qc = useQueryClient();
  const adminUrl = host.adminUrl ?? '';
  const [on, setOn] = useState(s.on);
  const [model, setModel] = useState(s.model);
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(s.fields.map((f) => [f.key, f.value])));
  const [notice, setNotice] = useState<Notice | null>(null);
  const save = useFlxMutation(FlxAiSystemSettingsUpdate, {
    onSuccess: (r) => {
      const p = r.flxAiSystemSettingsUpdate;
      const e = firstError(p?.errors);
      if (e || !p?.settings) return setNotice({ kind: 'error', text: e?.text ?? t('The action could not be completed.') });
      qc.setQueryData(cacheKey, { flxAiSystemSettings: p.settings });
      setOn(p.settings.on);
      setModel(p.settings.model);
      setVals(Object.fromEntries(p.settings.fields.map((f) => [f.key, f.value]))); // the server may have clamped a value
      setNotice({ kind: 'success', text: t('Saved.') });
    },
    onError: (e) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  const set = (k: string, v: string) => setVals((x) => ({ ...x, [k]: v }));
  const submit = () => save.mutate({ input: { source: s.source, on, model, values: s.fields.map((f) => ({ key: f.key, value: vals[f.key] ?? '' })) } });
  const dirty = on !== s.on || model !== s.model || s.fields.some((f) => (vals[f.key] ?? '') !== f.value);
  useLeaveGuard(dirty);

  return (
    <>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <BackLink href={adminUrl + 'admin.php?page=flx-ai-systems'} label={t('Connected systems')} />
      <form
        noValidate
        className="flxai-stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Section title={s.label}>
          <p className="flxai-note">{s.description || t('AI settings of this plugin. Values are stored in Flux AI and read by the plugin.')}</p>
          <Field layout="row" group label={t('AI')} help={t("When off, the plugin's model requests are rejected; its tools are turned off separately on the Tools screen.")}>
            <Check checked={on} onChange={setOn}>
              {t('This plugin may use AI')}
            </Check>
          </Field>
          <Field layout="row" label={t('Model')} help={t('Empty uses the default model.')}>
            <ModelInput value={model} onValueChange={setModel} placeholder={s.defaultModel} />
          </Field>
          {s.fields.map((f) =>
            f.type === 'toggle' ? (
              <Field key={f.key} layout="row" group label={f.label} help={f.help}>
                <Check checked={vals[f.key] === '1'} onChange={(v) => set(f.key, v ? '1' : '0')}>
                  {t('On')}
                </Check>
              </Field>
            ) : (
              <Field key={f.key} layout="row" label={f.label} help={f.help}>
                {f.type === 'textarea' ? (
                  <Textarea rows={4} value={vals[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
                ) : f.type === 'number' ? (
                  <Input className="flxai-short" type="number" step="any" min={f.min ?? undefined} max={f.max ?? undefined} value={vals[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
                ) : f.type === 'select' ? (
                  <SelectField value={vals[f.key] ?? ''} onValueChange={(v) => set(f.key, v)}>
                    {f.options.map((o) => (
                      <SelectOption key={o.id} value={o.id}>
                        {o.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                ) : f.type === 'model' ? (
                  <ModelInput value={vals[f.key] ?? ''} onValueChange={(v) => set(f.key, v)} placeholder={model || s.defaultModel} />
                ) : (
                  <Input value={vals[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
                )}
              </Field>
            ),
          )}
          <Field layout="row" group label={t('Tools')}>
            {s.toolsTotal > 0 ? (
              <span className="flxai-text">
                {t('%1$s / %2$s tools on', num(s.toolsOn), num(s.toolsTotal))} · <a href={`${adminUrl}admin.php?page=flx-ai-tools#src=${encodeURIComponent(s.source)}`}>{t('Manage tools')}</a>
              </span>
            ) : (
              <span className="flxai-text">{t('This plugin has no tools.')}</span>
            )}
          </Field>
          {!s.declared && <p className="flxai-note">{t('This plugin declares no settings with the Flux AI SDK; only on/off and the model can be set.')}</p>}
          {s.sdkVersion && <p className="flxai-note">{t('Flux AI SDK %s loaded.', s.sdkVersion)}</p>}
        </Section>
        <SaveBar label={t('Save')} busyLabel={t('Saving…')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
      </form>
    </>
  );
}
