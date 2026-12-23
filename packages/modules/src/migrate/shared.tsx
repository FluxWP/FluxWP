// Shared pieces of the Transfers screen.
import type { FlxMigrateLogFieldsFragment, FlxMigrateRunFieldsFragment } from '@fluxwp/graphql/types';
import { Alert, AlertDescription, Badge } from '@fluxwp/ui/reui';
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

/** The result of a run in its tone. */
export function PhaseBadge({ run, t }: { run: Pick<RunFields, 'phase' | 'dry' | 'rolledBack'>; t: Translate }) {
  const tone = run.phase === 'FAILED' ? 'destructive-light' : run.phase === 'CANCELLED' || run.rolledBack ? 'warning-light' : run.phase === 'DONE' ? 'success-light' : 'info-light';
  return <Badge variant={tone}>{phaseLabel(run, t)}</Badge>;
}

/** Log lines, oldest first; a warning or an error is marked with its tone. */
export function LogLines({ lines, times }: { lines: FlxMigrateLogFieldsFragment['log']; times?: boolean }) {
  return (
    <ul className="flxmg-log">
      {lines.map((l, i) => (
        <li key={i} data-level={l.level}>
          {times && <time>{l.at?.label}</time>} {l.text}
        </li>
      ))}
    </ul>
  );
}

/** What went wrong, in the danger tone. */
export function Failure({ text }: { text: string }) {
  return (
    <Alert variant="destructive">
      <AlertDescription>{text}</AlertDescription>
    </Alert>
  );
}

export function counts(run: Pick<RunFields, 'changed' | 'skipped' | 'dry'>, t: Translate): string {
  return run.dry ? t('%1$s to move, %2$s already in place', run.changed, run.skipped) : t('%1$s moved, %2$s already in place', run.changed, run.skipped);
}
