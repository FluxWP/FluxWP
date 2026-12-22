// Presets tab: installed presets with their state, missing plugins and pending updates, and the changes that AI or an
// outside client proposed.
import { useEffect, useRef, useState } from 'react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSetupPresetPatchReject, FlxSetupPresetRemove, FlxSetupPresetRequirements, FlxSetupPresets, FlxSetupPresetUpdateSkip } from '@fluxwp/graphql/operations';
import type { FlxSetupPresetsQuery } from '@fluxwp/graphql/types';
import { confirmDialog, Empty } from '@fluxwp/ui';
import { Alert, AlertAction, AlertDescription, AlertTitle, Badge, Button, Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle, Progress, Skeleton } from '@fluxwp/ui/reui';
import { Blocks, CircleX, Sparkles, TriangleAlert } from 'lucide-react';
import { errorText } from '../shared';
import { previewHash } from './route';
import { useInstall, usePresets, useSend } from './shared';
import { Unfinished } from './Unfinished';

type Overview = FlxSetupPresetsQuery['flxSetupPresets'];
type Preset = Overview['presets'][number];
type Patch = Overview['patches'][number];

export function PresetList() {
  const { t } = usePresets();
  const q = useFlxQuery(FlxSetupPresets, {});
  const patches = useRef<HTMLDivElement>(null);
  const loaded = !!q.data;
  // Notices of other pages link to the waiting changes (…#yamalar).
  useEffect(() => {
    if (loaded && window.location.hash === '#yamalar') patches.current?.scrollIntoView();
  }, [loaded]);

  if (!q.data) {
    if (q.error)
      return (
        <Alert variant="destructive">
          <CircleX />
          <AlertDescription>{errorText(q.error, t('The presets could not be loaded.'))}</AlertDescription>
          <AlertAction>
            <Button type="button" size="sm" variant="outline" onClick={() => void q.refetch()}>
              {t('Try again')}
            </Button>
          </AlertAction>
        </Alert>
      );
    return (
      <div className="flxkp-stack" aria-busy="true" aria-label={t('Loading…')}>
        <Skeleton style={{ height: 150 }} />
        <Skeleton style={{ height: 150 }} />
      </div>
    );
  }
  const o = q.data.flxSetupPresets;
  return (
    <div className="flxkp-stack">
      {!o.presets.length && (
        <Card>
          <CardContent>
            <Empty
              icon={<Blocks size={28} aria-hidden="true" />}
              title={t('No presets')}
              body={t('No presets installed. Install a preset plugin (e.g. Örnek Preset) or import JSON from the "Export / import" tab.')}
            />
          </CardContent>
        </Card>
      )}
      <Unfinished />
      {o.presets.map((p) => (
        <PresetCard key={p.id} preset={p} filled={o.siteFilled} />
      ))}
      <div ref={patches} id="yamalar">
        <PatchCard patches={o.patches} />
      </div>
    </div>
  );
}

