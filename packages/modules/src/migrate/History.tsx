// The run history with each run's log and the way back.
import { Fragment, useState } from 'react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxMigrateRuns } from '@fluxwp/graphql/operations';
import { Empty, Loading } from '@fluxwp/ui';
import { Badge, Button, Card, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import type { Translate } from './i18n';
import { counts, Failure, LogLines, PhaseBadge, type RunFields } from './shared';

interface Props {
  busy: boolean;
  t: Translate;
  onRollback: (run: RunFields) => void;
}

export function History({ busy, t, onRollback }: Props) {
  const q = useFlxQuery(FlxMigrateRuns, {});
  const [open, setOpen] = useState<string | null>(null);
  const runs = q.data?.flxMigrateRuns;
  if (!runs) return q.isError ? <Failure text={t('The history could not be loaded. Reload the page.')} /> : <Loading />;
  if (!runs.length) return <Empty title={t('No transfers yet')} />;
  return (
    <Card className="flxmg-tablecard">
      <Table className="flxmg-table">
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{t('Transfer')}</TableHead>
            <TableHead scope="col">{t('Started')}</TableHead>
            <TableHead scope="col">{t('Result')}</TableHead>
            <TableHead scope="col" aria-label={t('Actions')} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {runs.map((r) => (
            <Fragment key={r.id}>
              <TableRow>
                <TableCell>
                  <strong>{r.title}</strong> {r.dry && <Badge variant="secondary">{t('Scan')}</Badge>}
                  {r.userName && <small>{r.userName}</small>}
                </TableCell>
                <TableCell data-label={t('Started')}>{r.started?.label}</TableCell>
                <TableCell data-label={t('Result')}>
                  <div>
                    <PhaseBadge run={r} t={t} />
                    <small>{counts(r, t)}</small>
                    {r.backupLabel && <small>{t('Backup: %s', r.backupLabel)}</small>}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flxmg-rowacts">
                    <Button type="button" variant="outline" size="sm" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
                      {open === r.id ? t('Hide log') : t('Log')}
                    </Button>
                    {r.canRollback && !r.dry && (
                      <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => onRollback(r)}>
                        {t('Roll back')}
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
              {open === r.id && (
                <TableRow>
                  <TableCell colSpan={4} className="flxmg-logcell">
                    <div className="flxmg-stack">
                      {r.error && <Failure text={r.error} />}
                      {r.rollbackProblem && !r.canRollback && !r.rolledBack && !r.dry && <p className="flxmg-sub">{r.rollbackProblem}</p>}
                      <LogLines lines={r.log} times />
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
