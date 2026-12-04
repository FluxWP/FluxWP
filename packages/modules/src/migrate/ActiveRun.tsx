// The run that is moving (or just ended): phase, progress, counts, the last log lines.
import { Badge, counts, isActive, phaseLabel, phaseTone, Progress, type RunLive } from './shared';
import type { Translate } from './i18n';

interface Props {
  run: RunLive;
  stalled: boolean;
  t: Translate;
  onResume: () => void;
  onCancel: () => void;
  onRollback: () => void;
  onDismiss: () => void;
}

export function ActiveRun({ run, stalled, t, onResume, onCancel, onRollback, onDismiss }: Props) {
  const active = isActive(run.phase);
  const lines = (run.log ?? []).slice(-4);
  return (
    <section className="flxm-card flxm-run" aria-live="polite">
      <div className="flxm-card-head">
        <h2>
          {run.title} {run.dry && <Badge label={t('Scan')} />}
        </h2>
        <Badge label={phaseLabel(run, t)} tone={phaseTone(run)} />
      </div>
      {active && <Progress run={run} t={t} />}
      <p className="flxm-sub">
        {run.note && active ? run.note + ' · ' : ''}
        {run.phase === 'BACKUP' ? t('The backup comes first. Do not close this page.') : counts(run, t)}
      </p>
      {run.error && <p className="flxm-failed">{run.error}</p>}
      {lines.length > 0 && (
        <ul className="flxm-log">
          {lines.map((l, i) => (
            <li key={i} className={'is-' + l.level.toLowerCase()}>
              {l.text}
            </li>
          ))}
        </ul>
      )}
      <div className="flxm-actions">
        {active && stalled && (
          <button type="button" className="flxm-btn is-primary" onClick={onResume}>
            {t('Continue')}
          </button>
        )}
        {active && run.phase !== 'ROLLBACK' && (
          <button type="button" className="flxm-btn" onClick={onCancel}>
            {t('Cancel')}
          </button>
        )}
        {!active && run.canRollback && !run.dry && (
          <button type="button" className="flxm-btn is-danger" onClick={onRollback}>
            {t('Roll back')}
          </button>
        )}
        {!active && (
          <button type="button" className="flxm-btn" onClick={onDismiss}>
            {t('Close')}
          </button>
        )}
      </div>
    </section>
  );
}
