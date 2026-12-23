// Performance › Server, Database, Autoload, Cron and System check.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxSpeedAutoload, FlxSpeedCleanup, FlxSpeedCron, FlxSpeedDatabase, FlxSpeedServer, FlxSpeedSystem } from '@fluxwp/graphql/operations';
import { Loading, SystemChecks } from '@fluxwp/ui';
import { Badge, Button, Stat, StatGroup } from '@fluxwp/ui/reui';
import { Ask, DataList, Facts, Failed, Section, errorText, fmtBytes, fmtMs, num, statTone, useSpeed, useT } from './ui';
import { LiveCards } from './tabs-monitor';

export function ServerTab() {
  const { t } = useT();
  const q = useFlxQuery(FlxSpeedServer, {});
  return (
    <>
      <LiveCards />
      {q.isLoading && <Loading />}
      {q.isError && <Failed error={q.error} />}
      {q.data && (
        <div className="flxpf-pair">
          {q.data.flxSpeedServer.map((s) => (
            <Facts key={s.key} title={s.title} rows={s.rows} />
          ))}
        </div>
      )}
    </>
  );
}

export function DatabaseTab() {
  const { t, lang } = useT();
  const { notify } = useSpeed();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxSpeedDatabase, {});
  const [ask, setAsk] = useState<{ key: string; label: string } | null>(null);
  const run = useFlxMutation(FlxSpeedCleanup, {
    onSuccess: (r) => {
      const p = r.flxSpeedCleanup;
      if (p?.errors.length) return notify('error', p.errors.map((e) => e.message).join(' '));
      notify('success', t('Cleanup done: %s items.', num(p?.done ?? 0, lang)));
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxSpeedDatabase) });
    },
    onError: (e) => notify('error', errorText(e, t('The action could not be completed.'))),
  });
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const d = q.data.flxSpeedDatabase;
  return (
    <>
      <StatGroup>
        {d.cards.map((c) => (
          <Stat key={c.label} label={c.label} value={c.value} tone={statTone(c.tone)} />
        ))}
      </StatGroup>
      <div className="flxpf-pair">
        {d.sections.map((s) => (
          <Facts key={s.key} title={s.title} rows={s.rows} />
        ))}
      </div>
      <Section title={t('Cleanup')}>
        <p className="flxpf-desc">{t('Safe jobs only: posts, pages and revisions are never deleted. Limit revisions with WP_POST_REVISIONS in wp-config.')}</p>
        <DataList
          label={t('Cleanup')}
          numeric={[1]}
          head={[t('Job'), t('Count'), '']}
          empty={t('No records.')}
          rows={[
            ...d.jobs.map((j) => [
              j.label,
              num(j.count, lang),
              j.runnable ? (
                <Button type="button" variant="outline" size="sm" disabled={run.isPending} onClick={() => setAsk({ key: j.key, label: j.label })}>
                  {t('Clean')}
                </Button>
              ) : (
                ''
              ),
            ]),
            ...d.info.map((i) => [i.label, num(i.count, lang), '']),
          ]}
        />
      </Section>
      <Section title={t('Tables')}>
        <DataList
          label={t('Tables')}
          numeric={[2, 3, 4, 5]}
          head={[t('Table'), t('Engine'), t('Rows'), t('Data'), t('Index'), t('Free space'), t('Collation')]}
          empty={t('No records.')}
          rows={d.tables.map((x) => [<code>{x.name}</code>, x.engine, num(x.rows, lang), fmtBytes(x.data, lang), fmtBytes(x.index, lang), x.free ? fmtBytes(x.free, lang) : '—', x.collate])}
        />
      </Section>
      {ask && <Ask title={ask.label} text={ask.label + ' — ' + t('continue?')} action={t('Clean')} onClose={() => setAsk(null)} onYes={() => run.mutate({ input: { job: ask.key } })} />}
    </>
  );
}

