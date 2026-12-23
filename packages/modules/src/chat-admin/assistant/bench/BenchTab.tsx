// Benchmark: scenarios played with the real model in the background of the server. The open page only watches; when the
// server cannot go on by itself, it pushes one step.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatBench, FlxChatBenchReport, FlxChatBenchRunDelete, FlxChatBenchRuns, FlxChatBenchRunStart, FlxChatBenchRunState, FlxChatBenchRunStep } from '@fluxwp/graphql/operations';
import type { FlxChatBenchQuery, FlxChatBenchRunsQuery } from '@fluxwp/graphql/types';
import { confirmDialog, Empty, Loading } from '@fluxwp/ui';
import { Badge, Button, Progress, Stat, StatGroup, Tabs, TabsList, TabsTrigger } from '@fluxwp/ui/reui';
import { Note, Section } from '../../../parts';
import { DataRows, errorText, payloadError, useTexts, useVisible } from '../../common';
import { AskDialog, money } from '../parts';
import { useStudio } from '../studio';
import { RunForm } from './RunForm';
import { RunView } from './RunView';
import { Scenarios } from './Scenarios';
import { BenchContext, firstConfig, limitOf, percent, runStatus, startInput, tone, useBench, type BenchActions, type Run, type RunConfig } from './shared';

type RunsData = FlxChatBenchRunsQuery['flxChatBenchRuns'];

