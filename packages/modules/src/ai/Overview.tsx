// Flux AI › Overview: spending against the limits, usage report, charts and breakdowns.
import { useState } from 'react';
import { FlxAiOverview } from '@fluxwp/graphql/operations';
import type { FlxAiReportFieldsFragment } from '@fluxwp/graphql/types';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { Loading } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Segmented, SelectField, SelectOption, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { Chart } from '../deferred';
import { useHost } from '../host';
import { Failed, Section, dayLabel, useAi, type AiT } from './common';
import { Meters } from './Meters';

const DAYS = [1, 7, 30, 90];

type Breakdown = FlxAiReportFieldsFragment['bySource'];

export function Overview() {
  const ai = useAi();
  const { t, num, usd, ms } = ai;
  const host = useHost();
  const [days, setDays] = useState(30);
  const [source, setSource] = useState('');
  const q = useFlxQuery(FlxAiOverview, { days, source: source || null }, { placeholderData: (p) => p });
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const d = q.data;
  const rep = d.flxAiReport;
  const tt = rep.totals;
  const totMs = Math.max(1, tt.modelMs + tt.toolMs);
  const days1 = rep.daily;
  const noKey = !d.flxAiSettingsOptions.providersReady && !d.flxAiSecrets.some((s) => s.configured);
  const settingsUrl = (host.adminUrl ?? '') + 'admin.php?page=flx-ai-settings';
  return (
    <>
      {noKey && (
        <Alert variant="warning" role="status" className="flxai-notice">
          <AlertDescription>
            <span>
              {t('No API key entered yet.')} <a href={settingsUrl}>{t('Settings')}</a>
            </span>
          </AlertDescription>
        </Alert>
      )}
      <Meters budget={d.flxAiBudget} ai={ai} />

      <div className="flxai-row flxai-gap">
        <Segmented value={String(days)} onValueChange={(v) => setDays(Number(v))} options={DAYS.map((x) => ({ value: String(x), label: x === 1 ? t('24 hours') : t('%d days', x) }))} aria-label={t('Period')} />
        <SelectField value={source} onValueChange={setSource} aria-label={t('Source')}>
          <SelectOption value="">{t('All plugins')}</SelectOption>
          {d.flxAiLogSources.map((s) => (
            <SelectOption key={s.id} value={s.id}>
              {s.label}
            </SelectOption>
          ))}
        </SelectField>
      </div>

      <StatGroup className="flxai-stats">
        <Stat label={t('Cost')} value={usd(tt.cost)} note={t('Cache savings %s', usd(tt.saved))} />
        <Stat label={t('Model requests')} value={num(tt.calls)} note={t('%s tool calls', num(tt.tools))} />
        <Stat label={t('Tokens')} value={num(tt.inTokens + tt.outTokens)} note={t('Input %1$s · output %2$s · from cache %3$s', num(tt.inTokens), num(tt.outTokens), num(tt.cacheRead))} />
        <Stat label={t('Total time')} value={ms(tt.modelMs + tt.toolMs)} note={t('Model/thinking %1$s%% · tools %2$s%%', num((tt.modelMs / totMs) * 100), num((tt.toolMs / totMs) * 100))} />
        <Stat label={t('Errors')} value={num(tt.errors)} note={tt.calls ? t('%s%% of requests', num((tt.errors / Math.max(1, tt.calls + tt.tools)) * 100, 1)) : ''} />
      </StatGroup>

      <div className="flxai-grid">
        <Section title={t('Daily cost (USD)')} wide>
          {!days1.some((r) => r.cost > 0) ? (
            <p className="flxai-empty is-chart">{t('No data in this range.')}</p>
          ) : (
            <Chart
              kind="bar"
              labels={days1.map((r) => r.date)}
              formatLabel={dayLabel}
              series={[
                { label: t('Cost'), data: days1.map((r) => r.cost), color: 'var(--flux-primary)' },
                { label: t('Model requests'), data: days1.map((r) => r.calls), kind: 'line', axis: 'y2', color: 'var(--flux-warning)' },
              ]}
              format={(v) => usd(v)}
              format2={(v) => num(v)}
              label={t('Daily cost (USD)')}
            />
          )}
        </Section>
        <Section title={t('Where time goes: model/thinking vs tools')} wide>
          {!days1.some((r) => r.modelMs > 0 || r.toolMs > 0) ? (
            <p className="flxai-empty is-chart">{t('No data in this range.')}</p>
          ) : (
            <Chart
              kind="bar"
              stacked
              labels={days1.map((r) => r.date)}
              formatLabel={dayLabel}
              series={[
                { label: t('Model/thinking'), data: days1.map((r) => r.modelMs), color: 'var(--flux-primary)' },
                { label: t('Tools'), data: days1.map((r) => r.toolMs), color: 'var(--flux-warning)' },
              ]}
              format={(v) => ms(v)}
            />
          )}
        </Section>
        <Section title={t('Daily tokens')}>
          {!days1.some((r) => r.inTokens > 0 || r.outTokens > 0) ? (
            <p className="flxai-empty is-chart">{t('No data in this range.')}</p>
          ) : (
            <Chart
              kind="bar"
              stacked
              labels={days1.map((r) => r.date)}
              formatLabel={dayLabel}
              series={[
                { label: t('Input'), data: days1.map((r) => r.inTokens), color: 'var(--flux-primary)' },
                { label: t('Output'), data: days1.map((r) => r.outTokens), color: 'var(--flux-info, #1D5FA8)' },
                { label: t('From cache'), data: days1.map((r) => r.cacheRead), color: 'var(--flux-success)', hidden: true },
              ]}
              format={(v) => num(v)}
            />
          )}
        </Section>
        <Section title={t('Average time per tool')}>
          {rep.byTool.length === 0 ? (
            <p className="flxai-empty">{t('No records in this range.')}</p>
          ) : (
            <Chart
              kind="bar"
              horizontal
              height={Math.max(160, Math.min(10, rep.byTool.length) * 28 + 30)}
              labels={rep.byTool.slice(0, 10).map((r) => r.label || r.key)}
              series={[{ label: t('Average'), data: rep.byTool.slice(0, 10).map((r) => r.avgMs), color: 'var(--flux-warning)' }]}
              format={(v) => ms(v)}
            />
          )}
        </Section>
        <Section title={t('Cost by plugin')}>
          <Share rows={rep.bySource} ai={ai} />
        </Section>
        <Section title={t('Cost by model')}>
          <Share rows={rep.byModel} ai={ai} />
        </Section>
      </div>

      <BreakdownTable ai={ai} title={t('By plugin')} rows={rep.bySource} />
      <BreakdownTable ai={ai} title={t('By model')} rows={rep.byModel} />
      <BreakdownTable ai={ai} title={t('By purpose')} rows={rep.byPurpose} />

      <Section title={t('Tools')}>
        {rep.byTool.length === 0 ? (
          <p className="flxai-empty">{t('No records in this range.')}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Name')}</TableHead>
                <TableHead>{t('Plugin')}</TableHead>
                <TableHead className="flxai-num">{t('Calls')}</TableHead>
                <TableHead className="flxai-num">{t('Average')}</TableHead>
                <TableHead className="flxai-num">{t('Longest')}</TableHead>
                <TableHead className="flxai-num">{t('Total time')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rep.byTool.map((r) => (
                <TableRow key={r.key}>
                  <TableCell>
                    {r.label || r.key} {r.errors > 0 && <Badge variant="destructive-light">{t('%s errors', num(r.errors))}</Badge>}
                  </TableCell>
                  <TableCell>{r.source}</TableCell>
                  <TableCell className="flxai-num">{num(r.calls)}</TableCell>
                  <TableCell className="flxai-num">{ms(r.avgMs)}</TableCell>
                  <TableCell className="flxai-num">{ms(r.maxMs)}</TableCell>
                  <TableCell className="flxai-num">{ms(r.totalMs)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
    </>
  );
}

/** Cost share as a doughnut; the long tail folds into "Other" so slices stay readable. */
function Share({ rows, ai }: { rows: Breakdown; ai: AiT }) {
  const { t, usd } = ai;
  const list = rows.filter((r) => r.cost > 0).sort((a, b) => b.cost - a.cost);
  if (list.length === 0) return <p className="flxai-empty">{t('No records in this range.')}</p>;
  const top = list.slice(0, 6);
  const rest = list.slice(6).reduce((a, r) => a + r.cost, 0);
  const labels = top.map((r) => r.label || r.key);
  const data = top.map((r) => r.cost);
  if (rest > 0) {
    labels.push(t('Other'));
    data.push(rest);
  }
  return <Chart kind="doughnut" height={240} labels={labels} series={[{ label: t('Cost'), data }]} format={(v) => usd(v)} />;
}

export function BreakdownTable({ ai, title, rows }: { ai: AiT; title: string; rows: Breakdown }) {
  const { t, num, usd, ms } = ai;
  return (
    <Section title={title}>
      {rows.length === 0 ? (
        <p className="flxai-empty">{t('No records in this range.')}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('Name')}</TableHead>
              <TableHead className="flxai-num">{t('Requests')}</TableHead>
              <TableHead className="flxai-num">{t('Tokens')}</TableHead>
              <TableHead className="flxai-num">{t('Model time')}</TableHead>
              <TableHead className="flxai-num">{t('Tool time')}</TableHead>
              <TableHead className="flxai-num">{t('Cost')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.key}>
                <TableCell>
                  {r.label} {r.errors > 0 && <Badge variant="destructive-light">{t('%s errors', num(r.errors))}</Badge>}
                </TableCell>
                <TableCell className="flxai-num">{num(r.calls)}</TableCell>
                <TableCell className="flxai-num">{num(r.inTokens + r.outTokens)}</TableCell>
                <TableCell className="flxai-num">{ms(r.modelMs)}</TableCell>
                <TableCell className="flxai-num">{ms(r.toolMs)}</TableCell>
                <TableCell className="flxai-num">
                  {usd(r.cost)}
                  {r.partial ? ' ~' : ''}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Section>
  );
}
