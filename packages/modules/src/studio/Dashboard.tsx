// Studio dashboard (managers): usage, generations, spend, models, providers, people, recent errors.
import { useState, type ReactNode } from 'react';
import { Image, Layers, LineChart, RefreshCw, Sparkles, TriangleAlert, Users, Video } from 'lucide-react';
import { Button, Card, CardAction, CardContent, CardHeader, CardTitle, Progress, Segmented, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxStudioStats } from '@fluxwp/graphql/operations';
import type { FlxStudioStatsQuery } from '@fluxwp/graphql/types';
import { Chart } from '../deferred';
import { Blank, IconBtn, Spinner, useT } from './ui';
import { ago, loadPref, money, savePref } from './lib';

type Stats = FlxStudioStatsQuery['flxStudioStats'];
type Daily = Stats['daily'][number];
interface Series {
  key: 'image' | 'video' | 'failed' | 'cost';
  label: string;
  color: string;
}

function Box({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <Card size="sm" className="flxst-box">
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        {extra && <CardAction>{extra}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

interface Row {
  id: string | number;
  name: ReactNode;
  /** What the bar under the name compares. */
  share: number;
  cells: string[];
}

/** Name with its share of the busiest row, then the numbers. */
function Ranking({ head, rows }: { head: string[]; rows: Row[] }) {
  const max = rows.reduce((m, r) => Math.max(m, r.share), 0);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {head.map((h, i) => (
            <TableHead key={h} className={i ? 'is-num' : undefined}>
              {h}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.id}>
            <TableCell>
              <span className="flxst-rank">{r.name}</span>
              <span className="flxst-share" style={{ width: (max ? (r.share / max) * 100 : 0) + '%' }} />
            </TableCell>
            {r.cells.map((c, i) => (
              <TableCell key={i} className="is-num">
                {c}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function Dashboard({ locale }: { locale: string }) {
  const t = useT();
  const [days, setDays] = useState<number>(loadPref<number>('dashDays') ?? 30);
  const q = useFlxQuery(FlxStudioStats, { days });
  const money2 = (v: number) => (v >= 10 ? '$' + v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : money(v, locale));
  const num = (n: number) => (n || 0).toLocaleString(locale);
  const bytes = (b: number) => (!b ? '0 MB' : b >= 1073741824 ? (b / 1073741824).toLocaleString(locale, { maximumFractionDigits: 1 }) + ' GB' : Math.max(1, Math.round(b / 1048576)).toLocaleString(locale) + ' MB');
  const dayLabel = (iso: string, long?: boolean) => new Date(iso + 'T12:00:00').toLocaleDateString(locale, long ? { day: 'numeric', month: 'long', weekday: 'short' } : { day: 'numeric', month: 'short' });

  if (q.isLoading)
    return (
      <div className="flxst-dash">
        <Spinner />
      </div>
    );
  if (q.isError || !q.data)
    return (
      <div className="flxst-dash">
        <Blank icon={TriangleAlert} text={q.error?.message ?? t('Something went wrong.')}>
          <Button type="button" variant="outline" onClick={() => void q.refetch()}>
            {t('Try again')}
          </Button>
        </Blank>
      </div>
    );
  const d = q.data.flxStudioStats;
  const out = d.image + d.video;
  const tried = out + d.failed;

  const bars = (series: Series[], fmt: (v: number, axis?: boolean) => string) => (
    <Chart
      kind="bar"
      stacked
      height={190}
      labels={d.daily.map((x) => x.date)}
      tickLabel={(iso) => dayLabel(iso)}
      formatLabel={(iso) => dayLabel(iso, true)}
      series={series.filter((s) => s.key !== 'failed' || d.failed > 0).map((s) => ({ label: s.label, data: d.daily.map((x) => x[s.key] || 0), color: s.color }))}
      format={(v) => fmt(v)}
      formatTick={(v) => fmt(v, true)}
    />
  );

  const empty = (msg: string) => <p className="flxst-none">{msg}</p>;
  const hasAny = d.daily.some((x) => x.image || x.video || x.failed);
  const budgets = d.budget.filter((b) => b.limit > 0);
  const failed = (n: number) => (n ? num(n) : '—');

  return (
    <div className="flxst-dash">
      <div className="flxst-dhead">
        <Segmented
          size="sm"
          aria-label={t('Dashboard')}
          value={String(days)}
          onValueChange={(v) => {
            setDays(Number(v));
            savePref('dashDays', Number(v));
          }}
          options={[
            { value: '7', label: t('7 days') },
            { value: '30', label: t('30 days') },
            { value: '90', label: t('90 days') },
          ]}
        />
        <span className="flxst-muted is-small">{d.spendFrom === 'flx-ai' ? t('Spend from Flux AI logs') : t('Flux AI logs unavailable; Studio amounts')}</span>
        <IconBtn icon={RefreshCw} title={t('Refresh')} onClick={() => void q.refetch()} />
      </div>
      <StatGroup>
        <Stat icon={<Sparkles size={15} />} label={t('Generations')} value={num(out)} note={t('{i} images · {v} videos', { i: num(d.image), v: num(d.video) })} />
        <Stat icon={<LineChart size={15} />} label={t('Spend')} value={money2(d.spendTotal)} note={t('Image/video {m} · text {x}', { m: money2(d.spendMedia), x: money2(d.spendText) }) + (d.spendEstimated ? ' ' + t('(estimated)') : '')} />
        <Stat icon={<Layers size={15} />} label={t('Average')} value={out ? money(d.spendMedia / out, locale) : '—'} note={t('per generation')} />
        <Stat icon={<TriangleAlert size={15} />} label={t('Failed')} value={num(d.failed)} note={tried ? t('{p}% error rate', { p: Math.round((d.failed / tried) * 100) }) : t('no attempts yet')} />
        <Stat icon={<Users size={15} />} label={t('People')} value={num(d.users)} note={t('Storage {b}', { b: bytes(d.bytes) })} />
      </StatGroup>
      <div className="flxst-dgrid">
        <Box title={t('Daily generations')}>
          {hasAny
            ? bars(
                [
                  { key: 'image', label: t('Images'), color: 'var(--flxst-c-image)' },
                  { key: 'video', label: t('Videos'), color: 'var(--flxst-c-video)' },
                  { key: 'failed', label: t('Failed'), color: 'var(--flux-danger)' },
                ],
                (v) => num(v),
              )
            : empty(t('No generations in this period.'))}
        </Box>
        <Box title={t('Daily spend')}>{d.spendTotal > 0 ? bars([{ key: 'cost', label: t('Spend'), color: 'var(--flxst-c-cost)' }], (v, axis) => (axis ? '$' + Math.round(v * 100) / 100 : money(v, locale))) : empty(t('No spend in this period.'))}</Box>
        {budgets.length > 0 && (
          <Box
            title={t('Flux AI spending limit')}
            extra={
              d.logUrl && (
                <Button asChild variant="link" size="sm">
                  <a href={d.logUrl}>{t('Flux AI logs')}</a>
                </Button>
              )
            }
          >
            {budgets.map((b) => (
              <div key={b.period} className={'flxst-budget' + (b.over ? ' is-over' : '')}>
                <div>
                  <span>{b.label}</span>
                  <span>
                    {money(b.spent, locale)} / {money(b.limit, locale)}
                  </span>
                </div>
                <Progress value={Math.min(100, b.pct)} tone={b.over ? 'danger' : 'default'} aria-label={b.label} />
              </div>
            ))}
          </Box>
        )}
      </div>
      <div className="flxst-dgrid">
        <Box title={t('Models')}>
          {d.models.length ? (
            <Ranking
              head={[t('Model'), t('Generations'), t('Errors'), t('Amount')]}
              rows={d.models.map((r) => ({
                id: r.id,
                share: r.done,
                name: (
                  <>
                    {r.kind === 'VIDEO' ? <Video size={13} aria-hidden="true" /> : <Image size={13} aria-hidden="true" />}
                    {r.label}
                  </>
                ),
                cells: [num(r.done), failed(r.failed), money2(r.cost)],
              }))}
            />
          ) : (
            empty(t('No records.'))
          )}
        </Box>
        <Box title={t('Providers')}>
          {d.providers.length ? <Ranking head={[t('Provider'), t('Generations'), t('Errors'), t('Amount')]} rows={d.providers.map((r) => ({ id: r.id, share: r.done, name: r.label, cells: [num(r.done), failed(r.failed), money2(r.cost)] }))} /> : empty(t('No records.'))}
        </Box>
        <Box title={t('People')}>
          {d.people.length ? (
            <Ranking
              head={[t('Person'), t('Images'), t('Videos'), t('Amount')]}
              rows={d.people.map((r) => ({
                id: r.userId,
                share: r.image + r.video,
                name: (
                  <>
                    {r.avatar && <img src={r.avatar} alt="" />}
                    {r.name}
                  </>
                ),
                cells: [num(r.image), num(r.video), money2(r.cost)],
              }))}
            />
          ) : (
            empty(t('No records.'))
          )}
        </Box>
      </div>
      {d.errors.length > 0 && (
        <Box title={t('Recent errors')}>
          <ul className="flxst-derr">
            {d.errors.map((e) => (
              <li key={e.itemId}>
                <div>
                  <strong>{e.model}</strong>
                  {e.provider && <span className="flxst-muted">· {e.provider}</span>}
                  <small className="flxst-muted">{ago(t, e.createdAt?.timestamp ?? 0, locale)}</small>
                </div>
                <p>{e.error}</p>
              </li>
            ))}
          </ul>
        </Box>
      )}
    </div>
  );
}