export function BenchTab() {
  const { t } = useTexts();
  const { tab, setMonth, fail } = useStudio();
  const visible = useVisible();
  const { client, scope } = useGraphQL();
  const qc = useQueryClient();
  const [view, setView] = useState<'runs' | 'scenarios'>('runs');
  const [opened, setOpened] = useState(0);
  const [config, setConfig] = useState<RunConfig>(firstConfig);
  const [ask, setAsk] = useState<Run | null>(null);
  const bench = useFlxQuery(FlxChatBench, {}, { staleTime: 300_000 });
  const runs = useFlxQuery(FlxChatBenchRuns, {}, {
    staleTime: 5_000,
    refetchInterval: (q) => (tab === 'bench' && visible && q.state.data?.flxChatBenchRuns.runs.some((r) => r.status === 'running') ? 10_000 : false),
  });
  const begin = useFlxMutation(FlxChatBenchRunStart, {});
  const state = useFlxMutation(FlxChatBenchRunState, {});
  const list = runs.data?.flxChatBenchRuns;
  const month = list?.month;
  useEffect(() => {
    if (month) setMonth(month);
  }, [month, setMonth]);

  const refresh = () => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxChatBenchRuns, {}) });
  const setRun = async (r: Run, resume: boolean, limit: number) => {
    try {
      const { flxChatBenchRunState: x } = await state.mutateAsync({ input: { id: r.databaseId, resume, limit } });
      const problem = payloadError(x, t);
      if (problem) throw new Error(problem);
      await refresh();
    } catch (e) {
      fail(e);
    }
  };
  const stalled = list?.runs.find((r) => r.stalled)?.databaseId ?? 0;
  const pushing = useRef(false);
  useEffect(() => {
    if (!stalled || pushing.current || !visible) return;
    pushing.current = true;
    void client
      .request(FlxChatBenchRunStep, { input: { id: stalled } })
      .catch(() => undefined)
      .finally(() => {
        pushing.current = false;
      });
    // Checked again with every answer of the server.
  }, [stalled, visible, client, runs.dataUpdatedAt]);

  const data = bench.data?.flxChatBench;
  const actions = useMemo((): BenchActions | null => {
    if (!data) return null;
    return {
      bench: data,
      setScenarios: (scenarios) => qc.setQueryData<FlxChatBenchQuery>(flxQueryKey(scope, FlxChatBench, {}), { flxChatBench: { ...data, scenarios } }),
      groupName: (id) => data.groups.find((g) => g.value === id)?.label || id || t('No group'),
      config,
      setConfig: (change) => setConfig((c) => ({ ...c, ...change })),
      start: async (scenarios) => {
        try {
          const { flxChatBenchRunStart: x } = await begin.mutateAsync({ input: startInput(config, scenarios) });
          const problem = payloadError(x, t);
          if (problem) throw new Error(problem);
          setView('runs');
          setOpened(0);
          await refresh();
        } catch (e) {
          fail(e);
        }
      },
      stop: (r) => setRun(r, false, r.limit),
      resume: setAsk,
      report: async (r, json = false) => {
        try {
          const { flxChatBenchReport: x } = await client.request(FlxChatBenchReport, { id: r.databaseId, json });
          const url = URL.createObjectURL(new Blob([x.content], { type: x.mime + ';charset=utf-8' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = x.filename;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 5000);
        } catch (e) {
          fail(e);
        }
      },
      open: setOpened,
      busy: begin.isPending || state.isPending,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, config, begin.isPending, state.isPending, t, scope]);

  if (!actions || !list) {
    const error = bench.error ?? runs.error;
    return error ? <Note kind="bad">{errorText(error, t)}</Note> : <Loading />;
  }
  const live = list.runs.find((r) => r.status === 'running');
  const views = [{ id: 'runs' as const, label: t('Runs') }, { id: 'scenarios' as const, label: t('Scenarios') + ' (' + actions.bench.scenarios.length + ')' }];
  const shown = list.runs.find((r) => r.databaseId === opened);
  return (
    <BenchContext.Provider value={actions}>
      <TotalsCard totals={list.totals} />
      <Tabs value={view} onValueChange={(v) => { setView(v === 'scenarios' ? v : 'runs'); setOpened(0); }}>
        <TabsList aria-label={t('Benchmark')}>
          {views.map((v) => <TabsTrigger key={v.id} value={v.id}>{v.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {view === 'scenarios' && <Scenarios running={!!live} />}
      {view === 'runs' && (
        <>
          {live && <LiveBox run={live} watching={opened === live.databaseId} />}
          {shown ? (
            <RunView key={shown.databaseId} run={shown} onBack={() => setOpened(0)} />
          ) : (
            <>
              <RunForm running={!!live} />
              <PastRuns runs={list.runs} onDeleted={() => void refresh()} />
            </>
          )}
        </>
      )}
      {ask && (
        <AskDialog
          title={t('Cost limit (USD)')}
          type="number"
          value={Math.max(ask.limit, ask.cost + 0.25).toFixed(2)}
          onClose={() => setAsk(null)}
          onSave={(v) => {
            setAsk(null);
            void setRun(ask, true, limitOf({ ...config, limit: v }));
          }}
        />
      )}
    </BenchContext.Provider>
  );
}

function TotalsCard({ totals: x }: { totals: RunsData['totals'] }) {
  const { t, num } = useTexts();
  const [detail, setDetail] = useState(false);
  const role = (r: string) => (r === 'bot' ? t('Assistant') : r === 'judge' ? t('Judge') : r === 'mixed' ? t('Assistant + judge') : r);
  return (
    <Section
      title={t('All benchmarks')}
      actions={
        <>
          {x.running > 0 && <Badge variant="info-light">{t('Live · {n} running', { n: x.running })}</Badge>}
          <Button type="button" variant="ghost" size="sm" aria-expanded={detail} onClick={() => setDetail(!detail)}>{detail ? t('Hide details') : t('Details')}</Button>
        </>
      }
    >
      <StatGroup>
        <Stat value={money(x.cost)} label={t('Total spend')} />
        <Stat value={num(x.tokensIn)} label={t('Input tokens')} />
        <Stat value={num(x.tokensOut)} label={t('Output tokens')} />
        <Stat value={num(x.runs)} label={t('Runs')} />
        <Stat value={percent(x.passed, x.scenarios)} label={t('{n} scenario results', { n: num(x.scenarios) })} />
        <Stat value={num(new Set(x.models.map((m) => m.model)).size)} label={t('Model')} />
      </StatGroup>
      {detail &&
        (!x.models.length ? (
          <Empty title={t('No runs yet.')} />
        ) : (
          <>
            <DataRows
              label={t('All benchmarks')}
              head={[t('Model'), t('Role'), t('Runs'), t('Success'), t('Requests'), t('Input tokens'), t('Output tokens'), t('Cost'), t('Per scenario')]}
              lines={x.models.map((m) => ({
                key: m.model + m.role,
                cells: [
                  <code key="m">{m.model || '–'}</code>,
                  role(m.role),
                  num(m.runs),
                  m.scenarios ? percent(m.passed, m.scenarios) + ' (' + m.passed + '/' + m.scenarios + ')' : '–',
                  m.calls ? num(m.calls) : '–',
                  num(m.tokensIn),
                  num(m.tokensOut),
                  <b key="c">{money(m.cost)}</b>,
                  m.scenarios ? money(m.cost / m.scenarios) : '–',
                ],
              }))}
            />
            <p className="flxpt-muted">{t('Success is attributed to the assistant model. Runs before 1.6.3 did not separate assistant and judge, so they show as "Assistant + judge".')}</p>
          </>
        ))}
    </Section>
  );
}

function LiveBox({ run: r, watching }: { run: Run; watching: boolean }) {
  const { t } = useTexts();
  const { stop, open, busy } = useBench();
  const done = r.passed + r.failed;
  return (
    <Section title={t('Running…')} actions={<Button type="button" variant="outline" disabled={busy} onClick={() => void stop(r)}>{t('Stop')}</Button>}>
      <Progress value={done} max={r.total || 1} aria-label={t('Running…')} />
      <p role="status">{r.model} · {done} / {r.total} · ✓{r.passed} ✕{r.failed} · {money(r.cost)} / {money(r.limit)}</p>
      <p className="flxpt-muted">{t('Running in the background on the server; it continues even if you close the page.')}</p>
      {!watching && <Button type="button" variant="link" size={null} onClick={() => open(r.databaseId)}>{t('Watch results live')}</Button>}
    </Section>
  );
}

function PastRuns({ runs, onDeleted }: { runs: Run[]; onDeleted: () => void }) {
  const { t, num } = useTexts();
  const { fail } = useStudio();
  const { bench, groupName, stop, resume, report, open, busy } = useBench();
  const del = useFlxMutation(FlxChatBenchRunDelete, {});
  const groups = [...new Set(bench.scenarios.map((s) => s.group))];
  const onDelete = async (r: Run) => {
    if (!(await confirmDialog(t('Delete this run and its results?'), true))) return;
    try {
      const { flxChatBenchRunDelete: x } = await del.mutateAsync({ input: { id: r.databaseId } });
      const problem = payloadError(x, t);
      if (problem) throw new Error(problem);
      onDeleted();
    } catch (e) {
      fail(e);
    }
  };
  return (
    <Section title={t('Past runs')}>
      {!runs.length ? (
        <Empty title={t('No runs yet.')} />
      ) : (
        <DataRows
          label={t('Past runs')}
          head={[t('Date'), t('Model'), t('Instructions'), t('Success'), ...groups.map(groupName), t('Cost'), t('Status'), '']}
          lines={runs.map((r) => {
            const [text, kind] = runStatus(r.status, t);
            const date = r.at?.label ?? '#' + r.databaseId;
            return {
              key: r.databaseId,
              cells: [
                <Button key="d" type="button" variant="link" size={null} onClick={() => open(r.databaseId)}>{date}</Button>,
                <code key="m">{r.model + (r.cacheMode && r.cacheMode !== 'off' ? ' ⚡' : '')}</code>,
                r.prompt,
                <span key="s"><b>{percent(r.passed, r.passed + r.failed)}</b> ✓{num(r.passed)} ✕{num(r.failed)} / {num(r.total)}</span>,
                ...groups.map((id) => {
                  const g = r.groups.find((x) => x.group === id);
                  return g ? <span key={id} className="flxca-pct" data-tone={tone(g.passed, g.total)}>{percent(g.passed, g.total)}</span> : '–';
                }),
                money(r.cost),
                <Badge key="b" variant={kind}>{text}</Badge>,
                <span key="a" className="flxpt-row">
                  {r.status === 'running' && <Button type="button" variant="link" size={null} disabled={busy} onClick={() => void stop(r)}>{t('Stop')}</Button>}
                  {r.status !== 'running' && r.status !== 'done' && <Button type="button" variant="link" size={null} disabled={busy} onClick={() => resume(r)}>{t('Resume')}</Button>}
                  <Button type="button" variant="link" size={null} aria-label={t('Report') + ': ' + date} title={t('All chats, tool calls and judge log')} onClick={() => void report(r)}>{t('Report')}</Button>
                  <Button type="button" variant="link" size={null} className="is-danger" aria-label={t('Delete') + ': ' + date} disabled={del.isPending} onClick={() => void onDelete(r)}>{t('Delete')}</Button>
                </span>,
              ],
            };
          })}
        />
      )}
    </Section>
  );
}