export function AutoloadTab() {
  const { t, lang } = useT();
  const q = useFlxQuery(FlxSpeedAutoload, {});
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const a = q.data.flxSpeedAutoload;
  return (
    <>
      <StatGroup>
        <Stat label={t('Autoloaded options')} value={num(a.count, lang)} />
        <Stat label={t('Total size')} value={num(a.totalKb, lang) + ' KB'} tone={statTone(a.tone)} />
      </StatGroup>
      <Section title={t('Autoloaded options')}>
        <p className="flxpf-desc">{t('These options are loaded from the database on every request. Over 800 KB in total slows pages down; shrink the setting or cache in the plugin that owns the large rows.')}</p>
        <DataList label={t('Autoloaded options')} numeric={[2]} head={[t('Option'), t('Owner'), t('Size')]} empty={t('No records.')} rows={a.largest.map((o) => [<code>{o.name}</code>, o.owner || '—', num(o.kb, lang, 1) + ' KB'])} />
      </Section>
    </>
  );
}

export function CronTab() {
  const { t, lang } = useT();
  const q = useFlxQuery(FlxSpeedCron, {});
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const c = q.data.flxSpeedCron;
  return (
    <>
      <StatGroup>
        <Stat label={t('Events')} value={num(c.events, lang)} />
        <Stat label={t('Overdue')} value={num(c.overdue, lang)} tone={c.overdue ? 'warning' : 'default'} />
        <Stat label={t('Last run')} value={c.lastSeen ? c.lastSeen.relative : t('Not seen')} tone={c.lastWarn ? 'warning' : 'default'} />
        <Stat label="DISABLE_WP_CRON" value={c.disabled ? t('On') : t('Off')} />
      </StatGroup>
      {c.disabled && <p className="flxpf-desc">{t('WordPress cron is disabled: events run only when a server cron job calls wp-cron.php. On Hostinger, add a cron job that calls it every 5 minutes.')}</p>}
      <Section title={t('Task durations')}>
        <p className="flxpf-desc">
          {t('Measured per task each time wp-cron.php runs; sorted by total time. A summary older than a day resets when the task runs again. "Cut off": the task hit the time limit and stopped halfway.')}
        </p>
        <DataList
          label={t('Task durations')}
          numeric={[2, 3, 4, 5]}
          head={[t('Hook'), t('Component'), t('Runs'), t('Average'), t('Longest'), t('Last'), t('Last run')]}
          empty={t('No records.')}
          rows={c.timings.map((x) => [
            <>
              <code>{x.hook}</code> {x.cut && <Badge variant="destructive-light">{t('Cut off')}</Badge>}
            </>,
            x.component,
            num(x.runs, lang),
            <span className={x.slow ? 'flxpf-bad' : undefined}>{fmtMs(x.avgMs, lang)}</span>,
            fmtMs(x.maxMs, lang),
            fmtMs(x.lastMs, lang),
            x.lastAt ? x.lastAt.relative : '—',
          ])}
        />
      </Section>
      <Section title={t('Scheduled events')}>
        <DataList
          label={t('Scheduled events')}
          head={[t('Hook'), t('Next'), t('Recurrence'), t('Args')]}
          empty={t('No records.')}
          rows={c.items.map((e) => {
            const when = e.next.short.replace(/(\d{2}:\d{2}):\d{2}/, '$1') + ' · ' + (e.overdue ? t('Overdue: due %s', e.next.relative) : e.next.relative);
            return [<code>{e.hook}</code>, <span className={e.overdue ? 'flxpf-bad' : undefined}>{when}</span>, e.schedule || t('once'), e.args];
          })}
        />
      </Section>
    </>
  );
}

export function SystemTab() {
  const { t, lang } = useT();
  const q = useFlxQuery(FlxSpeedSystem, {});
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const s = q.data.flxSpeedSystem;
  const at = new Date(q.dataUpdatedAt || Date.now());
  const hm = String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0');
  return (
    <>
      <SystemChecks checks={s.checks} lang={lang} busy={q.isFetching} checkedAt={hm} onRecheck={() => void q.refetch()} />
      {s.hasFixes && (
        <Section title={t('Recent fixes (AI / MCP)')}>
          <DataList
            label={t('Recent fixes (AI / MCP)')}
            head={[t('Time'), t('User'), t('Fix'), t('Before → After'), t('Result')]}
            empty={t('No records.')}
            rows={s.fixes.map((f) => [
              f.at.short,
              f.user,
              <>
                {f.label}
                {f.value && <code> {f.value}</code>}
              </>,
              f.before + ' → ' + f.after,
              <span className={f.ok ? undefined : 'flxpf-bad'}>{(f.ok ? '✓ ' : '✗ ') + f.message}</span>,
            ])}
          />
        </Section>
      )}
    </>
  );
}
