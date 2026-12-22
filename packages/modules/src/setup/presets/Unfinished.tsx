// A change that was interrupted (the page was closed, the server stopped): go on with it or take it back.
import { useState } from 'react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSetupPresetContinue, FlxSetupPresetRevert, FlxSetupPresets } from '@fluxwp/graphql/operations';
import { Alert, AlertAction, AlertDescription, AlertTitle, Button } from '@fluxwp/ui/reui';
import { TriangleAlert } from 'lucide-react';
import { errorText } from '../shared';
import { RunBar } from './RunBar';
import { useFollow, usePresets, useSend } from './shared';

export function Unfinished() {
  const { t, toast, refresh } = usePresets();
  const send = useSend();
  const u = useFlxQuery(FlxSetupPresets, {}).data?.flxSetupPresets.unfinished;
  const [steps, follow] = useFollow();
  const [busy, setBusy] = useState(false);
  if (!u) return null;
  const run = async (undo: boolean) => {
    setBusy(true);
    try {
      const r = undo
        ? await send(FlxSetupPresetRevert, { input: { run: u.run } }, (x) => x.flxSetupPresetRevert)
        : await follow(() => send(FlxSetupPresetContinue, { input: { run: u.run } }, (x) => x.flxSetupPresetContinue));
      toast(r.message ?? t('Done.'));
    } catch (e) {
      toast(errorText(e, t('The action could not be completed.')), 'error');
    } finally {
      setBusy(false);
      void refresh(true);
    }
  };
  return (
    <Alert variant="warning" role="status">
      <TriangleAlert />
      <AlertTitle className="flxkp-wrap">{t('A change was interrupted: %s', u.title)}</AlertTitle>
      <AlertDescription>
        <span>{t('%1$d of %2$d steps are done (%3$s). Finish it or take it back; until then nothing else can be applied.', u.done, u.total, u.at)}</span>
        {steps && <RunBar state={steps} t={t} />}
      </AlertDescription>
      <AlertAction>
        <Button type="button" size="sm" disabled={busy} onClick={() => void run(false)}>
          {t('Continue')}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void run(true)}>
          {t('Undo')}
        </Button>
      </AlertAction>
    </Alert>
  );
}
