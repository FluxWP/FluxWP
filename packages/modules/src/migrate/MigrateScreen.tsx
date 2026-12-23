// Flux Migrate › Transfers. Same screen in wp-admin; every read and write goes through the Flux Migrate GraphQL
// operations (plugins/flx-migrate/graphql/operations). A transfer is started by hand: Flux Backup takes a backup
// first, then the data moves in small batches while this screen asks for the next one.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxMigrateCancel, FlxMigrateLeftovers, FlxMigrateOverview, FlxMigrateRollback, FlxMigrateRuns, FlxMigrateStart, FlxMigrateStep } from '@fluxwp/graphql/operations';
import { X } from 'lucide-react';
import { confirmDialog, Loading, Screen } from '@fluxwp/ui';
import { Alert, AlertAction, AlertDescription, Button } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { translator } from './i18n';
import { errText, isActive, type RunLive, type Tab } from './shared';
import { ActiveRun } from './ActiveRun';
import { Transfers } from './Transfers';
import { History } from './History';
import { Leftovers } from './Leftovers';
import './migrate.css';

type Notice = { kind: 'success' | 'error'; text: string };

export function MigrateScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Migrate />
    </FlxGraphQLProvider>
  );
}

function Migrate() {
  const host = useHost();
  const { i18n } = useTranslation();
  const t = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('transfers');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [run, setRun] = useState<RunLive | null>(null);
  const [stalled, setStalled] = useState(false);
  const overview = useFlxQuery(FlxMigrateOverview, {});
  const ov = overview.data?.flxMigrateOverview;

  const refresh = useCallback(() => {
    for (const op of [FlxMigrateOverview, FlxMigrateRuns, FlxMigrateLeftovers]) void qc.invalidateQueries({ queryKey: flxQueryKey(scope, op) });
  }, [qc, scope]);
  const failed = useCallback((e: unknown) => setNotice({ kind: 'error', text: errText(e, t) }), [t]);

  // A run already going when the page opens (started before a reload).
  const picked = useRef(false);
  useEffect(() => {
    if (ov && !picked.current) {
      picked.current = true;
      if (ov.active) setRun(ov.active);
    }
  }, [ov]);

  const step = useFlxMutation(FlxMigrateStep, {});
  const stepRef = useRef(step);
  stepRef.current = step;
  const live = run ? isActive(run.phase) && !stalled : false;
  useEffect(() => {
    if (!run || !live) return;
    const timer = window.setTimeout(() => {
      stepRef.current
        .mutateAsync({})
        .then((r) => {
          const next = r.flxMigrateStep?.run ?? null;
          if (!next) {
            // Nothing runs any more (finished in another tab).
            setRun(null);
            refresh();
            return;
          }
          setRun(next);
          if (!isActive(next.phase)) refresh();
        })
        .catch((e: unknown) => {
          setStalled(true);
          failed(e);
        });
    }, run.phase === 'BACKUP' ? 1200 : 250);
    return () => window.clearTimeout(timer);
    // The run object changes with every batch: that is what keeps the loop going.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, live]);

  const take = useCallback(
    (payload: { run?: RunLive | null; errors: { message: string }[] } | null | undefined) => {
      if (payload?.errors.length || !payload?.run) return failed(new Error(payload?.errors[0]?.message));
      setNotice(null);
      setStalled(false);
      setRun(payload.run);
      setTab('transfers');
    },
    [failed],
  );
  const start = useFlxMutation(FlxMigrateStart, { onSuccess: (r) => take(r.flxMigrateStart), onError: failed });
  const rollback = useFlxMutation(FlxMigrateRollback, { onSuccess: (r) => take(r.flxMigrateRollback), onError: failed });
  const cancel = useFlxMutation(FlxMigrateCancel, {
    onSuccess: (r) => {
      const p = r.flxMigrateCancel;
      if (p?.errors.length || !p?.run) return failed(new Error(p?.errors[0]?.message));
      setRun(p.run);
      refresh();
    },
    onError: failed,
  });

  const busy = (run ? isActive(run.phase) : false) || start.isPending || rollback.isPending;
  const askStart = async (job: { id: string; title: string; backupType: string }, dry: boolean) => {
    if (!dry) {
      const msg = job.backupType === 'FULL' ? t('A full backup (database and files) is taken first, then "%s" starts. You can roll it back afterwards. Continue?', job.title) : t('A database backup is taken first, then "%s" starts. You can roll it back afterwards. Continue?', job.title);
      if (!(await confirmDialog(msg, true))) return;
    }
    start.mutate({ input: { job: job.id, dry } });
  };
  const askRollback = async (r: { id: string; title: string }) => {
    if (await confirmDialog(t('The database goes back to how it was before "%s". Everything saved on the site since that backup is lost. Continue?', r.title), true)) rollback.mutate({ input: { run: r.id } });
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'transfers', label: t('Transfers') },
    { id: 'history', label: t('History') },
  ];
  if (ov && (ov.leftovers > 0 || ov.legacyDone)) tabs.push({ id: 'leftovers', label: ov.leftovers > 0 ? t('Leftovers (%s)', ov.leftovers) : t('Leftovers') });

  return (
    <Screen className="flxmg-app flx-reui" width="wide" icon={host.appIcon} title={t('Data transfers')} subtitle={t('Move data between plugins by hand, with a backup first and a way back')} tabs={tabs} tab={tab} onTab={setTab}>
      {notice && (
        <Alert variant={notice.kind === 'error' ? 'destructive' : 'success'} role={notice.kind === 'error' ? 'alert' : 'status'}>
          <AlertDescription>{notice.text}</AlertDescription>
          <AlertAction>
            <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Close')} onClick={() => setNotice(null)}>
              <X aria-hidden="true" />
            </Button>
          </AlertAction>
        </Alert>
      )}
      {ov?.backupProblem && (
        <Alert variant="warning" role="note">
          <AlertDescription>{ov.backupProblem}</AlertDescription>
        </Alert>
      )}
      {run && (
        <ActiveRun
          run={run}
          stalled={stalled}
          t={t}
          onResume={() => setStalled(false)}
          onCancel={() => cancel.mutate({})}
          onRollback={() => void askRollback(run)}
          onDismiss={() => {
            setRun(null);
            setStalled(false);
          }}
        />
      )}
      {tab === 'transfers' && (ov ? <Transfers jobs={ov.jobs} busy={busy} backupProblem={ov.backupProblem} t={t} onStart={askStart} /> : <Loading />)}
      {tab === 'history' && <History busy={busy} t={t} onRollback={(r) => void askRollback(r)} />}
      {tab === 'leftovers' && <Leftovers t={t} busy={busy} onDone={(text) => { setNotice({ kind: 'success', text }); refresh(); }} onFail={failed} />}
    </Screen>
  );
}