function PresetCard({ preset: p, filled }: { preset: Preset; filled: boolean }) {
  const { t, go, toast, refresh } = usePresets();
  const send = useSend();
  const [steps, install] = useInstall();
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState<string[]>([]);

  const run = async (name: string, work: () => Promise<string>) => {
    setBusy(name);
    try {
      toast(await work());
    } catch (e) {
      toast(errorText(e, t('The action could not be completed.')), 'error');
    } finally {
      setBusy('');
      void refresh(true);
    }
  };
  const requirements = async (plugins: readonly string[], variant = '') => {
    setFailed([]);
    setBusy('requirements');
    try {
      const errors = await install([...plugins]);
      // The server has the last word: it installs what is left and says why when something cannot be installed.
      await send(FlxSetupPresetRequirements, { input: { id: p.id, variant: variant || null } }, (r) => r.flxSetupPresetRequirements).then(
        () => toast(t('The missing plugins are installed and active.')),
        (e: unknown) => setFailed(errors.length ? errors : [errorText(e, t('The action could not be completed.'))]),
      );
    } catch (e) {
      setFailed([errorText(e, t('The action could not be completed.'))]);
    } finally {
      setBusy('');
      void refresh(true);
    }
  };
  const remove = async () => {
    if (!(await confirmDialog(t('Remove the preset? Settings it wrote go back to their old values (your manual changes stay), pages it created go to the trash.'), true))) return;
    await run('remove', async () => (await send(FlxSetupPresetRemove, { input: { id: p.id } }, (r) => r.flxSetupPresetRemove)).message ?? t('Done.'));
  };
  const skip = (update: string) =>
    run('skip:' + update, async () => {
      await send(FlxSetupPresetUpdateSkip, { input: { id: p.id, update } }, (r) => r.flxSetupPresetUpdateSkip);
      return t('The update was skipped.');
    });

  // On a site with its own content only what is empty is filled in, until someone asks for more in the preview.
  const preview = (start: string) => go(previewHash({ kind: 'PRESET', id: p.id, update: '', mode: filled && !p.applied ? 'FILL' : 'APPLY', start }));
  const used = p.applied ? p.variants.find((v) => v.id === p.variant) : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flxkp-title">
          {p.name}
          {p.version && <small>{p.version}</small>}
        </CardTitle>
        {p.description && <CardDescription>{p.description}</CardDescription>}
        <CardAction>
          {p.error ? (
            <Badge variant="destructive-light">{t('Invalid')}</Badge>
          ) : p.applied ? (
            <Badge variant="success-light">{t('Applied · %s', p.appliedAt)}</Badge>
          ) : (
            <Badge variant={p.queued ? 'warning-light' : 'outline'}>{p.queued ? t('Waiting for you') : t('Not applied')}</Badge>
          )}
        </CardAction>
      </CardHeader>
      <CardContent className="flxkp-stack">
        {p.error && (
          <Alert variant="destructive">
            <CircleX />
            <AlertDescription className="flxkp-pre">{p.error}</AlertDescription>
          </Alert>
        )}
        {p.missing.length > 0 && (
          <Alert variant="warning" role="status">
            <TriangleAlert />
            <AlertDescription>{t('Missing: %s. These parts are skipped.', p.missing.join(', '))}</AlertDescription>
            {p.missingPlugins.length > 0 && (
              <AlertAction>
                <Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={() => void requirements(p.missingPlugins)}>
                  {t('Install and activate missing plugins')}
                </Button>
              </AlertAction>
            )}
          </Alert>
        )}
        {busy === 'requirements' && (
          <div className="flxkp-progress" role="status">
            <Progress value={steps?.total ? steps.done : null} max={steps?.total || 1} aria-label={t('Installing plugins')} />
            <span>{steps?.total ? t('%1$d of %2$d: %3$s', steps.done + 1, steps.total, steps.name) : t('Preparing…')}</span>
          </div>
        )}
        {failed.length > 0 && (
          <Alert variant="destructive">
            <CircleX />
            <AlertTitle>{t('Some plugins could not be installed')}</AlertTitle>
            <AlertDescription>
              {failed.map((x) => (
                <p key={x}>{x}</p>
              ))}
            </AlertDescription>
          </Alert>
        )}
        {used && <p className="flxkp-lead">{t('Start: %s', used.name)}</p>}
        {!p.applied && p.variants.length > 0 && (
          <section aria-label={t('Choose a start')}>
            <h3 className="flxkp-h3">{t('Choose a start')}</h3>
            <ul className="flxkp-items">
              {p.variants.map((v) => (
                <li key={v.id}>
                  <div>
                    <strong>{v.name}</strong>
                    {v.description && <span>{v.description}</span>}
                    {v.blocked && <span className="flxkp-warn">{t('It needs plugins that your administrator has to install first.')}</span>}
                  </div>
                  <div className="flxkp-row">
                    {v.missingPlugins.length > 0 && (
                      <Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={() => void requirements(v.missingPlugins, v.id)}>
                        {t('Install what it needs')}
                      </Button>
                    )}
                    <Button type="button" size="sm" variant={v.id === p.variant ? 'default' : 'outline'} disabled={!!busy} onClick={() => preview(v.id)} aria-label={t('Preview %s', v.name)}>
                      {t('Preview and apply')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!p.error && (p.applied || !p.variants.length) && (
          <div className="flxkp-row">
            {(p.applied || !p.variants.length) && (
              <Button type="button" variant={p.applied && !p.newContent ? 'outline' : 'default'} disabled={!!busy} onClick={() => preview(p.applied ? p.variant : '')}>
                {p.applied ? (p.newContent ? t('See what is new') : t('Compare again')) : t('Preview and apply')}
              </Button>
            )}
            {p.applied && (
              <Button type="button" variant="ghost" className="flxkp-danger" disabled={!!busy} onClick={() => void remove()}>
                {busy === 'remove' ? t('Removing…') : t('Remove preset')}
              </Button>
            )}
          </div>
        )}
        {p.updates.length > 0 && (
          <section aria-label={t('Pending updates')}>
            <h3 className="flxkp-h3">
              {t('Pending updates')} <Badge variant="primary-light">{p.updates.length}</Badge>
            </h3>
            <ul className="flxkp-items">
              {p.updates.map((u) => (
                <li key={u.id}>
                  <div>
                    <strong>{u.title}</strong>
                    {u.description && <span>{u.description}</span>}
                  </div>
                  <div className="flxkp-row">
                    <Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={() => go(previewHash({ kind: 'UPDATE', id: p.id, update: u.id, mode: 'APPLY' }))}>
                      {t('Preview')}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" disabled={!!busy} onClick={() => void skip(u.id)}>
                      {t('Skip')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </CardContent>
    </Card>
  );
}

function PatchCard({ patches }: { patches: readonly Patch[] }) {
  const { t, go, toast, refresh } = usePresets();
  const send = useSend();
  const [busy, setBusy] = useState('');
  const reject = async (id: string) => {
    setBusy(id);
    try {
      await send(FlxSetupPresetPatchReject, { input: { id } }, (r) => r.flxSetupPresetPatchReject);
      toast(t('The proposed change was rejected.'));
    } catch (e) {
      toast(errorText(e, t('The action could not be completed.')), 'error');
    } finally {
      setBusy('');
      void refresh(true);
    }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flxkp-title">
          <Sparkles size={16} aria-hidden="true" />
          {t('Patches awaiting approval')}
          {patches.length > 0 && <Badge variant="primary-light">{patches.length}</Badge>}
        </CardTitle>
        {!patches.length && <CardDescription>{t('Change proposals from the Flux AI chat or an external MCP client wait here for approval.')}</CardDescription>}
      </CardHeader>
      {patches.length > 0 && (
        <CardContent>
          <ul className="flxkp-items">
            {patches.map((p) => (
              <li key={p.id}>
                <div>
                  <strong>{p.title}</strong>
                  <span>{[p.page, p.client ? p.source + ' (' + p.client + ')' : p.source, p.user, p.at].filter(Boolean).join(' · ')}</span>
                </div>
                <div className="flxkp-row">
                  <Button type="button" size="sm" disabled={!!busy} onClick={() => go(previewHash({ kind: 'PATCH', id: p.id, update: '', mode: 'APPLY' }))}>
                    {t('Preview')}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="flxkp-danger" disabled={!!busy} onClick={() => void reject(p.id)}>
                    {t('Reject')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}
