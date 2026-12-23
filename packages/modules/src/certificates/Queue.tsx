// Send queue (page-queue.php): every message with its state. While the page is open and messages wait, it also sends
// them step by step (flxCertificateQueueStep), so a site without a reliable cron still delivers.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Send } from 'lucide-react';
import { DataTable, ListFilters, Loading, listPerPage, type DataTableColumn } from '@fluxwp/ui';
import { Button, Card, Label, Progress, Segmented, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCertificateMessageCancel, FlxCertificateMessageRetry, FlxCertificateMessages, FlxCertificateQueueStep } from '@fluxwp/graphql/operations';
import type { FlxCertificateChannel, FlxCertificateMessageFilterInput, FlxCertificateMessageStatus, FlxCertificateMessagesQuery } from '@fluxwp/graphql/types';
import { EmptyBox, Note } from '../parts';
import { msg, type Translate } from './i18n';
import { to } from './routing';
import { CHANNEL_NAME, ChannelIcon, HeadActions, Link, LoadError, PER_PAGE, Rich, State, afterOf, ask, errText, useGo, useHead, type Notice } from './shared';

type Row = FlxCertificateMessagesQuery['flxCertificateMessages']['nodes'][number];
type Batch = FlxCertificateMessagesQuery['flxCertificateQueue']['batches'][number];
const STATUS: [FlxCertificateMessageStatus, 'queued' | 'processing' | 'sent' | 'failed' | 'cancelled', string][] = [
  ['QUEUED', 'queued', msg('Queued')],
  ['PROCESSING', 'processing', msg('Sending now')],
  ['SENT', 'sent', msg('Sent')],
  ['FAILED', 'failed', msg('Failed')],
  ['CANCELLED', 'cancelled', msg('Cancelled')],
];
const CHANNELS: FlxCertificateChannel[] = ['EMAIL', 'SMS', 'WHATSAPP'];
/** Seconds between two looks at a queue where nothing is due. */
const IDLE = 10;

function filterOf(q: URLSearchParams): FlxCertificateMessageFilterInput {
  const out: FlxCertificateMessageFilterInput = {};
  const status = STATUS.find(([, key]) => key === q.get('status'))?.[0];
  const channel = CHANNELS.find((c) => c.toLowerCase() === q.get('channel'));
  if (status) out.status = status;
  if (channel) out.channel = channel;
  if (Number(q.get('batch'))) out.batchId = Number(q.get('batch'));
  if (Number(q.get('cert'))) out.certificateId = Number(q.get('cert'));
  if (q.get('s')) out.search = q.get('s');
  return out;
}

