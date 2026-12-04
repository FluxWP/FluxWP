// Shared pieces of the Transfers screen.
import type { FlxMigrateLogFieldsFragment, FlxMigrateRunFieldsFragment } from '@fluxwp/graphql/types';
import type { Translate } from './i18n';

export type RunFields = FlxMigrateRunFieldsFragment;
/** A run as the screen holds it: the summary, and the log once a mutation or the history gave it. */
export type RunLive = RunFields & Partial<FlxMigrateLogFieldsFragment>;
export type Phase = RunFields['phase'];
export type Tab = 'transfers' | 'history' | 'leftovers';

export const isActive = (phase: Phase): boolean => phase === 'BACKUP' || phase === 'RUNNING' || phase === 'ROLLBACK';

export const errText = (e: unknown, t: Translate): string => (e instanceof Error && e.message ? e.message : t('An error occurred.'));

export function phaseLabel(run: Pick<RunFields, 'phase' | 'dry' | 'rolledBack'>, t: Translate): string {
  switch (run.phase) {
    case 'BACKUP':
      return t('Taking a backup');
    case 'RUNNING':
      return run.dry ? t('Scanning') : t('Moving data');
    case 'ROLLBACK':
      return t('Rolling back');
    case 'DONE':
      return run.rolledBack ? t('Rolled back') : run.dry ? t('Scan finished') : t('Finished');
    case 'FAILED':
      return t('Failed');
    case 'CANCELLED':
      return t('Cancelled');
    default:
      return '';
  }
}

export function Badge({ label, tone }: { label: string; tone?: 'ok' | 'warn' | 'bad' | 'info' }) {
  return <span className={'flxm-badge' + (tone ? ' is-' + tone : '')}>{label}</span>;
}

export function phaseTone(run: Pick<RunFields, 'phase' | 'rolledBack'>): 'ok' | 'warn' | 'bad' | 'info' {
  if (run.phase === 'FAILED') return 'bad';
  if (run.phase === 'CANCELLED' || run.rolledBack) return 'warn';
  if (run.phase === 'DONE') return 'ok';
  return 'info';
}

export function Progress({ run, t }: { run: RunFields; t: Translate }) {
  const known = run.percent > 0;
  return (
    <div className="flxm-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={known ? run.percent : undefined} aria-label={phaseLabel(run, t)}>
      <span className={known ? '' : 'is-busy'} style={known ? { width: run.percent + '%' } : undefined} />
    </div>
  );
}

export function counts(run: Pick<RunFields, 'changed' | 'skipped' | 'dry'>, t: Translate): string {
  return run.dry ? t('%1$s to move, %2$s already in place', run.changed, run.skipped) : t('%1$s moved, %2$s already in place', run.changed, run.skipped);
}
