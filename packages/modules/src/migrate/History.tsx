// The run history with each run's log and the way back.
import { useState } from 'react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxMigrateRuns } from '@fluxwp/graphql/operations';
import { Empty, Loading } from '@fluxwp/ui';
import type { Translate } from './i18n';
import { Badge, counts, phaseLabel, phaseTone, type RunFields } from './shared';
import type { FlxMigrateLogFieldsFragment } from '@fluxwp/graphql/types';

interface Props {
  busy: boolean;
  t: Translate;
  onRollback: (run: RunFields) => void;
}

export function History({ busy, t, onRollback }: Props) {
  const q = useFlxQuery(FlxMigrateRuns, {});
  const [open, setOpen] = useState<string | null>(null);
  const runs = q.data?.flxMigrateRuns;
  if (!runs) return q.isError ? <p className="flxm-failed">{t('The history could not be loaded. Reload the page.')}</p> : <Loading />;
  if (!runs.length) return <Empty title={t('No transfers yet')} />;
  return (
    <section className="flxm-card flxm-tablewrap">
      <table className="flxm-table">
        <thead>
          <tr>
            <th>{t('Transfer')}</th>
            <th>{t('Started')}</th>
            <th>{t('Result')}</th>
            <th aria-label={t('Actions')} />
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <FragmentRow key={r.id} r={r} open={open === r.id} busy={busy} t={t} onToggle={() => setOpen(open === r.id ? null : r.id)} onRollback={() => onRollback(r)} />
          ))}
        </tbody>
      </table>
    </section>
  );
}

function FragmentRow({ r, open, busy, t, onToggle, onRollback }: { r: RunFields & FlxMigrateLogFieldsFragment; open: boolean; busy: boolean; t: Translate; onToggle: () => void; onRollback: () => void }) {
  return (
    <>
      <tr>
        <td>
          <strong>{r.title}</strong> {r.dry && <Badge label={t('Scan')} />}
          {r.userName && <small>{r.userName}</small>}
        </td>
        <td>{r.started?.label}</td>
        <td>
          <Badge label={phaseLabel(r, t)} tone={phaseTone(r)} />
          <small>{counts(r, t)}</small>
          {r.backupLabel && <small>{t('Backup: %s', r.backupLabel)}</small>}
        </td>
        <td className="num">
          <button type="button" className="flxm-btn is-small" aria-expanded={open} onClick={onToggle}>
            {open ? t('Hide log') : t('Log')}
          </button>{' '}
          {r.canRollback && !r.dry && (
            <button type="button" className="flxm-btn is-small is-danger" disabled={busy} onClick={onRollback}>
              {t('Roll back')}
            </button>
          )}
        </td>
      </tr>
      {open && (
        <tr className="flxm-logrow">
          <td colSpan={4}>
            {r.error && <p className="flxm-failed">{r.error}</p>}
            {r.rollbackProblem && !r.canRollback && !r.rolledBack && !r.dry && <p className="flxm-sub">{r.rollbackProblem}</p>}
            <ul className="flxm-log">
              {r.log.map((l, i) => (
                <li key={i} className={'is-' + l.level.toLowerCase()}>
                  <time>{l.at?.label}</time> {l.text}
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
}