export function Queue({ t, tn, q, onNotice }: { t: Translate; tn: (single: string, plural: string, n: number) => string; q: URLSearchParams; onNotice: (n: Notice | null) => void }) {
  const go = useGo();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const get = (k: string) => q.get(k) ?? '';
  const [search, setSearch] = useState(get('s'));
  const [per, setPer] = useState(() => listPerPage('flxs-queue', 20));
  const filters = [...q]
    .filter(([k, v]) => k !== 'paged' && v)
    .map(([k, v]) => k + '=' + v)
    .join('&');
  const [at, setAt] = useState({ filters, page: Number(q.get('paged')) || 1 });
  const page = at.filters === filters ? at.page : 1;
  const filter = useMemo(() => filterOf(q), [q]);
  const batch = filter.batchId ?? null;
  const list = useFlxQuery(FlxCertificateMessages, { first: per, after: afterOf((page - 1) * per), filter, batchId: batch }, { placeholderData: (old) => old });
  const queue = list.data?.flxCertificateQueue;
  const rows = list.data?.flxCertificateMessages.nodes ?? [];
  const pending = queue ? queue.counts.queued + queue.counts.processing + queue.adding : 0;
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCertificateMessages) }), [qc, scope]);
  const { running, run } = useSender({ batch, pending, dueIn: queue?.adding ? 0 : (queue?.dueIn ?? null), refresh });
  const retry = useFlxMutation(FlxCertificateMessageRetry);
  const cancel = useFlxMutation(FlxCertificateMessageCancel);
  const [busy, setBusy] = useState(0);
  useHead(t('Send queue'), queue ? t('Sender: %s. While this page is open, waiting messages are also sent from the browser.', queue.runner) : undefined);

  const link = (change: Record<string, string>) => to('queue', { ...Object.fromEntries(q), paged: '', ...change });
  const act = async (id: number, op: () => Promise<{ errors: ReadonlyArray<{ message: string }> } | null | undefined>, done: string) => {
    setBusy(id);
    try {
      const errors = errText((await op())?.errors);
      onNotice(errors ? { kind: 'bad', text: errors } : { kind: 'ok', text: done });
    } catch (e) {
      onNotice({ kind: 'bad', text: e instanceof Error ? e.message : t('Something went wrong.') });
    }
    setBusy(0);
    void refresh();
  };
  const sendAgain = (m: Row) => act(m.databaseId, async () => (await retry.mutateAsync({ input: { id: m.databaseId } })).flxCertificateMessageRetry, t('Queued.'));
  const stop = async (m: Row) => {
    if (await ask(t('Cancel this message?'), true)) await act(m.databaseId, async () => (await cancel.mutateAsync({ input: { id: m.databaseId } })).flxCertificateMessageCancel, t('Message cancelled.'));
  };
  const processNow = async () => {
    onNotice(null);
    try {
      const r = await run();
      if (r?.deferred) onNotice({ kind: 'ok', text: t('Another process is sending the queue right now.') });
      else if (r)
        onNotice({ kind: 'ok', text: r.added ? tn('%d recipient was added to the queue.', '%d recipients were added to the queue.', r.added) : r.processed ? t('%1$s sent, %2$s failed.', r.sent, r.failed) : t('Nothing is due yet.') });
    } catch (e) {
      onNotice({ kind: 'bad', text: e instanceof Error ? e.message : t('Something went wrong.') });
    }
  };

  if (list.isLoading) return <Loading />;
  if (!queue) return <LoadError t={t} error={list.error ?? new Error(t('Something went wrong.'))} onRetry={() => void list.refetch()} />;
  const statusOf = (m: Row) => STATUS.find(([s]) => s === m.status) ?? STATUS[0]!;
  const columns: DataTableColumn<Row>[] = [
    {
      id: 'recipient',
      label: t('Recipient'),
      render: (m) => (
        <div className="flxpt-cell">
          <strong>{m.recipientName || '–'}</strong>
          <small>
            <bdi dir="ltr">{m.recipient}</bdi> · #{m.databaseId}
          </small>
        </div>
      ),
    },
    {
      id: 'channel',
      label: t('Channel'),
      render: (m) => (
        <span className="flxs-inline">
          <ChannelIcon of={m.channel} label={t(CHANNEL_NAME[m.channel])} /> {m.providerName}
        </span>
      ),
    },
    {
      id: 'status',
      label: t('Status'),
      className: 'flxs-c-status',
      render: (m) => {
        const [, key, label] = statusOf(m);
        return (
          <div className="flxpt-cell">
            <span className="flxpt-row is-tight">
              <State of={key}>{t(label)}</State>
              {m.attempts > 1 || (m.status === 'QUEUED' && m.attempts) ? <small>{t('Attempt %d', m.attempts)}</small> : null}
            </span>
            {m.lastError ? <small className="flxs-err">{m.lastError}</small> : null}
          </div>
        );
      },
    },
    {
      id: 'time',
      label: t('Time'),
      render: (m) => (
        <div className="flxpt-cell">
          {m.status === 'SENT' ? t('Sent %s', m.sentAt?.short ?? '–') : m.status === 'QUEUED' ? t('Due %s', m.scheduledAt?.short ?? '–') : (m.updatedAt?.short ?? '–')}
          <small>{t('Added %s', m.createdAt?.short ?? '–')}</small>
        </div>
      ),
    },
    {
      id: 'sender',
      label: t('Sender'),
      render: (m) => (
        <div className="flxpt-cell">
          {m.createdByName}
          <small>{m.source}</small>
        </div>
      ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      render: (m) =>
        m.status === 'FAILED' || m.status === 'CANCELLED' ? (
          <Button variant="outline" size="sm" type="button" disabled={busy === m.databaseId} onClick={() => void sendAgain(m)}>
            {t('Try again')}
          </Button>
        ) : m.status === 'QUEUED' ? (
          <Button variant="outline" size="sm" type="button" disabled={busy === m.databaseId} onClick={() => void stop(m)}>
            {t('Cancel')}
          </Button>
        ) : null,
    },
  ];
  const extra = (get('channel') ? 1 : 0) + (get('cert') ? 1 : 0);
  return (
    <>
      <HeadActions>
        {pending ? (
          <Button variant="outline" type="button" disabled={running} onClick={() => void processNow()}>
            <Send aria-hidden="true" />
            {running ? t('Sending…') : t('Process now')}
          </Button>
        ) : null}
      </HeadActions>
      {list.isError ? <LoadError t={t} error={list.error} onRetry={() => void list.refetch()} /> : null}
      {batch ? (
        <Link to={link({ batch: '' })} className="flxs-inline">
          <ArrowLeft size={16} aria-hidden="true" className="flxpt-flip" />
          {t('All messages')}
        </Link>
      ) : queue.batches.length ? (
        <div className="flxs-batches">
          {queue.batches.map((b) => (
            <BatchCard key={b.databaseId} tn={tn} b={b} to={link({ batch: String(b.databaseId) })} />
          ))}
        </div>
      ) : null}
      <DataTable
        id="flxs-queue"
        label={t('Send queue')}
        rows={rows}
        rowId={(m) => String(m.databaseId)}
        columns={columns}
        busy={list.isPlaceholderData}
        expand={{ label: (m) => t('Details') + ' · ' + (m.recipientName || m.recipient), render: (m) => <Detail t={t} m={m} /> }}
        status={!rows.length ? <EmptyBox icon={Send} title={t('No messages.')} /> : undefined}
        searchActive={get('s') !== ''}
        filtersActive={extra > 0}
        toolbar={({ search: shown, filters: more }) => (
          <ListFilters
            id="flxs-queue"
            chips={
              <Segmented
                aria-label={t('Status')}
                value={get('status')}
                onValueChange={(value) => go(link({ status: value }))}
                options={[{ value: '', label: chip(t('All'), queue.counts.total) }, ...STATUS.map(([, key, label]) => ({ value: key as string, label: chip(t(label), queue.counts[key]) }))]}
              />
            }
            active={extra}
            onClear={extra ? () => go(link({ channel: '', cert: '' })) : undefined}
            search={
              shown && {
                label: t('Search'),
                placeholder: t('Recipient, number, text…'),
                value: search,
                onChange: setSearch,
                onSubmit: () => go(link({ s: search.trim() })),
                onClear: get('s')
                  ? () => {
                      setSearch('');
                      go(link({ s: '' }));
                    }
                  : undefined,
              }
            }
          >
            {more && (
              <Label>
                {t('Channel')}
                <SelectField aria-label={t('Channel')} value={get('channel')} onValueChange={(value) => go(link({ channel: value }))}>
                  <SelectOption value="">{t('All channels')}</SelectOption>
                  {CHANNELS.map((c) => (
                    <SelectOption key={c} value={c.toLowerCase()}>
                      {t(CHANNEL_NAME[c])}
                    </SelectOption>
                  ))}
                </SelectField>
              </Label>
            )}
          </ListFilters>
        )}
        pagination={{
          total: list.data?.flxCertificateMessages.totalCount ?? 0,
          per,
          page,
          options: PER_PAGE,
          onPage: (n) => setAt({ filters, page: n }),
          onPer: (n) => {
            setPer(n);
            setAt({ filters, page: 1 });
          },
        }}
      />
      {queue.scheduled ? null : <Note kind="warn">{t('Note: the WP-Cron schedule was not found. Deactivate the plugin and activate it again.')}</Note>}
    </>
  );
}

