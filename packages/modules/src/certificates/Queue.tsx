// Send queue (page-queue.php): every message with its state. While the page is open and messages wait, it also sends
// them step by step (flxCertificateQueueStep), so a site without a reliable cron still delivers.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ListBar, ListPages, listPerPage } from '@fluxwp/ui';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCertificateMessageCancel, FlxCertificateMessageRetry, FlxCertificateMessages, FlxCertificateQueueStep } from '@fluxwp/graphql/operations';
import type { FlxCertificateChannel, FlxCertificateMessageFilterInput, FlxCertificateMessageStatus, FlxCertificateMessagesQuery } from '@fluxwp/graphql/types';
import { msg, type Translate } from './i18n';
import { to } from './routing';
import { CHANNEL_ICON, CHANNEL_NAME, Link, LoadError, PER_PAGE, Rich, Skeleton, afterOf, ask, errText, useGo, useHead, type Notice } from './shared';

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
  const filters = [...q].filter(([k, v]) => k !== 'paged' && v).map(([k, v]) => k + '=' + v).join('&');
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
  const [open, setOpen] = useState<number[]>([]);
  const [busy, setBusy] = useState(0);
  useHead(t('Send queue'), queue ? t('Sender: %s. While this page is open, waiting messages are also sent from the browser.', queue.runner) : undefined);

  const link = (change: Record<string, string>) => to('queue', { ...Object.fromEntries(q), paged: '', ...change });
  const act = async (id: number, op: () => Promise<{ errors: ReadonlyArray<{ message: string }> } | null | undefined>, done: string) => {
    setBusy(id);
    try {
      const errors = errText((await op())?.errors);
      onNotice(errors ? { kind: 'err', text: errors } : { kind: 'ok', text: done });
    } catch (e) {
      onNotice({ kind: 'err', text: e instanceof Error ? e.message : t('Something went wrong.') });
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
      else if (r) onNotice({ kind: 'ok', text: r.added ? tn('%d recipient was added to the queue.', '%d recipients were added to the queue.', r.added) : r.processed ? t('%1$s sent, %2$s failed.', r.sent, r.failed) : t('Nothing is due yet.') });
    } catch (e) {
      onNotice({ kind: 'err', text: e instanceof Error ? e.message : t('Something went wrong.') });
    }
  };

  if (list.isLoading) return <Skeleton t={t} rows={8} />;
  if (!queue) return <LoadError t={t} error={list.error ?? new Error(t('Something went wrong.'))} onRetry={() => void list.refetch()} />;
  return (
    <>
      {list.isError ? <LoadError t={t} error={list.error} onRetry={() => void list.refetch()} /> : null}
      {batch ? (
        <p>
          <Link to={link({ batch: '' })}>← {t('All messages')}</Link>
        </p>
      ) : queue.batches.length ? (
        <div className="flxs-batches">
          {queue.batches.map((b) => (
            <BatchCard key={b.databaseId} tn={tn} b={b} to={link({ batch: String(b.databaseId) })} />
          ))}
        </div>
      ) : null}
      <div className="flxs-tabs">
        <Link to={link({ status: '' })} className={get('status') ? '' : 'is-on'}>
          {t('All')} <b>{queue.counts.total}</b>
        </Link>
        {STATUS.map(([, key, label]) => (
          <Link key={key} to={link({ status: key })} className={'flxs-tab--' + key + (get('status') === key ? ' is-on' : '')}>
            {t(label)} <b>{queue.counts[key]}</b>
          </Link>
        ))}
        <span className="flxs-tabs__right" aria-live="polite">
          {pending ? (
            <button type="button" className="button button-small" disabled={running} onClick={() => void processNow()}>
              {running ? t('Sending…') : t('Process now')}
            </button>
          ) : null}
        </span>
      </div>
      <ListBar
        id="flxs-queue"
        className="flxs-filters"
        onSubmit={() => go(link({ s: search.trim() }))}
        onClear={
          get('s') || get('channel') || get('cert')
            ? () => {
                setSearch('');
                go(to('queue', { batch: get('batch'), status: get('status') }));
              }
            : undefined
        }
        search={<input type="search" value={search} placeholder={t('Recipient, number, text…')} aria-label={t('Search')} onChange={(e) => setSearch(e.target.value)} />}
        searchLabel={false}
        primary={
          <select aria-label={t('Channel')} value={get('channel')} onChange={(e) => go(link({ channel: e.target.value }))}>
            <option value="">{t('All channels')}</option>
            {CHANNELS.map((c) => (
              <option key={c} value={c.toLowerCase()}>
                {t(CHANNEL_NAME[c])}
              </option>
            ))}
          </select>
        }
      />
      <table className="widefat flxs-table flxs-table--queue" aria-busy={list.isPlaceholderData}>
        <thead>
          <tr>
            <th>#</th>
            <th>{t('Recipient')}</th>
            <th>{t('Channel')}</th>
            <th>{t('Status')}</th>
            <th>{t('Time')}</th>
            <th>{t('Sender')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {!rows.length ? (
            <tr>
              <td colSpan={7} className="flxs-empty">
                {t('No messages.')}
              </td>
            </tr>
          ) : null}
          {rows.map((m) => {
            const [, key, label] = STATUS.find(([s]) => s === m.status) ?? STATUS[0]!;
            const shown = open.includes(m.databaseId);
            return (
              <Fragment key={m.databaseId}>
                <tr>
                  <td data-label="#">{m.databaseId}</td>
                  <td data-label={t('Recipient')}>
                    <div>
                      <strong>{m.recipientName || '–'}</strong>
                      <div className="flxs-muted">{m.recipient}</div>
                    </div>
                  </td>
                  <td data-label={t('Channel')}>
                    <span className={'dashicons ' + CHANNEL_ICON[m.channel.toLowerCase()]} title={t(CHANNEL_NAME[m.channel])} /> {m.providerName}
                  </td>
                  <td data-label={t('Status')}>
                    <div>
                      <span className={'flxs-pill flxs-pill--' + key}>{t(label)}</span>{' '}
                      {m.attempts > 1 || (m.status === 'QUEUED' && m.attempts) ? <span className="flxs-muted">{t('Attempt %d', m.attempts)}</span> : null}
                      {m.lastError ? <div className="flxs-err">{m.lastError}</div> : null}
                    </div>
                  </td>
                  <td data-label={t('Time')} className="flxs-muted">
                    <div>
                      {m.status === 'SENT' ? t('Sent %s', m.sentAt?.short ?? '–') : m.status === 'QUEUED' ? t('Due %s', m.scheduledAt?.short ?? '–') : (m.updatedAt?.short ?? '–')}
                      <div>{t('Added %s', m.createdAt?.short ?? '–')}</div>
                    </div>
                  </td>
                  <td data-label={t('Sender')}>
                    {m.createdByName}
                    <div className="flxs-muted">{m.source}</div>
                  </td>
                  <td className="flxs-actions-cell">
                    <button type="button" className="button button-small" aria-expanded={shown} onClick={() => setOpen(shown ? open.filter((i) => i !== m.databaseId) : [...open, m.databaseId])}>
                      {t('Details')}
                    </button>{' '}
                    {m.status === 'FAILED' || m.status === 'CANCELLED' ? (
                      <button type="button" className="button button-small" disabled={busy === m.databaseId} onClick={() => void sendAgain(m)}>
                        {t('Try again')}
                      </button>
                    ) : m.status === 'QUEUED' ? (
                      <button type="button" className="button button-small" disabled={busy === m.databaseId} onClick={() => void stop(m)}>
                        {t('Cancel')}
                      </button>
                    ) : null}
                  </td>
                </tr>
                {shown ? (
                  <tr className="flxs-detail">
                    <td colSpan={7}>
                      <Detail t={t} m={m} />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <ListPages
        id="flxs-queue"
        total={list.data?.flxCertificateMessages.totalCount ?? 0}
        per={per}
        page={page}
        options={PER_PAGE}
        onPage={(n) => setAt({ filters, page: n })}
        onPer={(n) => {
          setPer(n);
          setAt({ filters, page: 1 });
        }}
      />
      {queue.scheduled ? null : <p className="flxs-muted">{t('Note: the WP-Cron schedule was not found. Deactivate the plugin and activate it again.')}</p>}
    </>
  );
}

function BatchCard({ tn, b, to: path }: { tn: (single: string, plural: string, n: number) => string; b: Batch; to: string }) {
  return (
    <Link to={path} className="flxs-batch">
      <div className="flxs-batch__name">
        <span className={'dashicons ' + CHANNEL_ICON[b.channel.toLowerCase()]} aria-hidden="true" /> {b.name}
      </div>
      <div className="flxs-bar">
        <span style={{ width: (b.total ? Math.round((100 * b.done) / (b.total + b.left)) : 0) + '%' }} />
      </div>
      <div className="flxs-muted">
        {b.done}/{b.total} · {b.sent} ✓ · {b.failed} ✕ · {b.createdByName} · {b.createdAt?.short}
        {b.left ? <div>{tn('%d recipient is still being added', '%d recipients are still being added', b.left)}</div> : null}
      </div>
    </Link>
  );
}

function Detail({ t, m }: { t: Translate; m: Row }) {
  return (
    <div className="flxs-detail__grid">
      <div>
        {m.subject ? (
          <div>
            <strong>{t('Subject')}:</strong> {m.subject}
          </div>
        ) : null}
        <pre className="flxs-pre">{m.body.replaceAll('{buton}', '[' + t('View certificate') + ']')}</pre>
        {m.certificateId ? <Link to={to('queue', { cert: m.certificateId })}>{t('All deliveries for this certificate')}</Link> : null}
      </div>
      <div>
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
