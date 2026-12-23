// The run that is moving (or just ended): phase, progress, counts, the last log lines.
import { Badge, Button, Card, CardAction, CardContent, CardHeader, CardTitle, Progress } from '@fluxwp/ui/reui';
import { counts, Failure, isActive, LogLines, PhaseBadge, phaseLabel, type RunLive } from './shared';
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
    <Card role="status">
      <CardHeader>
        <CardTitle role="heading" aria-level={2} className="flxmg-title">
          {run.title} {run.dry && <Badge variant="secondary">{t('Scan')}</Badge>}
        </CardTitle>
        <CardAction>
          <PhaseBadge run={run} t={t} />
        </CardAction>
      </CardHeader>
      <CardContent className="flxmg-stack">
        {active && <Progress value={run.percent > 0 ? run.percent : null} tone={stalled ? 'warning' : 'default'} aria-label={phaseLabel(run, t)} />}
        <p className="flxmg-sub">
          {run.note && active ? run.note + ' · ' : ''}
          {run.phase === 'BACKUP' ? t('The backup comes first. Do not close this page.') : counts(run, t)}
        </p>
        {run.error && <Failure text={run.error} />}
        {lines.length > 0 && <LogLines lines={lines} />}
        <div className="flxmg-actions">
          {active && stalled && (
            <Button type="button" onClick={onResume}>
              {t('Continue')}
            </Button>
          )}
          {active && run.phase !== 'ROLLBACK' && (
            <Button type="button" variant="outline" onClick={onCancel}>
              {t('Cancel')}
            </Button>
          )}
          {!active && run.canRollback && !run.dry && (
            <Button type="button" variant="destructive" onClick={onRollback}>
              {t('Roll back')}
            </Button>
          )}
          {!active && (
            <Button type="button" variant="outline" onClick={onDismiss}>
              {t('Close')}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