const chip = (label: string, count: number) => (
  <>
    {label} <small>{count}</small>
  </>
);

function BatchCard({ tn, b, to: path }: { tn: (single: string, plural: string, n: number) => string; b: Batch; to: string }) {
  return (
    <Card size="sm" className="flxs-batch">
      <Link to={path} className="flxpt-stack">
        <strong className="flxs-inline">
          <ChannelIcon of={b.channel} /> {b.name}
        </strong>
        <Progress value={b.done} max={b.total + b.left} aria-label={b.name} />
        <small>
          {b.done}/{b.total} · {b.sent} ✓ · {b.failed} ✕ · {b.createdByName} · {b.createdAt?.short}
          {b.left ? <div>{tn('%d recipient is still being added', '%d recipients are still being added', b.left)}</div> : null}
        </small>
      </Link>
    </Card>
  );
}

function Detail({ t, m }: { t: Translate; m: Row }) {
  return (
    <div className="flxpt-fields">
      <div className="flxpt-stack">
        {m.subject ? (
          <div>
            <strong>{t('Subject')}:</strong> {m.subject}
          </div>
        ) : null}
        <pre className="flxs-pre">{m.body.replaceAll('{buton}', '[' + t('View certificate') + ']')}</pre>
        {m.certificateId ? <Link to={to('queue', { cert: m.certificateId })}>{t('All deliveries for this certificate')}</Link> : null}
      </div>
      <div className="flxpt-stack">
        <div>
          <strong>{t('Provider response')}</strong>
          {m.externalId ? (
            <>
              {' '}
              · ID: <Rich text={'`' + m.externalId + '`'} />
            </>
          ) : null}
        </div>
        <pre className="flxs-pre">{m.response ?? '–'}</pre>
      </div>
    </div>
  );
}

