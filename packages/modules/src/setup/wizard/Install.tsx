// The installation, one small request after another, and the last page of the wizard.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, AlertDescription, AlertTitle, Button, Progress } from '@fluxwp/ui/reui';
import { ArrowUpRight, CircleCheck, CircleX, RotateCcw, TriangleAlert } from 'lucide-react';
import { guardNavigation } from '../../leaveGuard';
import { errorText, useSetup } from '../shared';
import { packageRows, packagesToInstall, siteRows, styleOf, type Choices, type RowStatus, type WizardData, type WorkRow } from './model';
import { Spinner } from './parts';
import { useWork } from './run';
import { Head, Icon } from './Steps';

export interface Outcome {
  rows: WorkRow[];
  errors: string[];
  /** The package list could not be planned: a retry starts from the beginning. */
  unplanned: boolean;
  /** Published pages; null when no step counted them. */
  pages: number | null;
}
interface LogLine {
  kind: 'ok' | 'error' | 'info';
  text: string;
}

export function Install({ d, c, before, onDone }: { d: WizardData; c: Choices; before: Outcome | null; onDone: (o: Outcome) => void }) {
  const { t, refresh } = useSetup();
  const work = useWork();
  const [rows, setRows] = useState<WorkRow[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [log, setLog] = useState<LogLine[]>([]);
  const [seconds, setSeconds] = useState(0);
  const started = useRef(false);
  const list = useRef<HTMLUListElement>(null);

  const install = async () => {
    const release = guardNavigation();
    const errors: string[] = [];
    let pages = before?.pages ?? null;
    let unplanned = false;
    const say = (kind: LogLine['kind'], text: string) => setLog((old) => [...old.slice(-60), { kind, text }]);
    // Again after errors: only what failed. Before that, everything that was chosen.
    const again = before && !before.unplanned ? before.rows : null;
    let all: WorkRow[];
    if (again) {
      all = again.map((r) => (r.status === 'failed' ? { ...r, status: 'waiting' } : r));
    } else {
      let packages: WorkRow[] = [];
      const slugs = packagesToInstall(d, c);
      say('info', t('%s packages queued', slugs.length));
      try {
        packages = packageRows(d, await work.plan(slugs, true), t);
      } catch (e) {
        unplanned = true;
        errors.push(errorText(e, t('Could not reach the server. Check your connection and try again.')));
        say('error', errors[0] ?? '');
      }
      all = [...packages, ...siteRows(d, c, t)];
    }
    const todo = all.filter((r) => r.status === 'waiting');
    const total = todo.reduce((n, r) => n + r.jobs.length, 0);
    let done = 0;
    setRows(all);
    setProgress({ done, total });
    const mark = (key: string, status: RowStatus) => {
      all = all.map((r) => (r.key === key ? { ...r, status } : r));
      setRows(all);
    };
    for (const row of todo) {
      mark(row.key, 'working');
      let ok = true;
      for (const job of row.jobs) {
        // A package that was not installed is not activated either; one error line is enough.
        if (!ok && job.type === 'package') {
          setProgress({ done: ++done, total });
          continue;
        }
        say('info', row.name + ' · ' + (job.type === 'wizard' ? t('applying') : job.kind === 'ACTIVATE' ? t('activating') : t('installing')) + '…');
        try {
          const r = await work.run(job, () => say('info', row.name + ' · ' + t('The server asked us to slow down, trying again shortly…')));
          for (const l of r.lines) {
            say(l.ok ? 'ok' : 'error', l.text);
            if (!l.ok) errors.push(l.text);
          }
          if (!r.ok) ok = false;
          if (r.pages) pages = r.pages;
        } catch (e) {
          ok = false;
          const text = row.name + ': ' + errorText(e, t('Could not reach the server. Check your connection and try again.'));
          errors.push(text);
          say('error', text);
        }
        setProgress({ done: ++done, total });
      }
      mark(row.key, ok ? 'done' : 'failed');
    }
    await work.step('DONE').catch(() => undefined);
    release();
    void refresh();
    onDone({ rows: all, errors, unplanned, pages });
  };
  const start = useRef(install);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start.current();
  }, []);
  useEffect(() => {
    const clock = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(clock);
  }, []);
  const working = rows.findIndex((r) => r.status === 'working');
  useEffect(() => {
    list.current?.children[working]?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [working]);

  const part = progress.total ? progress.done / progress.total : 0;
  const messages = [t('Downloading packages'), t('Installing plugins'), t('Getting your site ready'), t('Creating pages and menus'), t('Almost there, final touches')];
  const label = (r: WorkRow): string => {
    const site = r.jobs[0]?.type === 'wizard';
    if (r.status === 'waiting') return t('queued');
    if (r.status === 'failed') return t('error');
    if (r.status === 'done') return site ? t('applied') : t('installed');
    return site ? t('applying') : t('installing');
  };
  return (
    <div className="flxkw-install">
      <div>
        <Head title={messages[Math.min(4, Math.floor(part * 5))] ?? ''} lead={t('Keep this tab open.')} />
        <div className="flxkw-meter" role="status">
          <span>{working < 0 ? t('Preparing…') : t('%1$d of %2$d: %3$s', working + 1, rows.length, rows[working]?.name ?? '')}</span>
          <strong>{Math.round(part * 100)}%</strong>
        </div>
        <Progress value={progress.total ? progress.done : null} max={progress.total || 1} aria-label={t('Setup progress')} />
        <ul className="flxkw-queue" ref={list}>
          {rows.map((r) => (
            <li key={r.key} data-status={r.status} title={r.detail || undefined}>
              <Icon src={r.icon} fallback={d.setupIcon} />
              <strong>{r.name}</strong>
              <em>
                {r.status === 'working' && <Spinner />}
                {label(r)}
              </em>
            </li>
          ))}
        </ul>
      </div>
      <section className="flxkw-log" aria-label={t('What is happening')}>
        <header>
          <span>{t('What is happening')}</span>
          <span>{String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')}</span>
        </header>
        <ol>
          {log
            .slice(-12)
            .reverse()
            .map((l, i) => (
              <li key={log.length - i} data-kind={l.kind}>
                {l.text}
              </li>
            ))}
        </ol>
      </section>
    </div>
  );
}

function Sum({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div>
      <dd>{value}</dd>
      <dt>{label}</dt>
    </div>
  );
}

export function Done({ d, c, outcome, onRetry }: { d: WizardData; c: Choices; outcome: Outcome; onRetry: () => void }) {
  const { t } = useSetup();
  const warn = outcome.errors.length > 0;
  const next = d.nextSteps.filter((n) => c.picked.has(n.slug));
  const style = d.hasTheme ? styleOf(d, c.style)?.name : '';
  return (
    <div className="flxkw-done">
      <span className="flxkw-mark" data-warn={warn ? '' : undefined}>
        {warn ? <TriangleAlert aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
      </span>
      <Head
        title={warn ? t('Setup finished, some steps did not complete') : t('Your site is ready')}
        lead={warn ? t('The failed steps are below. You can try again from FluxWP Panel › Packages.') : t('Plugins installed, preset and colour applied.')}
      />
      {warn && (
        <Alert variant="destructive">
          <CircleX />
          <AlertTitle>{t('Not completed')}</AlertTitle>
          <AlertDescription>
            <ul>
              {outcome.errors.slice(0, 8).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      <dl className="flxkw-sum">
        <Sum value={outcome.rows.filter((r) => r.plugin && r.status === 'done').length} label={t('plugins')} />
        <Sum value={outcome.pages ?? '-'} label={t('pages')} />
        <Sum value={style || '-'} label={t('colour')} />
      </dl>
      {/* target: new plugins changed the menu, so these open as a full page load. */}
      <div className="flxkw-acts">
        {warn && (
          <Button type="button" size="lg" onClick={onRetry}>
            <RotateCcw />
            {t('Try again')}
          </Button>
        )}
        <Button asChild size="lg" variant={warn ? 'outline' : 'default'}>
          <a href={d.homeUrl} target="_top">
            {t('Open site')}
            <ArrowUpRight />
          </a>
        </Button>
        <Button asChild size="lg" variant="outline">
          <a href={warn ? d.packagesUrl : d.dashboardUrl} target="_top">
            {warn ? t('Go to Packages') : t('Go to dashboard')}
          </a>
        </Button>
      </div>
      {next.length > 0 && (
        <ul className="flxkw-next">
          {next.map((n) => (
            <li key={n.slug}>
              <a href={n.url} target="_top">
                <Icon src={n.icon} fallback={d.setupIcon} />
                <span>
                  <strong>{n.title}</strong>
                  <small>{n.text}</small>
                </span>
                <em>{n.where}</em>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
