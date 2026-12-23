// The transfer list: what each one moves, what happened last time, scan and start.
import type { ResultOf } from '@fluxwp/graphql';
import type { FlxMigrateOverview } from '@fluxwp/graphql/operations';
import { Empty } from '@fluxwp/ui';
import { Badge, Button, Card, CardAction, CardContent, CardHeader, CardTitle } from '@fluxwp/ui/reui';
import type { Translate } from './i18n';
import { counts, PhaseBadge } from './shared';

type Job = NonNullable<ResultOf<typeof FlxMigrateOverview>['flxMigrateOverview']>['jobs'][number];

interface Props {
  jobs: Job[];
  busy: boolean;
  backupProblem: string;
  t: Translate;
  onStart: (job: Job, dry: boolean) => void;
}

export function Transfers({ jobs, busy, backupProblem, t, onStart }: Props) {
  if (!jobs.length) return <Empty title={t('There is nothing to transfer on this site.')} />;
  return (
    <div className="flxmg-jobs">
      {jobs.map((job) => {
        const blocked = job.blocked[0] ?? '';
        const last = job.lastReal ?? job.last;
        return (
          <Card key={job.id}>
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {job.title}
              </CardTitle>
              {job.group && (
                <CardAction>
                  <Badge variant="secondary">{job.group}</Badge>
                </CardAction>
              )}
            </CardHeader>
            <CardContent className="flxmg-stack">
              <p>{job.description}</p>
              {job.pending !== null && job.pending !== undefined && <p className="flxmg-sub">{t('%s records are waiting.', job.pending)}</p>}
              {blocked && <p className="flxmg-blocked">{blocked}</p>}
              {last && (
                <p className="flxmg-sub">
                  {last.dry ? t('Last scan') : t('Last run')}: {last.finished?.label ?? last.started?.label} · <PhaseBadge run={last} t={t} /> · {counts(last, t)}
                </p>
              )}
              <div className="flxmg-actions">
                <Button type="button" variant="outline" disabled={busy} onClick={() => onStart(job, true)}>
                  {t('Scan')}
                </Button>
                <Button type="button" disabled={busy || !!blocked || !!backupProblem} title={blocked || backupProblem || undefined} onClick={() => onStart(job, false)}>
                  {t('Start')}
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
