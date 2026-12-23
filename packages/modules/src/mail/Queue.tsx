// Queue: live progress of the sends. Reading sends nothing. Where the server has no background worker, the open
// page sends the queue slice by slice (flxMailQueueRun), as long as its tab is visible.
import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxMailCampaignNames, FlxMailCampaignPause, FlxMailCampaignResume, FlxMailCampaigns, FlxMailCampaignStop, FlxMailNetgsmCancel, FlxMailNetgsmReport, FlxMailQueue, FlxMailQueueRun } from '@fluxwp/graphql/operations';
import type { FlxMailQueueQuery } from '@fluxwp/graphql/types';
import { History, Send, Users } from 'lucide-react';
import { DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Progress, SelectField, SelectOption, Stat, StatGroup } from '@fluxwp/ui/reui';
import { ConfirmDialog, EmptyBox, Note, Section, StatusBadge, type Tone } from '../parts';
import { cursorAt, errorText, LoadError, payloadError, useMail, useVisible } from './common';

type Row = FlxMailQueueQuery['flxMailQueue']['rows']['nodes'][number];
type Status = Row['status'];
type Action = { kind: 'stop' | 'pause' | 'resume'; id: number } | { kind: 'cancel' | 'report'; token: string };

const PER = 50;
const SOON = 2_000;
const POLL = 10_000;
const QUIET = 15_000;
const PAUSED = 300_000;

const TONES: Partial<Record<Status, Tone>> = {
  DELIVERED: 'ok',
  SENT: 'ok',
  FAILED: 'bad',
  PROCESSING: 'info',
  SUBMITTED: 'info',
  PAUSED: 'warn',
  UNKNOWN: 'warn',
};

