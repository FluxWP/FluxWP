// Background jobs of the assistant, live while the tab is open.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatJobs, FlxChatJobsScan, FlxChatJobTrace } from '@fluxwp/graphql/operations';
import type { FlxChatJobsQuery } from '@fluxwp/graphql/types';
import { Empty, Loading } from '@fluxwp/ui';
import { Badge, Button, DialogFooter, Stat, StatGroup } from '@fluxwp/ui/reui';
import { FormDialog, Note, Section } from '../../parts';
import { DataRows, errorText, payloadError, useAdminUrl, useTexts, useVisible, type T } from '../common';
import { money, seconds, useCopy, type BadgeKind } from './parts';
import { useStudio } from './studio';

type Job = FlxChatJobsQuery['flxChatJobs']['nodes'][number];

function jobStatus(status: string, t: T): [string, BadgeKind] {
  switch (status) {
    case 'queued': return [t('Queued'), 'secondary'];
    case 'running': return [t('Running'), 'info-light'];
    case 'done': return [t('Finished'), 'success-light'];
    case 'skipped': return [t('Skipped'), 'secondary'];
    case 'error': return [t('Error'), 'destructive-light'];
    case 'stale': return [t('Interrupted'), 'warning-light'];
    default: return [status, 'secondary'];
  }
}

export function JobsTab() {
  const { t, num } = useTexts();
  const { tab, say, fail } = useStudio();
  const visible = useVisible();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const admin = useAdminUrl();
  const [trace, setTrace] = useState(0);
  const q = useFlxQuery(FlxChatJobs, {}, { staleTime: 5_000, refetchInterval: tab === 'jobs' && visible ? 10_000 : false });
  const scan = useFlxMutation(FlxChatJobsScan, {
    onSuccess: ({ flxChatJobsScan: r }) => {
      const problem = payloadError(r, t);
      if (problem) return say(problem, true);
      if (r?.jobs) qc.setQueryData<FlxChatJobsQuery>(flxQueryKey(scope, FlxChatJobs, {}), { flxChatJobs: r.jobs });
      say(t('{n} chats queued', { n: r?.queued ?? 0 }));
    },
    onError: fail,
  });
  const j = q.data?.flxChatJobs;
  if (!j) return q.isError ? <Note kind="bad">{errorText(q.error, t)}</Note> : <Loading />;
  const row = (x: Job) => {
    const [text, kind] = jobStatus(x.status, t);
    return {
      key: x.databaseId,
      cells: [
        x.kind === 'reply' ? t('Replies') : x.kind === 'reminder' ? t('Reminder') : t('Summary') + (x.manual ? ' · ' + t('manual') : ''),
        <a key="a" href={x.url}>{x.title}</a>,
        <Badge key="s" variant={kind}>{text}</Badge>,
        (x.started ?? x.created)?.label ?? '–',
        x.finished ? seconds(x.ms, t) : '–',
        x.tokens ? num(x.tokens) : '–',
        x.cost ? money(x.cost) : '–',
        <span key="n">
          {[x.attempts > 1 && t('attempt {n}', { n: x.attempts }), x.note === 'cont' ? t('continued') : x.note].filter(Boolean).join(' · ')}{' '}
          {x.hasTrace && <Button type="button" variant="link" size={null} aria-label={t('Trace') + ' #' + x.databaseId} onClick={() => setTrace(x.databaseId)}>{t('Trace')}</Button>}
        </span>,
      ],
    };
  };
  return (
    <>
      {q.isError && <Note kind="bad">{errorText(q.error, t)}</Note>}
      {!j.enabled && <Note kind="warn">{t('Contact memory is off; summary jobs do not run.')} <a href={admin('flx-chat-ayarlar&tab=ai')}>{t('Settings')}</a></Note>}
      {j.pausedReason && <Note kind="warn">{t('Summaries paused for 30 minutes: {r}', { r: j.pausedReason })}</Note>}
      <StatGroup>
        <Stat value={num(j.working) + ' / ' + num(j.max)} label={t('Running workers')} />
        <Stat value={num(j.replying)} label={t('Chats being answered')} />
        <Stat value={num(j.summarizing)} label={t('Chats being summarized')} />
        <Stat value={num(j.queued)} label={t('Queued')} />
        <Stat value={num(j.waiting)} label={t('Chats not yet expired')} />
        <Stat value={num(j.doneToday) + ' · ' + money(j.costToday)} label={t('Summaries today · USD')} />
      </StatGroup>
      <Section
        title={t('Recent jobs')}
        description={t('People who are writing are answered first; no summary starts while someone is being answered or waiting. Chats quiet for {h} hours are summarized only between {w}. At most {m} jobs run at once, {r} workers are reserved for replies (a benchmark counts as one). Refreshes every 10 s.', { h: j.hours, w: j.window, m: j.max, r: j.reserved })}
        actions={<Button type="button" variant="outline" disabled={scan.isPending} aria-busy={scan.isPending} onClick={() => scan.mutate({ input: {} })}>{t('Scan now')}</Button>}
      >
        {!j.nodes.length ? <Empty title={t('No jobs yet.')} /> : <DataRows label={t('Recent jobs')} head={[t('Job'), t('Conversation'), t('Status'), t('Started'), t('Duration'), t('Tokens'), t('Cost'), t('Note')]} lines={j.nodes.map(row)} />}
      </Section>
      {trace > 0 && <TraceDialog id={trace} onClose={() => setTrace(0)} />}
    </>
  );
}

/** What an answer did: thinking, tools with what went in and out, time and tokens. */
function TraceDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const { t, num } = useTexts();
  const copy = useCopy();
  const q = useFlxQuery(FlxChatJobTrace, { id }, { staleTime: 60_000 });
  const r = q.data?.flxChatJobTrace;
  return (
    <FormDialog title={t('Trace') + ' #' + id} size="lg" onClose={onClose}>
      {!r ? (
        q.isError ? <Note kind="bad">{errorText(q.error, t)}</Note> : <Loading />
      ) : (
        <>
          <p className="flxpt-muted">
            {[r.thinkLevel && t('Thinking') + ': ' + r.thinkLevel, r.loop && t('A repeated tool call was stopped'), r.continued && t('Time ran out; continued in the background'), r.error && t('Error') + ': ' + r.error].filter(Boolean).join(' · ')}
          </p>
          <ol className="flxca-trace">
            {r.steps.map((s, i) => (
              <li key={i}>
                <h3>{[i + 1 + '. ' + s.model, seconds(s.ms, t), '↑' + num(s.tokensIn) + ' ↓' + num(s.tokensOut), s.cost > 0 && money(s.cost)].filter(Boolean).join(' · ')}</h3>
                {s.thinking && (
                  <details className="flxca-details">
                    <summary>{t('Thinking')}</summary>
                    <pre className="flxca-pre">{s.thinking}</pre>
                  </details>
                )}
                {s.tools.map((x, k) => (
                  <div key={k}>
                    <p><b>{x.name}</b> <code>{x.args}</code> · {seconds(x.ms, t)}</p>
                    {x.result && <pre className="flxca-pre">{x.result}</pre>}
                  </div>
                ))}
                {s.text && <pre className="flxca-pre">{s.text}</pre>}
              </li>
            ))}
          </ol>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => copy(r.text)}>{t('Copy text')}</Button>
          </DialogFooter>
        </>
      )}
    </FormDialog>
  );
}
