// How far a change with several requests is.
import { Progress } from '@fluxwp/ui/reui';
import type { Translate } from '../i18n';
import type { RunState } from './shared';

export function RunBar({ state: s, t }: { state: RunState; t: Translate }) {
  return (
    <div className="flxkp-progress" role="status">
      <Progress value={s.total ? s.done : null} max={s.total || 1} aria-label={t('Applying…')} />
      <span>{s.total ? t('Step %1$d of %2$d', s.done, s.total) : t('Applying…')}</span>
    </div>
  );
}
