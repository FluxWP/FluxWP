// Flux AI › Billing: months, spending limits, provider split and the OpenRouter credit.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FlxAiBilling, FlxAiCreditsRefresh } from '@fluxwp/graphql/operations';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Loading } from '@fluxwp/ui';
import { Badge, Button, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { Chart } from '../deferred';
import { BreakdownTable } from './Overview';
import { Failed, NoticeBar, Section, dayLabel, errText, useAi, type Notice } from './common';
import { Meters } from './Meters';

export function Billing() {
  const ai = useAi();
  const { t, num, usd } = ai;
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [month, setMonth] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const q = useFlxQuery(FlxAiBilling, { month }, { placeholderData: (p) => p });
  const refresh = useFlxMutation(FlxAiCreditsRefresh, {
    onSuccess: (r) => {
      const p = r.flxAiCreditsRefresh;
      if (p?.errors.length) return setNotice({ kind: 'error', text: p.errors.map((e) => e.message).join(' ') });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAiBilling) });
    },
    onError: (e) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const b = q.data.flxAiBilling;
  const tt = b.report.totals;
  const cr = b.credits;
  const cur = b.months.find((m) => m.month === b.month);
  return (
    <>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <Meters budget={q.data.flxAiBudget} ai={ai} />
      <div className="flxai-grid flxai-bill">
        <Section title={t('Months')}>
          <ul className="flxai-months">
            {b.months.map((m) => (
              <li key={m.month}>
                <Button type="button" variant={m.month === b.month ? 'secondary' : 'ghost'} aria-pressed={m.month === b.month} onClick={() => setMonth(m.month)}>
                  <span>{m.label}</span>
                  <strong>{usd(m.cost, m.cost > 0 && m.cost < 1 ? 4 : 2)}</strong>
                </Button>
              </li>
            ))}
          </ul>
        </Section>
        <Section
          title={cur?.label ?? b.month}
          actions={
            <Button asChild variant="outline" size="sm">
              <a href={b.csvUrl}>{t('Download CSV')}</a>
            </Button>
          }
        >
          <StatGroup className="flxai-stats">
            <Stat label={t('Total')} value={usd(tt.cost)} note={t('%s without cache', usd(tt.fullCost))} />
            <Stat label={t('Cache savings')} value={usd(tt.saved)} note={tt.fullCost > 0 ? t('%s%% less', num((tt.saved / tt.fullCost) * 100, 1)) : ''} />
            <Stat label={t('Model requests')} value={num(tt.calls)} />
          </StatGroup>
          <Chart
            kind="area"
            labels={b.report.daily.map((r) => r.date)}
            formatLabel={dayLabel}
            series={[{ label: t('Cost'), data: b.report.daily.map((r) => r.cost), color: 'var(--flux-primary)' }]}
            format={(v) => usd(v)}
          />
          <h3 className="flxai-subhead">{t('By provider')}</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Provider')}</TableHead>
                <TableHead className="flxai-num">{t('Requests')}</TableHead>
                <TableHead className="flxai-num">{t('Input')}</TableHead>
                <TableHead className="flxai-num">{t('Output')}</TableHead>
                <TableHead className="flxai-num">{t('Without cache')}</TableHead>
                <TableHead className="flxai-num">{t('Cost')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {b.report.byProvider.map((r) => (
                <TableRow key={r.key}>
                  <TableCell>
                    {r.label} {r.partial && <Badge variant="secondary">{t('partly estimated')}</Badge>}
                  </TableCell>
                  <TableCell className="flxai-num">{num(r.calls)}</TableCell>
                  <TableCell className="flxai-num">{num(r.inTokens)}</TableCell>
                  <TableCell className="flxai-num">{num(r.outTokens)}</TableCell>
                  <TableCell className="flxai-num">{usd(r.fullCost)}</TableCell>
                  <TableCell className="flxai-num">
                    <strong>{usd(r.cost)}</strong>
                  </TableCell>
                </TableRow>
              ))}
              {b.report.byProvider.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="flxai-empty">
                    {t('No records this month.')}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Section>
      </div>
      <div className="flxai-grid">
        <BreakdownTable ai={ai} title={t('By plugin')} rows={b.report.bySource} />
        <BreakdownTable ai={ai} title={t('By model')} rows={b.report.byModel} />
      </div>
      <Section
        title={t('OpenRouter account')}
        actions={
          <Button type="button" variant="outline" size="sm" disabled={refresh.isPending} onClick={() => refresh.mutate({})}>
            {t('Refresh')}
          </Button>
        }
      >
        {cr ? (
          <dl className="flxai-dl">
            {cr.credits != null && (
              <>
                <dt>{t('Remaining credit')}</dt>
                <dd>{usd(cr.credits, 2)}</dd>
              </>
            )}
            {cr.usage != null && (
              <>
                <dt>{t('Total usage of this key')}</dt>
                <dd>{usd(cr.usage, 2)}</dd>
              </>
            )}
            {cr.limit != null && (
              <>
                <dt>{t('Key limit / remaining')}</dt>
                <dd>{usd(cr.limit, 2) + ' / ' + usd(cr.remaining ?? 0, 2)}</dd>
              </>
            )}
            <dt>{t('Checked')}</dt>
            <dd>{cr.checked.label}</dd>
          </dl>
        ) : (
          <p className="flxai-empty">{t('Press Refresh to see remaining credit. (Anthropic has no balance API; see console.anthropic.com › Billing.)')}</p>
        )}
      </Section>
    </>
  );
}
