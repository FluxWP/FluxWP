// Queue: live progress of the sends. Reading sends nothing. Where the server has no background worker, the open
// page sends the queue slice by slice (flxMailQueueRun), as long as its tab is visible.
import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxMailCampaignNames, FlxMailCampaignPause, FlxMailCampaignResume, FlxMailCampaigns, FlxMailCampaignStop, FlxMailNetgsmCancel, FlxMailNetgsmReport, FlxMailQueue, FlxMailQueueRun } from '@fluxwp/graphql/operations';
import type { FlxMailQueueQuery } from '@fluxwp/graphql/types';
import { ListPages, Loading } from '@fluxwp/ui';
import { Badge, Button, Card, CardTitle, SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { ConfirmDialog, cursorAt, errorText, payloadError, useMail, useVisible } from './common';

type Row = FlxMailQueueQuery['flxMailQueue']['rows']['nodes'][number];
type Status = Row['status'];
type Action = { kind: 'stop' | 'pause' | 'resume'; id: number } | { kind: 'cancel' | 'report'; token: string };
type Tone = 'success-light' | 'destructive-light' | 'info-light' | 'warning-light' | 'secondary';

const PER = 50;
const SOON = 2_000;
const POLL = 10_000;
const QUIET = 15_000;
const PAUSED = 300_000;

const TONES: Partial<Record<Status, Tone>> = {
  DELIVERED: 'success-light',
  SENT: 'success-light',
  FAILED: 'destructive-light',
  PROCESSING: 'info-light',
  SUBMITTED: 'info-light',
  PAUSED: 'warning-light',
  UNKNOWN: 'warning-light',
};

export function QueuePage({ campaign }: { campaign: number }) {
  const { t, go, toast } = useMail();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const visible = useVisible();
  const [page, setPage] = useState(1);
  const [asking, setAsking] = useState<Action | null>(null);
  useEffect(() => setPage(1), [campaign]);

  const names = useFlxQuery(FlxMailCampaignNames, { first: 30 });
  const queue = useFlxQuery(
    FlxMailQueue,
    { campaign: campaign || undefined, first: PER, after: cursorAt((page - 1) * PER) },
    {
      placeholderData: keepPreviousData,
      retry: false,
      refetchInterval: (query) => {
        if (!visible) return false;
        if (query.state.status === 'error') return Math.min(60_000, POLL * 2 ** Math.min(3, query.state.errorUpdateCount));
        return waiting(query.state.data) ? POLL : QUIET;
      },
    },
  );
  const data = queue.data?.flxMailQueue;
  const count = (s: Status) => data?.counts.find((c) => c.status === s)?.count ?? 0;
  const reload = () => {
    for (const op of [FlxMailQueue, FlxMailCampaignNames, FlxMailCampaigns]) void qc.invalidateQueries({ queryKey: flxQueryKey(scope, op) });
  };
  const paused = usePump(Boolean(visible && data && !data.worker && waiting(queue.data)), () => void queue.refetch());

  const stop = useFlxMutation(FlxMailCampaignStop);
  const pause = useFlxMutation(FlxMailCampaignPause);
  const resume = useFlxMutation(FlxMailCampaignResume);
  const cancel = useFlxMutation(FlxMailNetgsmCancel);
  const report = useFlxMutation(FlxMailNetgsmReport);
  const busy = stop.isPending || pause.isPending || resume.isPending || cancel.isPending || report.isPending;

  const send = async (a: Action) => {
    if ('token' in a) {
      if (a.kind === 'cancel') return (await cancel.mutateAsync({ input: { token: a.token } })).flxMailNetgsmCancel;
      return (await report.mutateAsync({ input: { token: a.token } })).flxMailNetgsmReport;
    }
    if (a.kind === 'stop') return (await stop.mutateAsync({ input: { id: a.id } })).flxMailCampaignStop;
    if (a.kind === 'pause') return (await pause.mutateAsync({ input: { id: a.id } })).flxMailCampaignPause;
    return (await resume.mutateAsync({ input: { id: a.id } })).flxMailCampaignResume;
  };
  const run = async (a: Action) => {
    if (busy) return;
    try {
      const r = await send(a);
      const err = payloadError(r?.errors);
      toast(err ?? r?.message ?? '', err ? 'error' : 'ok');
    } catch (error) {
      toast(errorText(error, t('Something went wrong.')), 'error');
    }
    setAsking(null);
    reload();
  };
  const LABELS: Record<Action['kind'], string> = {
    stop: t('Stop queued messages'),
    pause: t('Pause'),
    resume: t('Resume'),
    cancel: t('Request Netgsm cancellation'),
    report: t('Check delivery reports'),
  };

  const list = names.data?.flxMailCampaigns.nodes ?? [];
  const current = data?.campaign?.databaseId === campaign ? data.campaign : null;
  const unlisted = campaign > 0 && !list.some((c) => c.databaseId === campaign);
  const rows = data?.rows.nodes ?? [];

  return (
    <div className="flxi-q">
      <Card className="flxi-card">
        <div className="flxi-q-bar">
          <label className="flxi-q-pick">
            <span>{t('Campaign')}</span>
            <SelectField aria-label={t('Campaign')} value={campaign ? String(campaign) : ''} onValueChange={(v) => go('queue', v ? { campaign: v } : undefined)}>
              <SelectOption value="">{t('All sends')}</SelectOption>
              {unlisted ? <SelectOption value={String(campaign)}>{current ? current.name + ' · ' + current.statusLabel : '#' + campaign}</SelectOption> : null}
              {list.map((c) => (
                <SelectOption key={c.databaseId} value={String(c.databaseId)}>
                  {c.name + ' · ' + c.statusLabel}
                </SelectOption>
              ))}
            </SelectField>
          </label>
          {current && !current.paused && count('QUEUED') > 0 ? (
            <Button type="button" variant="outline" disabled={busy} onClick={() => setAsking({ kind: 'pause', id: campaign })}>
              {LABELS.pause}
            </Button>
          ) : null}
          {current?.paused ? (
            <Button type="button" disabled={busy} onClick={() => setAsking({ kind: 'resume', id: campaign })}>
              {LABELS.resume}
            </Button>
          ) : null}
          {current && count('QUEUED') + count('PAUSED') > 0 ? (
            <Button type="button" variant="outline" disabled={busy} onClick={() => setAsking({ kind: 'stop', id: campaign })}>
              {LABELS.stop}
            </Button>
          ) : null}
          {current?.eta ? (
            <span className="flxi-muted">
              {t('Estimated finish:')} {current.eta.label}
            </span>
          ) : null}
          <span className={'flxi-q-health' + (queue.isError ? ' flxi-err' : '')} role="status">
            {queue.isError ? (data ? t('Could not refresh. Retrying shortly.') : '') : data ? t('Updated') + ' · ' + (data.worker ? t('Worker active') : t('WordPress background processing')) : ''}
          </span>
        </div>
        {current && current.total > 0 ? <Progress done={current.total - count('QUEUED') - count('PROCESSING') - count('PAUSED')} total={current.total} label={current.name} /> : null}
        {current?.wait || paused ? (
          <p className="flxi-q-wait" role="status">
            {[current?.wait, paused].filter(Boolean).join(' · ')}
          </p>
        ) : null}
        {data?.counts.length ? (
          <dl className="flxi-q-stats">
            {data.counts.map((c) => (
              <div key={c.status} className="flxi-q-stat">
                <dd>{c.count}</dd>
                <dt>{c.label}</dt>
              </div>
            ))}
          </dl>
        ) : null}
        <p className="flxi-muted">{t('Stopping the local queue does not recall messages already accepted by a provider. Netgsm cancellation is available only for future scheduled sends.')}</p>
      </Card>

      {queue.isError && !data ? (
        <p className="flxi-err" role="alert">
          {errorText(queue.error, t('Something went wrong.'))}{' '}
          <Button type="button" variant="link" size={null} onClick={() => void queue.refetch()}>
            {t('Try again')}
          </Button>
        </p>
      ) : null}
      {queue.isLoading && !data ? <Loading /> : null}

      {data?.batches.map((b) => (
        <Card key={b.token} className="flxi-card">
          <CardTitle className="flxi-card__title">Netgsm · {b.jobId ?? '—'}</CardTitle>
          <p>
            {t('Last report')}: {b.checkedAt?.label ?? '—'}
            {b.error ? ' · ' + b.error : ''}
          </p>
          <div className="flxi-actions">
            <Button type="button" variant="outline" disabled={!b.canReport || busy} onClick={() => setAsking({ kind: 'report', token: b.token })}>
              {LABELS.report}
            </Button>
            {b.canCancel ? (
              <Button type="button" variant="outline" disabled={busy} onClick={() => setAsking({ kind: 'cancel', token: b.token })}>
                {LABELS.cancel}
              </Button>
            ) : null}
          </div>
        </Card>
      ))}

      {data ? (
        <>
          <Card className="flxi-card flxi-card--flush" aria-busy={queue.isPlaceholderData}>
            <CardTitle className="flxi-card__title flxi-q-title">{t('Recipients')}</CardTitle>
            <div className="flxi-tablewrap flxi-q-rows" tabIndex={0} role="region" aria-label={t('Recipients')}>
              <Table className="flxi-table flxi-table--q">
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{t('Recipient')}</TableHead>
                    <TableHead scope="col">{t('Channel')}</TableHead>
                    <TableHead scope="col">{t('Status')}</TableHead>
                    <TableHead scope="col">{t('Attempts')}</TableHead>
                    <TableHead scope="col">{t('Provider job ID')}</TableHead>
                    <TableHead scope="col">{t('Date')}</TableHead>
                    <TableHead scope="col">{t('Error')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length ? null : (
                    <TableRow>
                      <TableCell colSpan={7} className="flxi-empty">
                        {t('No queue entries yet.')}
                      </TableCell>
                    </TableRow>
                  )}
                  {rows.map((r) => (
                    <TableRow key={r.databaseId}>
                      <TableCell className="flxi-break">
                        <bdi>{r.recipient}</bdi>
                        {r.name ? <div className="flxi-muted">{r.name}</div> : null}
                      </TableCell>
                      <TableCell>{r.channelLabel}</TableCell>
                      <TableCell>
                        <Badge radius="full" variant={TONES[r.status] ?? 'secondary'}>
                          {r.statusLabel}
                        </Badge>
                      </TableCell>
                      <TableCell data-label={t('Attempts')}>{r.attempts}</TableCell>
                      <TableCell data-label={t('Provider job ID')} className={r.jobId ? '' : 'flxi-q-none'}>{r.jobId ?? '—'}</TableCell>
                      <TableCell className="flxi-nowrap">{r.at?.label ?? '—'}</TableCell>
                      <TableCell className={r.error ? 'flxi-q-err' : 'flxi-q-none'}>{r.error ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
          <ListPages total={data.rows.totalCount ?? 0} per={PER} page={page} onPage={setPage} />
          <Card className="flxi-card">
            <CardTitle className="flxi-card__title">{t('Operational history')}</CardTitle>
            <p className="flxi-muted">{t('Recent background events across plugins. Message content and credentials are excluded. Detailed delivery records remain in Log.')}</p>
            {data.events.length ? (
              <ol className="flxi-q-events" tabIndex={0} aria-label={t('Operational history')}>
                {data.events.map((e, i) => (
                  <li key={(e.at?.iso ?? '') + e.event + i}>
                    <time dateTime={e.at?.iso}>{e.at?.label ?? ''}</time>
                    <code>{e.event}</code>
                    <span>{e.detail}</span>
                  </li>
                ))}
              </ol>
            ) : null}
          </Card>
        </>
      ) : null}

      {asking ? <ConfirmDialog title={LABELS[asking.kind]} text={t('Continue with this action?')} yes={LABELS[asking.kind]} danger={asking.kind === 'stop' || asking.kind === 'cancel'} busy={busy} onYes={() => void run(asking)} onClose={() => setAsking(null)} /> : null}
    </div>
  );
}

/** Are there messages that still have to be sent or reported? */
function waiting(data: FlxMailQueueQuery | undefined): boolean {
  return Boolean(data?.flxMailQueue.counts.some((c) => (c.status === 'QUEUED' || c.status === 'PROCESSING' || c.status === 'SUBMITTED') && c.count > 0));
}

/** Sends the queue slice by slice while `on`. Returns the text of the mailbox's daily limit while it is used up. */
function usePump(on: boolean, after: () => void): string {
  const { mutateAsync } = useFlxMutation(FlxMailQueueRun);
  const [paused, setPaused] = useState('');
  const done = useRef(after);
  done.current = after;
  useEffect(() => {
    if (!on) return;
    let timer = 0;
    let live = true;
    const step = async () => {
      let next = POLL;
      try {
        const r = (await mutateAsync({ input: {} })).flxMailQueueRun;
        if (!live) return;
        setPaused(r?.pausedText ?? '');
        if (r?.pausedText) next = PAUSED;
        else if (r?.processed) next = SOON;
        if (r?.processed) done.current();
      } catch {
        next = POLL * 3; // The list says when the server cannot be reached.
      }
      if (live) timer = window.setTimeout(() => void step(), next);
    };
    timer = window.setTimeout(() => void step(), 0);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [on, mutateAsync]);
  return on ? paused : '';
}

function Progress({ done, total, label }: { done: number; total: number; label: string }) {
  const n = Math.max(0, Math.min(total, done));
  const pct = Math.round((n / total) * 100);
  return (
    <div className="flxi-q-progress">
      <div className="flxi-q-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={n}>
        <span style={{ width: pct + '%' }} />
      </div>
      <span className="flxi-muted">
        {n} / {total}
      </span>
    </div>
  );
}