export function QueuePage({ campaign }: { campaign: number }) {
  const { t, go, toast, lang } = useMail();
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

  const num = (n: number) => n.toLocaleString(lang);
  const done = current ? Math.max(0, Math.min(current.total, current.total - count('QUEUED') - count('PROCESSING') - count('PAUSED'))) : 0;
  const wait = [current?.wait, paused].filter(Boolean).join(' · ');

  const columns: DataTableColumn<Row>[] = [
    {
      id: 'recipient',
      label: t('Recipient'),
      className: 'flxpt-block',
      render: (r) => (
        <span className="flxpt-cell">
          <bdi>{r.recipient}</bdi>
          {r.name ? <small>{r.name}</small> : null}
        </span>
      ),
    },
    { id: 'channel', label: t('Channel'), minPreset: 'simple', render: (r) => r.channelLabel },
    {
      id: 'status',
      label: t('Status'),
      minPreset: 'simple',
      className: 'flxmail-break',
      render: (r) => (
        <span className="flxpt-cell">
          <StatusBadge tone={TONES[r.status]}>{r.statusLabel}</StatusBadge>
          {r.error ? <small className="flxmail-bad">{r.error}</small> : null}
        </span>
      ),
    },
    { id: 'attempts', label: t('Attempts'), className: 'flxpt-num flxpt-tabular', render: (r) => num(r.attempts) },
    { id: 'job', label: t('Provider job ID'), render: (r) => (r.jobId ? <bdi>{r.jobId}</bdi> : '—') },
    { id: 'date', label: t('Date'), className: 'flxpt-nowrap', render: (r) => r.at?.label ?? '—' },
  ];

  return (
    <>
      <Section>
        <div className="flxpt-row">
          <SelectField className="flxmail-pick" aria-label={t('Campaign')} value={campaign ? String(campaign) : ''} onValueChange={(v) => go('queue', v ? { campaign: v } : undefined)}>
            <SelectOption value="">{t('All sends')}</SelectOption>
            {unlisted ? <SelectOption value={String(campaign)}>{current ? current.name + ' · ' + current.statusLabel : '#' + campaign}</SelectOption> : null}
            {list.map((c) => (
              <SelectOption key={c.databaseId} value={String(c.databaseId)}>
                {c.name + ' · ' + c.statusLabel}
              </SelectOption>
            ))}
          </SelectField>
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
            <span className="flxpt-muted">
              {t('Estimated finish:')} {current.eta.label}
            </span>
          ) : null}
          <span className={'is-last ' + (queue.isError ? 'flxmail-bad' : 'flxpt-muted')} role="status">
            {queue.isError ? (data ? t('Could not refresh. Retrying shortly.') : '') : data ? t('Updated') + ' · ' + (data.worker ? t('Worker active') : t('WordPress background processing')) : ''}
          </span>
        </div>
        {current && current.total > 0 ? (
          <div className="flxmail-progress">
            <Progress aria-label={current.name} value={done} max={current.total} />
            <span className="flxpt-muted flxpt-tabular">
              {num(done)} / {num(current.total)}
            </span>
          </div>
        ) : null}
        {wait ? <Note>{wait}</Note> : null}
        {data?.counts.length ? (
          <StatGroup>
            {data.counts.map((c) => (
              <Stat key={c.status} label={c.label} value={num(c.count)} tone={c.status === 'FAILED' && c.count > 0 ? 'danger' : 'default'} />
            ))}
          </StatGroup>
        ) : null}
        <p className="flxpt-muted">{t('Stopping the local queue does not recall messages already accepted by a provider. Netgsm cancellation is available only for future scheduled sends.')}</p>
      </Section>

      {queue.isError && !data ? <LoadError error={queue.error} retry={() => void queue.refetch()} /> : null}
      {queue.isLoading && !data ? <Loading /> : null}

      {data?.batches.map((b) => (
        <Section key={b.token} icon={Send} title={'Netgsm · ' + (b.jobId ?? '—')}>
          <p>
            {t('Last report')}: {b.checkedAt?.label ?? '—'}
            {b.error ? ' · ' + b.error : ''}
          </p>
          <div className="flxpt-row">
            <Button type="button" variant="outline" disabled={!b.canReport || busy} onClick={() => setAsking({ kind: 'report', token: b.token })}>
              {LABELS.report}
            </Button>
            {b.canCancel ? (
              <Button type="button" variant="outline" disabled={busy} onClick={() => setAsking({ kind: 'cancel', token: b.token })}>
                {LABELS.cancel}
              </Button>
            ) : null}
          </div>
        </Section>
      ))}

      {data ? (
        <>
          <DataTable<Row>
            id="flxi-queue"
            label={t('Recipients')}
            locale={lang}
            header={<h2 className="flxpt-head">{t('Recipients')}</h2>}
            rows={rows}
            rowId={(r) => String(r.databaseId)}
            columns={columns}
            features={['pagination', 'resizing', 'reordering']}
            busy={queue.isPlaceholderData}
            pagination={{ total: data.rows.totalCount ?? 0, per: PER, page, onPage: setPage }}
            status={rows.length === 0 ? <EmptyBox icon={Users} title={t('No queue entries yet.')} /> : undefined}
          />
          <Section icon={History} title={t('Operational history')} description={t('Recent background events across plugins. Message content and credentials are excluded. Detailed delivery records remain in Log.')}>
            {data.events.length ? (
              <ol className="flxmail-events" tabIndex={0} aria-label={t('Operational history')}>
                {data.events.map((e, i) => (
                  <li key={(e.at?.iso ?? '') + e.event + i}>
                    <time dateTime={e.at?.iso}>{e.at?.label ?? ''}</time>
                    <code>{e.event}</code>
                    <span>{e.detail}</span>
                  </li>
                ))}
              </ol>
            ) : null}
          </Section>
        </>
      ) : null}

      {asking ? (
        <ConfirmDialog
          title={LABELS[asking.kind]}
          text={t('Continue with this action?')}
          cancel={t('Cancel')}
          action={LABELS[asking.kind]}
          safe={asking.kind !== 'stop' && asking.kind !== 'cancel'}
          busy={busy}
          onConfirm={() => void run(asking)}
          onClose={() => setAsking(null)}
        />
      ) : null}
    </>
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
