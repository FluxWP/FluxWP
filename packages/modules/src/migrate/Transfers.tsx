// The transfer list: what each one moves, what happened last time, scan and start.
import type { ResultOf } from '@fluxwp/graphql';
import type { FlxMigrateOverview } from '@fluxwp/graphql/operations';
import type { Translate } from './i18n';
import { Badge, counts, phaseLabel, phaseTone } from './shared';

type Job = NonNullable<ResultOf<typeof FlxMigrateOverview>['flxMigrateOverview']>['jobs'][number];

interface Props {
  jobs: Job[];
  busy: boolean;
  backupProblem: string;
  t: Translate;
  onStart: (job: Job, dry: boolean) => void;
}

export function Transfers({ jobs, busy, backupProblem, t, onStart }: Props) {
  if (!jobs.length) return <p className="flxm-empty">{t('There is nothing to transfer on this site.')}</p>;
  return (
    <div className="flxm-jobs">
      {jobs.map((job) => {
        const blocked = job.blocked[0] ?? '';
        const last = job.lastReal ?? job.last;
        return (
          <section key={job.id} className="flxm-card flxm-job">
            <div className="flxm-card-head">
              <h2>{job.title}</h2>
              {job.group && <Badge label={job.group} />}
            </div>
            <p className="flxm-desc">{job.description}</p>
            {job.pending !== null && job.pending !== undefined && <p className="flxm-sub">{t('%s records are waiting.', job.pending)}</p>}
            {blocked && <p className="flxm-blocked">{blocked}</p>}
            {last && (
              <p className="flxm-sub">
                {last.dry ? t('Last scan') : t('Last run')}: {last.finished?.label ?? last.started?.label} · <Badge label={phaseLabel(last, t)} tone={phaseTone(last)} /> · {counts(last, t)}
              </p>
            )}
            <div className="flxm-actions">
              <button type="button" className="flxm-btn" disabled={busy} onClick={() => onStart(job, true)}>
                {t('Scan')}
              </button>
              <button type="button" className="flxm-btn is-primary" disabled={busy || !!blocked || !!backupProblem} title={blocked || backupProblem || undefined} onClick={() => onStart(job, false)}>
                {t('Start')}
              </button>
            </div>
          </section>
        );
      })}
    </div>
  );
}
