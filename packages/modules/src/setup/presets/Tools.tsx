// Export this site as a preset, import one, and what outside AI clients may do.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSetupPresetImport, FlxSetupPresetSettingsSave, FlxSetupPresetTools } from '@fluxwp/graphql/operations';
import type { FlxSetupPresetToolsQuery } from '@fluxwp/graphql/types';
import { Check } from '@fluxwp/ui';
import { Alert, AlertAction, AlertDescription, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Skeleton, Textarea } from '@fluxwp/ui/reui';
import { CircleX, Download, FileUp } from 'lucide-react';
import { errorText } from '../shared';
import { tabHash } from './route';
import { usePresets, useSend } from './shared';

export function PresetTools() {
  const { t, toast, go, scope, refresh } = usePresets();
  const send = useSend();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxSetupPresetTools, {});
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [pages, setPages] = useState(false);
  const [json, setJson] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!q.data) {
    return q.error ? (
      <Alert variant="destructive">
        <CircleX />
        <AlertDescription>{errorText(q.error, t('The tools could not be loaded.'))}</AlertDescription>
        <AlertAction>
          <Button type="button" size="sm" variant="outline" onClick={() => void q.refetch()}>
            {t('Try again')}
          </Button>
        </AlertAction>
      </Alert>
    ) : (
      <Skeleton style={{ height: 380 }} />
    );
  }
  const tools = q.data.flxSetupPresetTools;
  const chosen = tools.sections.filter((s) => !off.has(s.key));
  const url = new URL(tools.exportUrl);
  chosen.forEach((s) => url.searchParams.append('sections[]', s.key));
  if (pages) url.searchParams.set('pages', '1');

  const read = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setJson(await file.text());
  };
  const load = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await send(FlxSetupPresetImport, { input: { json } }, (x) => x.flxSetupPresetImport);
      toast(r.message ?? t('Done.'));
      setJson('');
      void refresh(true);
      go(tabHash('presets'));
    } catch (e) {
      setError(errorText(e, t('The action could not be completed.')));
    } finally {
      setBusy(false);
    }
  };
  const direct = async (on: boolean) => {
    const key = flxQueryKey(scope, FlxSetupPresetTools, {});
    const put = (mcpDirect: boolean) => qc.setQueryData<FlxSetupPresetToolsQuery>(key, (old) => old && { flxSetupPresetTools: { ...old.flxSetupPresetTools, mcpDirect } });
    put(on);
    try {
      const r = await send(FlxSetupPresetSettingsSave, { input: { mcpDirect: on } }, (x) => x.flxSetupPresetSettingsSave);
      put(!!r.mcpDirect);
      toast(t('Saved.'));
    } catch (e) {
      put(!on);
      toast(errorText(e, t('The action could not be completed.')), 'error');
    }
  };

  return (
    <div className="flxkp-stack">
      <Card>
        <CardHeader>
          <CardTitle>{t('Export this site as a preset')}</CardTitle>
          <CardDescription>{t("Downloads the site's current state as a flx-preset/1 JSON file. Secrets such as passwords, API keys and tokens are never written to the file.")}</CardDescription>
        </CardHeader>
        <CardContent className="flxkp-stack">
          <div className="flxkp-checks" role="group" aria-label={t('What the file holds')}>
            {tools.sections.map((s) => (
              <Check
                key={s.key}
                checked={!off.has(s.key)}
                onChange={(on) => {
                  const next = new Set(off);
                  next[on ? 'delete' : 'add'](s.key);
                  setOff(next);
                }}
              >
                {s.label}
              </Check>
            ))}
            <Check checked={pages} onChange={setPages}>
              {t('Pages')}
            </Check>
          </div>
          <div>
            {chosen.length || pages ? (
              <Button asChild>
                <a href={url.href} download>
                  <Download />
                  {t('Download JSON')}
                </a>
              </Button>
            ) : (
              <Button type="button" disabled>
                <Download />
                {t('Download JSON')}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('Import preset')}</CardTitle>
          <CardDescription>{t('An imported preset is not applied; preview and apply it in the Presets tab.')}</CardDescription>
        </CardHeader>
        <CardContent className="flxkp-stack">
          <label
            className="flxkp-drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void read(e.dataTransfer.files[0]);
            }}
          >
            <FileUp size={20} aria-hidden="true" />
            <span>{t('Choose a preset.json file or drop it here')}</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                void read(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          <Field label={t('Or paste its content')} error={error || null}>
            <Textarea
              className="flxkp-json"
              rows={6}
              spellCheck={false}
              placeholder='{"format":"flx-preset/1", …}'
              value={json}
              onChange={(e) => {
                setJson(e.target.value);
                setError('');
              }}
            />
          </Field>
          <div>
            <Button type="button" disabled={busy || !json.trim()} onClick={() => void load()}>
              {busy ? t('Importing…') : t('Import')}
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('AI and MCP')}</CardTitle>
          <CardDescription>
            {t(
              'The Flux AI chat and Flux MCP tools (preset_schema, preset_export, preset_patch_preview, preset_patch_apply, preset_revert, preset_history) edit the site through patches. In the chat every patch asks for approval before it is applied.',
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Check switch checked={tools.mcpDirect} onChange={(on) => void direct(on)}>
            {t('Apply patches from external MCP clients without waiting for approval')}
          </Check>
        </CardContent>
      </Card>
    </div>
  );
}
