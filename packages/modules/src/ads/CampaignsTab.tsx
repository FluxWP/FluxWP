import { useState, type FormEvent } from 'react';
import { ArrowLeft, Coins, Megaphone, Pause, Play, TrendingUp, Wallet } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsCampaign, FlxAdsCampaignBudget, FlxAdsCampaigns, FlxAdsCampaignStatus, FlxAdsChangeHistory } from '@fluxwp/graphql/operations';
import type { FlxAdsCampaignDetailFragment, FlxAdsCampaignListFragment, FlxAdsChangeFragment } from '@fluxwp/graphql/types';
import { DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Input, Progress, Segmented, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { EmptyBox, Note, Section, StatusBadge } from '../parts';
import { Dash, Failed, Roas, SetupNote, toneOf, useAct, useEnv, type Env } from './common';

type Row = FlxAdsCampaignListFragment['rows'][number];
type AdSet = FlxAdsCampaignDetailFragment['adsets'][number];
type Ad = AdSet['ads'][number];
type Change = FlxAdsChangeFragment;

/** Flux Ads › Campaigns: the Meta account with what each campaign brought on the site; `id` opens one campaign. */
export function CampaignsTab({ id }: { id: string }) {
  const env = useEnv();
  const { t, ctx, num, roas, go } = env;
  const [range, setRange] = useState('7');
  const list = useFlxQuery(FlxAdsCampaigns, { range }, { enabled: ctx.metaReady, placeholderData: (old) => old });
  if (!ctx.metaReady) return <SetupNote>{t('Enter the Meta ad account ID and a Marketing API key in Settings › Meta. Reading needs ads_read; pausing and budget changes need ads_management.')}</SetupNote>;
  if (list.isLoading) return <Loading />;
  const d = list.data?.flxAdsCampaigns;
  if (!d) return <Failed q={list} t={t} />;

  const columns: DataTableColumn<Row>[] = [
    {
      id: 'campaign',
      label: t('Campaign'),
      className: 'flxpt-block',
      render: (c) => (
        <span className="flxpt-cell">
          <Button type="button" variant="link" size={null} className="flxpt-link" onClick={() => go('campaigns/' + encodeURIComponent(c.id))}>
            {c.name}
          </Button>
          <span className="flxpt-row">
            <StatusBadge tone={toneOf(c.statusTone)}>{c.statusLabel}</StatusBadge>
            <small>{c.objectiveLabel}</small>
          </span>
        </span>
      ),
    },
    { id: 'budget', label: t('Budget'), render: (c) => c.budgetLabel || <Dash>{t('in ad sets')}</Dash> },
    ...metrics<Row>(env),
    {
      id: 'income',
      label: t('On the site'),
      className: 'flxpt-num flxpt-tabular',
      render: (c) =>
        c.payments > 0 ? (
          <span className="flxpt-cell">
            {c.income.formatted}
            <small>{t('%s payments', num(c.payments))}</small>
          </span>
        ) : (
          <Dash />
        ),
    },
    { id: 'roas', label: 'ROAS', minPreset: 'simple', className: 'flxpt-num', render: (c) => <Roas v={c.roas} level={c.roasLevel} /> },
    ...(ctx.canManage ? [{ id: 'actions', label: t('Actions'), locked: true, className: 'flxpt-num', render: (c: Row) => <Controls o={c} cur={d.currency} refresh={[FlxAdsCampaigns]} /> }] : []),
  ];

  return (
    <>
      <Segmented aria-label={t('Period')} value={range} onValueChange={setRange} options={d.ranges.map((r) => ({ value: r.key, label: r.label }))} />
      {id ? (
        <CampaignDetail key={id} id={id} range={range} />
      ) : d.error ? (
        <Note kind="bad">
          {t('Meta could not be read:')} {d.error}
        </Note>
      ) : (
        <>
          {d.totals && (
            <StatGroup>
              <Stat icon={<Coins aria-hidden="true" />} label={t('Ad spend')} value={d.totals.spend.formatted} note={d.sinceLabel + ' – ' + d.untilLabel} />
              <Stat icon={<Wallet aria-hidden="true" />} label={t('Brought on the site')} value={d.totals.income.formatted} note={t('%s payments', num(d.totals.payments))} />
              <Stat icon={<TrendingUp aria-hidden="true" />} label={t('Return on ad spend (ROAS)')} value={roas(d.totals.roas)} />
              <Stat icon={<Megaphone aria-hidden="true" />} label={t('Active campaigns')} value={num(d.totals.active)} note={t('%s in total', num(d.totals.count))} />
            </StatGroup>
          )}
          <DataTable<Row>
            id="flxads-campaigns"
            label={t('Campaigns')}
            rows={d.rows}
            rowId={(c) => c.id}
            columns={columns}
            features={['resizing', 'reordering']}
            busy={list.isFetching}
            status={d.rows.length === 0 ? <EmptyBox icon={Megaphone} title={t('No campaigns in this ad account.')} /> : undefined}
          />
          <p className="flxpt-muted">{t('Donations on the site are matched by campaign name or ID in the ad link (utm_campaign). Meta numbers are refreshed every 10 minutes.')}</p>
        </>
      )}
      <History />
    </>
  );
}

/** Spend, impressions and clicks: the same three columns for campaigns, ad sets and ads. */
function metrics<T extends { spend: { formatted: string }; impressions: number; clicks: number; ctr: number | null }>({ t, num }: Env): DataTableColumn<T>[] {
  const className = 'flxpt-num flxpt-tabular';
  return [
    { id: 'spend', label: t('Spend'), minPreset: 'simple', className, render: (o) => o.spend.formatted },
    { id: 'impressions', label: t('Impressions'), className, render: (o) => num(o.impressions) },
    {
      id: 'clicks',
      label: t('Link clicks'),
      className,
      render: (o) => (
        <span className="flxpt-cell">
          {num(o.clicks)}
          {o.ctr !== null && <small>{t('%s%% CTR', num(o.ctr, 2))}</small>}
        </span>
      ),
    },
  ];
}

interface Item {
  id: string;
  name: string;
  canPause: boolean;
  active: boolean;
  dailyBudget?: number | null;
}

/** Pause / turn on and daily budget of one campaign, ad set or ad; every change is confirmed. */
function Controls({ o, cur, refresh }: { o: Item; cur: string; refresh: ReadonlyArray<{ name: string }> }) {
  const { t, ctx, ask, locale, num } = useEnv();
  const [budget, setBudget] = useState(o.dailyBudget == null ? '' : String(Math.round(o.dailyBudget)));
  const status = useAct(FlxAdsCampaignStatus, (r) => r.flxAdsCampaignStatus, t('Status changed in Meta.'), [...refresh, FlxAdsChangeHistory, FlxAdsCampaigns]);
  const bud = useAct(FlxAdsCampaignBudget, (r) => r.flxAdsCampaignBudget, t('Daily budget changed in Meta.'), [...refresh, FlxAdsChangeHistory, FlxAdsCampaigns]);
  if (!ctx.canManage) return null;
  const money = (n: number) => {
    try {
      return new Intl.NumberFormat(locale, { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n);
    } catch {
      return num(n, 2) + ' ' + cur;
    }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const v = Number(budget);
    if (!(v >= 1)) return;
    ask({
      text: t('The daily budget of "%1$s" changes in Meta right away (now %2$s).', o.name, money(o.dailyBudget ?? 0)),
      ok: t('Change budget'),
      run: () => bud.mutate({ input: { id: o.id, amount: v } }),
    });
  };
  return (
    <div className="flxads-controls">
      {o.canPause && (
        <Button
          type="button"
          size="sm"
          variant={o.active ? 'outline' : 'default'}
          disabled={status.isPending}
          onClick={() =>
            ask({
              text: o.active ? t('"%s" stops showing in Meta right away. You can turn it back on any time.', o.name) : t('"%s" starts showing in Meta and spending its budget.', o.name),
              ok: o.active ? t('Pause') : t('Turn on'),
              run: () => status.mutate({ input: { id: o.id, status: o.active ? 'PAUSED' : 'ACTIVE' } }),
            })
          }
        >
          {o.active ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {o.active ? t('Pause') : t('Turn on')}
        </Button>
      )}
      {o.dailyBudget != null && (
        <form className="flxpt-row is-tight" onSubmit={save}>
          <Input type="number" className="flxads-budget" min={1} step={1} aria-label={t('Daily budget') + ' · ' + o.name} value={budget} onChange={(e) => setBudget(e.currentTarget.value)} />
          <Button type="submit" variant="outline" size="sm" disabled={bud.isPending}>
            {t('Save')}
          </Button>
        </form>
      )}
    </div>
  );
}

type Line = ({ set: true } & AdSet) | ({ set: false } & Ad);

function CampaignDetail({ id, range }: { id: string; range: string }) {
  const env = useEnv();
  const { t, ctx, num, go } = env;
  const q = useFlxQuery(FlxAdsCampaign, { id, range }, { placeholderData: (old) => old });
  const c = q.data?.flxAdsCampaign;
  const refresh = [FlxAdsCampaign];
  // An ad set and, right under it, its ads.
  const lines: Line[] = (c?.adsets ?? []).flatMap((s) => [{ set: true as const, ...s }, ...s.ads.map((a) => ({ set: false as const, ...a }))]);
  const columns: DataTableColumn<Line>[] = [
    {
      id: 'name',
      label: t('Ad set / ad'),
      className: 'flxpt-block',
      render: (o) => (
        <span className={o.set ? undefined : 'flxads-ad'}>
          {!o.set && o.thumb && <img src={o.thumb} alt="" width={40} height={40} />}
          <span className="flxpt-cell">
            <span className="flxpt-row">
              {o.set ? <strong>{o.name}</strong> : o.name}
              <StatusBadge tone={toneOf(o.statusTone)}>{o.statusLabel}</StatusBadge>
            </span>
            {(o.set ? o.who : o.title) && <small>{o.set ? o.who : o.title}</small>}
          </span>
        </span>
      ),
    },
    { id: 'budget', label: t('Budget'), render: (o) => (o.set ? o.budgetLabel : null) },
    ...metrics<Line>(env),
    ...(ctx.canManage ? [{ id: 'actions', label: t('Actions'), locked: true, className: 'flxpt-num', render: (o: Line) => <Controls o={o} cur={c?.currency ?? ''} refresh={refresh} /> }] : []),
  ];
  return (
    <>
      <div>
        <Button type="button" variant="outline" onClick={() => go('campaigns')}>
          <ArrowLeft aria-hidden="true" className="flxpt-flip" />
          {t('All campaigns')}
        </Button>
      </div>
      {q.isLoading ? (
        <Loading />
      ) : !c ? (
        <Failed q={q} t={t} />
      ) : c.error ? (
        <Note kind="bad">
          {t('Meta could not be read:')} {c.error}
        </Note>
      ) : (
        <>
          <Section
            title={
              <>
                {c.name} <StatusBadge tone={toneOf(c.statusTone)}>{c.statusLabel}</StatusBadge>
              </>
            }
            description={c.summary}
          >
            <Controls o={c} cur={c.currency} refresh={refresh} />
          </Section>
          <DataTable<Line>
            id="flxads-campaign"
            label={t('Ad sets and ads')}
            header={<h2 className="flxpt-head">{t('Ad sets and ads')}</h2>}
            rows={lines}
            rowId={(o) => (o.set ? 'set-' : 'ad-') + o.id}
            rowClassName={(o) => (o.set ? 'flxads-set' : '')}
            columns={columns}
            features={['resizing', 'reordering']}
            busy={q.isFetching}
            status={lines.length === 0 ? <EmptyBox icon={Megaphone} title={t('No ad sets.')} /> : undefined}
          />
          <div className="flxads-half">
            <Breakdown title={t('Age and gender')} rows={c.ageGender} num={num} />
            <Breakdown title={t('Placement')} rows={c.placement} num={num} />
          </div>
        </>
      )}
    </>
  );
}

function Breakdown({ title, rows, num }: { title: string; rows: FlxAdsCampaignDetailFragment['placement']; num: (n: number) => string }) {
  const { t } = useEnv();
  const max = Math.max(0.01, ...rows.map((r) => r.spend.amount));
  return (
    <Section title={title}>
      {rows.length === 0 ? (
        <EmptyBox title={t('No data for this period.')} />
      ) : (
        <Table aria-label={title}>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{title}</TableHead>
              <TableHead scope="col" className="flxpt-num">
                {t('Spend')}
              </TableHead>
              <TableHead scope="col" className="flxpt-num">
                {t('Link clicks')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(0, 12).map((r) => (
              <TableRow key={r.label}>
                <TableCell>
                  {r.label}
                  <Progress value={r.spend.amount} max={max} aria-label={t('Spend') + ' · ' + r.label} />
                </TableCell>
                <TableCell className="flxpt-num flxpt-tabular">{r.spend.formatted}</TableCell>
                <TableCell className="flxpt-num flxpt-tabular">{num(r.clicks)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Section>
  );
}

function History() {
  const { t } = useEnv();
  const q = useFlxQuery(FlxAdsChangeHistory, { limit: 15 });
  const rows = (q.data?.flxAdsChangeHistory ?? []).map((r, i) => ({ ...r, id: String(i) }));
  if (rows.length === 0) return null;
  const columns: DataTableColumn<Change & { id: string }>[] = [
    { id: 'when', label: t('When'), className: 'flxpt-nowrap', render: (r) => r.at?.relative ?? '' },
    { id: 'what', label: t('What'), minPreset: 'simple', render: (r) => r.name },
    { id: 'change', label: t('Change'), minPreset: 'simple', render: (r) => r.change },
    { id: 'who', label: t('Who'), render: (r) => [r.who, r.channel].filter(Boolean).join(' · ') },
  ];
  return <DataTable id="flxads-history" label={t('Change history')} header={<h2 className="flxpt-head">{t('Change history')}</h2>} rows={rows} rowId={(r) => r.id} columns={columns} features={['resizing', 'reordering']} busy={q.isFetching} />;
}
