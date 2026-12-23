// Backups › Dashboard: storage, counts, last/next backup, history chart, split by type, recent backups, events.
import { useMemo, useState } from 'react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxBackupDashboard } from '@fluxwp/graphql/operations';
import type { FlxBackupDashboardQuery } from '@fluxwp/graphql/types';
import { Empty, Loading } from '@fluxwp/ui';
import { Button, Segmented, Stat, StatGroup, Table, TableBody, TableCell, TableRow } from '@fluxwp/ui/reui';
import { Chart } from '../deferred';
import { bytes, Dot, Note, Section, TypeBadge, useBackup } from './shared';

type History = FlxBackupDashboardQuery['flxBackupHistory'];

export function Dashboard() {
  const { t, tn, lang, go } = useBackup();
  const q = useFlxQuery(FlxBackupDashboard, {});
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Note tone="destructive">{q.error?.message || t('An error occurred.')}</Note>;
  const { flxBackupOverview: o, flxBackupHistory: h } = q.data;
  const pre = o.preScope === 'OFF' ? t('Pre-update backup: off') : o.preScope === 'FLX' ? t('Pre-update backup: FluxWP packages') : t('Pre-update backup: on');
  const nf = new Intl.NumberFormat(lang);
  return (
    <>
      <StatGroup className="flxy-stats">
        <Stat
          label={t('Storage')}
          tone={o.level === 'error' ? 'danger' : o.level === 'warning' ? 'warning' : 'default'}
          value={
            <>
              {o.usedLabel} <small>/ {o.quotaLabel}</small>
            </>
          }
          note={
            <>
              <span className="flxy-bar" role="img" aria-label={t('%s%% of the quota is used', nf.format(Math.round(o.percent)))}>
                {o.byType
                  .filter((x) => x.bytes > 0)
                  .map((x) => (
                    <span key={x.type} style={{ width: (100 * x.bytes) / Math.max(1, o.quotaBytes) + '%', background: x.color }} title={x.label + ': ' + x.bytesLabel} />
                  ))}
              </span>
              {t('%1$s%% used · %2$s free', nf.format(Math.round(o.percent)), o.freeLabel)}
            </>
          }
        />
        <Stat label={t('Backups')} value={nf.format(o.backupCount)} note={tn('%s locked', '%s locked', o.lockedCount, nf.format(o.lockedCount))} />
        <Stat label={t('Last successful backup')} value={o.last?.created?.relative ?? '—'} note={o.last ? o.last.title + ' · ' + (o.last.created?.label ?? '') : t('No backups yet.')} />
        <Stat
          label={t('Next scheduled')}
          value={o.nextRun ? o.nextRun.label : t('Off')}
          note={
            <>
              {o.nextRun ? (
                o.scheduleKind === 'WEEKLY' ? (
                  t('Weekly full backup')
                ) : (
                  t('Daily full backup')
                )
              ) : (
                <Button type="button" variant="link" size={null} onClick={() => go('settings')}>
                  {t('Turn on schedule')}
                </Button>
              )}
              <span className="flxy-pre" data-off={o.preScope === 'OFF' || undefined}>
                {pre}
              </span>
            </>
          }
        />
      </StatGroup>

      <div className="flxy-grid">
        <HistoryChart h={h} />
        <Section title={t('By type')}>
          <Donut by={o.byType} total={o.usedBytes} />
        </Section>
      </div>

      <div className="flxy-grid">
        <Section
          title={t('Recent backups')}
          actions={
            <Button type="button" variant="link" size={null} onClick={() => go('list')}>
              {t('View all')}
            </Button>
          }
        >
          {o.recent.length === 0 ? (
            <Empty title={t('No backups yet. Take the first one with "Back up now"; a backup is taken automatically before plugin and theme updates.')} />
          ) : (
            <ul className="flxy-recent">
              {o.recent.map((r) => (
                <li key={r.id}>
                  <TypeBadge label={r.typeLabel} color={r.typeColor} />
                  <span className="flxy-recent-title">
                    <Button type="button" variant="link" size={null} className="flxy-title" onClick={() => go(`detail:${r.id}`)}>
                      {r.title}
                    </Button>
                    <small>{r.created?.label}</small>
                  </span>
                  <span className="flxy-recent-size">
                    {r.status === 'OK' ? r.sizeLabel : r.status === 'RUNNING' ? t('Running') : <span className="flxy-failed" title={r.error}>{t('Failed')}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title={t('Recent events')}>
          {o.events.length === 0 ? (
            <Empty title={t('No events yet.')} />
          ) : (
            <ul className="flxy-events">
              {o.events.map((e, i) => (
                <li key={i} data-level={e.level}>
                  <time>{e.at?.label}</time>
                  <span>{e.message}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}

function HistoryChart({ h }: { h: History }) {
  const { t, lang } = useBackup();
  const [range, setRange] = useState(30);
  const r = h.ranges.find((x) => x.days === range) ?? h.ranges[0];
  const days = useMemo(() => h.days.slice(-(r?.days ?? 30)), [h.days, r?.days]);
  if (!r) return null;
  const nf = new Intl.NumberFormat(lang);
  const quota = r.showQuota && h.quota <= r.max;
  const empty = days.every((d) => d.values.every((v) => !v));
  return (
    <Section
      title={t('Storage history')}
      actions={<Segmented size="sm" aria-label={t('Time range')} value={String(r.days)} onValueChange={(v) => setRange(Number(v))} options={h.ranges.map((x) => ({ value: String(x.days), label: t('%s days', nf.format(x.days)) }))} />}
    >
      <Chart
        kind="area"
        stacked
        height={260}
        labels={days.map((d) => d.fullLabel)}
        tickLabel={(_, i) => days[i]?.label ?? ''}
        series={[
          ...h.series.map((s, i) => ({ label: s.name, color: s.color, data: days.map((d) => d.values[i] ?? 0) })),
          ...(quota ? [{ label: t('Quota') + ': ' + h.quotaLabel, color: 'var(--flux-danger)', dashed: true, data: days.map(() => h.quota) }] : []),
        ]}
        legend
        points={empty ? false : undefined}
        max={empty ? 1.5 * 1024 * 1024 : undefined}
        format={(v) => bytes(v, lang)}
        label={t('Storage history')}
      />
    </Section>
  );
}

function Donut({ by, total }: { by: FlxBackupDashboardQuery['flxBackupOverview']['byType']; total: number }) {
  const { t, lang } = useBackup();
  const pct = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 });
  const parts = by.filter((x) => x.bytes > 0);
  if (total <= 0 || parts.length === 0) return <Empty title={t('No backups yet.')} />;
  return (
    <div className="flxy-donut">
      <div className="flxy-donut-chart">
        <Chart kind="doughnut" height={170} legend={false} labels={parts.map((x) => x.label)} colors={parts.map((x) => x.color)} series={[{ label: t('By type'), data: parts.map((x) => x.bytes) }]} format={(v) => bytes(v, lang)} label={t('By type')} />
      </div>
      <Table className="flxy-donut-table">
        <TableBody>
          {by.map((x) => (
            <TableRow key={x.type}>
              <TableCell>
                <Dot color={x.color} /> {x.label}
              </TableCell>
              <TableCell className="flxy-num">{x.bytesLabel}</TableCell>
              <TableCell className="flxy-num">{pct.format(x.share / 100)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