/**
 * Sends while messages wait: a step at once when one is due, again right after a step that sent something, and
 * otherwise a look every ten seconds at most. Stops while the tab is hidden and when the page is left.
 */
function useSender({ batch, pending, dueIn, refresh }: { batch: number | null; pending: number; dueIn: number | null; refresh: () => Promise<void> }) {
  const step = useFlxMutation(FlxCertificateQueueStep);
  const [running, setRunning] = useState(false);
  const lock = useRef(false);
  const live = useRef({ batch, pending, refresh, mutate: step.mutateAsync });
  live.current = { batch, pending, refresh, mutate: step.mutateAsync };
  const run = useCallback(async () => {
    if (lock.current) return null;
    lock.current = true;
    setRunning(true);
    try {
      const now = live.current;
      const r = (await now.mutate({ input: { batchId: now.batch } })).flxCertificateQueueStep;
      if (!r) return null;
      if (r.errors.length) throw new Error(errText(r.errors));
      const left = (r.counts?.queued ?? 0) + (r.counts?.processing ?? 0) + r.adding;
      if (r.processed || r.added || left !== now.pending) await now.refresh();
      return r;
    } finally {
      lock.current = false;
      setRunning(false);
    }
  }, []);
  const waits = pending > 0;
  const soon = dueIn !== null && dueIn <= 0;
  useEffect(() => {
    if (!waits) return;
    let timer = 0;
    let gone = false;
    const plan = (seconds: number) => {
      window.clearTimeout(timer);
      if (!gone) timer = window.setTimeout(() => void tick(), seconds * 1000);
    };
    const tick = async () => {
      if (document.hidden) return; // visibilitychange starts it again
      try {
        const r = await run();
        plan(r?.added || (r?.processed && !r.deferred) ? 1 : Math.min(60, Math.max(IDLE, r?.dueIn ?? IDLE)));
      } catch {
        plan(30);
      }
    };
    const shown = () => {
      if (!document.hidden) plan(1);
    };
    document.addEventListener('visibilitychange', shown);
    plan(soon ? 2 : IDLE);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', shown);
    };
  }, [waits, soon, run]);
  return { running, run };
}
