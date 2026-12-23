// Results of one run. While it goes on, only new results are asked for.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatBenchRun } from '@fluxwp/graphql/operations';
import type { FlxChatBenchRunQuery } from '@fluxwp/graphql/types';
import { Check, Empty, Loading } from '@fluxwp/ui';
import { Badge, Button, Progress, Stat, StatGroup } from '@fluxwp/ui/reui';
import { ArrowLeft, Download } from 'lucide-react';
import { Note, Section } from '../../../parts';
import { errorText, useTexts } from '../../common';
import { BackgroundBox, cacheLabel, money, seconds, StateText, TextDialog, UsageLine } from '../parts';
import { usePolling, useStudio } from '../studio';
import { byGroup, checkName, percent, runStatus, tone, useBench, type Run } from './shared';

type Loaded = FlxChatBenchRunQuery['flxChatBenchRun'];
type Result = Loaded['results'][number];
const failed = (r: Result) => r.status === 'fail' || r.status === 'error';

export function RunView({ run: listed, onBack }: { run: Run; onBack: () => void }) {
  const { t, num } = useTexts();
  const { tab, fail } = useStudio();
  const { client } = useGraphQL();
  const { groupName, resume, report, busy } = useBench();
  const [data, setData] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<unknown>(null);
  const [picked, setPicked] = useState(0);
  const [onlyFailed, setOnlyFailed] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  const loading = useRef(false);
  const id = listed.databaseId;

  const load = useCallback(
    async (since: number) => {
      if (loading.current) return;
      loading.current = true;
      try {
        const { flxChatBenchRun: r } = await client.request(FlxChatBenchRun, { id, since });
        setData((now) => {
          if (!now) return r;
          const fresh = new Map(r.results.map((x) => [x.databaseId, x]));
          const kept = now.results.map((x) => fresh.get(x.databaseId) ?? x);
          const known = new Set(now.results.map((x) => x.databaseId));
          return { ...r, results: [...kept, ...r.results.filter((x) => !known.has(x.databaseId))] };
        });
        setProblem(null);
      } catch (e) {
        setProblem(e);
      } finally {
        loading.current = false;
      }
    },
    [client, id],
  );
  useEffect(() => void load(0), [load]);
  // The list's copy may be newer right after stop or resume.
  const status = data && data.run.status !== 'running' ? listed.status : (data?.run.status ?? listed.status);
  usePolling(tab === 'bench' && status === 'running', 10, () => void load(Math.max(0, ...(data?.results ?? []).filter((x) => x.status !== 'running').map((x) => x.databaseId))));

  if (!data) return problem ? <Note kind="bad">{errorText(problem, t)}</Note> : <Loading />;
  const r = data.run.status === 'running' ? data.run : { ...data.run, status: listed.status };
  const results = data.results;
  const following = r.status === 'running' && !picked;
  const current = results.find((x) => x.databaseId === picked) ?? (following ? results.at(-1) : (results.find(failed) ?? results[0]));
  const handoff = (k: string) => results.filter((x) => x.handoff === k).length;
  const matrix = [
    { key: 'tp', good: true, text: t('Correct handoff'), hint: t('Handed off when it should') },
    { key: 'tn', good: true, text: t('Correct no-handoff'), hint: t('Did not hand off when it should not') },
    { key: 'fp', good: false, text: t('Needless handoff'), hint: t('Handed off when it should not') },
    { key: 'fn', good: false, text: t('Missed handoff'), hint: t('Did not hand off when it should') },
  ].map((x) => ({ ...x, n: handoff(x.key) }));
  const pick = (x: Result) => {
    setPicked(x.databaseId);
    window.requestAnimationFrame(() => {
      const top = preview.current?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > window.innerHeight * 0.35) preview.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  };
  return (
    <>
      <Section
        title={<Button type="button" variant="ghost" size="sm" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />{t('Runs')}</Button>}
        actions={
          <div className="flxpt-row">
            <span className="flxpt-muted">{r.at?.label} · {runStatus(r.status, t)[0]}</span>
            <Button type="button" variant="outline" size="sm" title={t('All chats, tool calls and judge log')} onClick={() => void report(r)}><Download size={14} aria-hidden="true" />{t('Download report (.md)')}</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => void report(r, true)}>JSON</Button>
          </div>
        }
      >
        {problem !== null && <Note kind="bad">{errorText(problem, t)} <Button type="button" variant="link" size={null} onClick={() => void load(0).catch(fail)}>{t('Reload')}</Button></Note>}
        <StatGroup>
          <Stat value={percent(r.passed, r.passed + r.failed)} label={t('Success')} />
          <Stat value={'✓ ' + r.passed + '  ✕ ' + r.failed} label={t('of {n} scenarios', { n: r.total })} />
          <Stat value={money(r.cost)} label={t('Cost')} />
          <Stat value={num(r.tokensIn) + ' / ' + num(r.tokensOut)} label={t('Input / output tokens')} />
          {(r.cacheRead > 0 || r.cacheWrite > 0) && <Stat value={money(r.cacheSaved)} label={t('Cache savings')} />}
        </StatGroup>
        <p className="flxpt-muted">
          {t('Assistant')}: {r.model} · {t('Judge')}: {r.judge} ·{' '}
          {r.cacheMode && t('Claude cache') + ': ' + cacheLabel(r.cacheMode, t) + (r.cacheRead || r.cacheWrite ? ' (' + t('{r} read, {w} written', { r: num(r.cacheRead), w: num(r.cacheWrite) }) + ')' : '') + ' · '}
          {t('Instructions')}: <Button type="button" variant="link" size={null} onClick={() => setPrompt(true)}>{r.prompt}</Button>
        </p>
        {r.status === 'paused' && (
          <Note kind="warn">
            <strong>{t('The AI service rejected requests; the benchmark stopped.')}</strong> {t('The remaining scenarios were not counted as failed. Check the provider budget, credit or key, then use Continue to resume where it stopped.')}
            {r.reason && <small className="is-lines">{r.reason}</small>}
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => resume(r)}>{t('Resume')}</Button>
          </Note>
        )}
        <ul className="flxca-groupbars">
          {byGroup(results).map(([g, list]) => {
            const passed = list.filter((x) => x.status === 'pass').length;
            const done = list.filter((x) => x.status !== 'running').length;
            return <li key={g}><span>{groupName(g)}</span><Progress value={passed} max={done || 1} tone={tone(passed, done)} aria-label={groupName(g)} /><b>{passed}/{done}</b></li>;
          })}
        </ul>
        {matrix.some((x) => x.n > 0) && (
          <p className="flxpt-row">
            <strong>{t('Handoff accuracy')}</strong>
            {matrix.map((x) => <Badge key={x.key} variant={x.good ? 'success-light' : x.n ? 'destructive-light' : 'secondary'} title={x.hint}>{x.text}: {x.n}</Badge>)}
          </p>
        )}
      </Section>
      <div className="flxca-results">
        <Section>
          <Check checked={onlyFailed} onChange={setOnlyFailed}>{t('Failed only')}</Check>
          {byGroup(onlyFailed ? results.filter(failed) : results).map(([g, list]) => (
            <div key={g}>
              <h3>{groupName(g)}</h3>
              <ul>
                {list.map((x) => (
                  <li key={x.databaseId}>
                    <Button type="button" variant="ghost" size={null} className="flxca-item" data-status={x.status} aria-current={x.databaseId === current?.databaseId || undefined} onClick={() => pick(x)}>
                      <b aria-hidden="true">{x.status === 'pass' ? '✓' : x.status === 'running' ? '…' : '✕'}</b>
                      <span>{x.title}</span>
                      <small>{money(x.cost)}</small>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
        <div ref={preview} className="flxca-results__view">
          {current ? <ResultView result={current} /> : <Section><Empty title={t('Pick a scenario on the left.')} /></Section>}
        </div>
      </div>
      {prompt && <TextDialog title={r.prompt} text={data.promptText} onClose={() => setPrompt(false)} />}
    </>
  );
}

function ResultView({ result: x }: { result: Result }) {
  const { t } = useTexts();
  const text = x.status === 'pass' ? t('Passed') : x.status === 'running' ? t('Running') : x.status === 'error' ? t('Error') : t('Failed');
  return (
    <Section title={x.title} actions={<span className="flxpt-row"><Badge variant={x.status === 'pass' ? 'success-light' : x.status === 'running' ? 'info-light' : 'destructive-light'}>{text}</Badge><small>{money(x.cost)} · {seconds(x.ms, t)}</small></span>}>
      {x.checks.length > 0 && (
        <ul className="flxca-checks">
          {x.checks.map((c, i) => (
            <li key={i} data-pass={c.pass}><b>{(c.pass ? '✓ ' : '✕ ') + checkName(c.key, t)}</b>{c.detail && ' · ' + c.detail}{c.score > 0 && ' (' + c.score + '/5)'}</li>
          ))}
        </ul>
      )}
      {x.criteria && <p className="flxpt-muted">{t('Criterion')}: {x.criteria}</p>}
      <div className="flxca-preview">
        <div className="flxca-log is-tall" role="log" aria-label={x.title} tabIndex={0}>
          {x.transcript.map((m, i) => {
            if (m.role === 'note' || m.role === 'error') return <p key={i} className={'flxca-event is-' + m.role}>{m.text}</p>;
            const notes = [
              m.role === 'outbox' ? t('→ {p} (outgoing message)', { p: m.who }) : m.who && (m.role === 'user' ? m.who : t('Assistant → {p}', { p: m.who })),
              m.scripted && t('Scripted history'),
              m.auto && t('System message'),
            ].filter(Boolean);
            return (
              <div key={i} className={'flxca-msg ' + (m.role === 'user' ? 'is-in' : 'is-out') + (m.scripted ? ' is-scripted' : '')} title={m.scripted ? t('Scripted history in the scenario') : undefined}>
                {notes.length > 0 && <small>{notes.join(' · ')}</small>}
                {m.text && <div><p>{m.text}</p></div>}
                {m.tools && <small>⚙ {m.tools}</small>}
                {m.usage && <UsageLine usage={m.usage} />}
              </div>
            );
          })}
        </div>
        <aside>
          <h3>{t('What the assistant knows')}</h3>
          <StateText state={x.state} />
          <BackgroundBox value={x.background} />
        </aside>
      </div>
    </Section>
  );
}
