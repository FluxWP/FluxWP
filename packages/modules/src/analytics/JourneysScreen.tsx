// Flux Analytics › Journeys: how visitors move through the site (flow chart and frequent paths).
// Same screen in wp-admin and the FluxWP app; data over the FlxAnalyticsJourneys GraphQL query.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Layers, LogIn, LogOut, Route, Target, Zap } from 'lucide-react';
import { Check, DataTable, ListFilters, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Field, Input, Progress, Segmented, SelectField, SelectOption, Skeleton } from '@fluxwp/ui/reui';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAnalyticsJourneys } from '@fluxwp/graphql/operations';
import type { FlxAnalyticsJourneysQuery } from '@fluxwp/graphql/types';
import { Delta, FilterBar, Kpi, KpiRow, KpiSkeleton, Shell, cssVar, filterInput, useConfig, useFilters, useFmt, withAnalytics } from './lib';
import { EmptyBox, Section, StatusBadge } from '../parts';

type Data = FlxAnalyticsJourneysQuery['flxAnalyticsJourneys'];
type Tab = 'all' | 'reach' | 'never';

/** Pages of the flow chart take the --flow-* colours of analytics.css in turn. */
const FLOW_COLOURS = 10;

function Journeys() {
  const { t, n, pf, pct } = useFmt();
  const cfg = useConfig();
  const { f, set, param, setParam } = useFilters(['steps', 'from', 'to', 'goal', 'group', 'top', 'cmp']);
  const steps = Math.max(2, Math.min(6, Number(param('steps')) || 4));
  const from = param('from') ?? '';
  const to = param('to') ?? '';
  const goalParam = param('goal'); // null = the default goal
  const group = param('group') === '1';
  const top = Number(param('top')) || 15;
  const cmp = param('cmp') !== '0';
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const pathsRef = useRef<HTMLDivElement>(null);

  const filter = useMemo(() => filterInput(f), [f]);
  const options = useMemo(() => ({ steps, from, to, group, top: 100, ...(goalParam === null ? {} : { goal: goalParam }) }), [steps, from, to, group, goalParam]);
  const q = useFlxQuery(FlxAnalyticsJourneys, { filter, options });
  const d = q.data?.flxAnalyticsJourneys;
  const goal = d?.options.goal ?? goalParam ?? cfg.defaultGoal;
  const goals = d?.goals ?? cfg.goals;

  const pageLabels = useMemo(() => {
    const m = new Map<string, string>();
    d?.paths.items.forEach((p) => p.steps.forEach((s) => s.path && !m.has(s.path) && m.set(s.path, s.label)));
    d?.flow.columns.forEach((c) => c.nodes.forEach((s) => s.path && !m.has(s.path) && m.set(s.path, s.label)));
    return m;
  }, [d]);
  const byLabel = (v: string) => [...pageLabels.entries()].find(([, l]) => l === v)?.[0] ?? v;

  const s = d?.summary;
  const page = (x: { label: string } | null | undefined) => (x ? x.label : '—');
  const psub = (x: { count: number; pct: number } | null | undefined) => (x ? t('%1$s visits · %2$s', n(x.count), pct(x.pct)) : t('No data'));

  return (
    <Shell title={t('Journeys')}>
      <FilterBar f={f} set={set} />
      <Section>
        <div className="flxpt-row flxan-options">
          <Check switch checked={cmp} onChange={(on) => setParam('cmp', on ? null : '0')}>
            {t('Compare with the previous period')}
          </Check>
          <Check switch checked={group} onChange={(on) => setParam('group', on ? '1' : null)} note={t('Collect sub pages such as /news/… in one box')}>
            {t('Group pages')}
          </Check>
          <Field label={t('Goal page')} className="is-last">
            <SelectField value={goal} onValueChange={(next) => setParam('goal', next)}>
              {goals.map((g) => (
                <SelectOption key={g.value} value={g.value}>
                  {g.label}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
        </div>
      </Section>

      <KpiRow per={5}>
        {s && d ? (
          <>
            <Kpi label={t('Multi-page visits')} value={n(s.multi)} ch={s.multiChange} sub={t('%s of all visits', pct(s.sessions ? (s.multi / s.sessions) * 100 : 0))} icon={Layers} showDelta={cmp} />
            <Kpi label={t('Avg. path length')} value={t('%s pages', pf(s.avgLen))} ch={s.avgLenChange} sub={t('In multi-page visits')} icon={Route} showDelta={cmp} />
            <Kpi label={t('Most common entry')} value={page(s.topEntry)} sub={psub(s.topEntry)} icon={LogIn} text />
            <Kpi label={t('Most common exit after 2+ pages')} value={page(s.topExit)} sub={psub(s.topExit)} icon={LogOut} text />
            {s.goalRate === null ? (
              <Kpi label={t('Goal reached')} value="—" sub={t('No goal chosen')} icon={Target} />
            ) : (
              <Kpi label={t('Goal reached')} value={pct(s.goalRate)} ch={s.goalChange} sub={t('%1$s visits · %2$s', n(s.goalReached), goals.find((g) => g.value === d.options.goal)?.label ?? '')} icon={Target} showDelta={cmp} />
            )}
          </>
        ) : (
          <KpiSkeleton count={5} />
        )}
      </KpiRow>

      <datalist id="flxan-jpages">
        {[...pageLabels.entries()].map(([p, l]) => (
          <option key={p} value={p}>
            {l}
          </option>
        ))}
      </datalist>

      <Section title={t('Paths from the entry')}>
        <div className="flxan-controls">
          <Field label={t('Starting at')}>
            <Input list="flxan-jpages" placeholder={t('All pages')} defaultValue={from} key={'f' + from} onBlur={(e) => setParam('from', byLabel(e.target.value.trim()))} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          </Field>
          <Field label={t('Ending at')}>
            <Input list="flxan-jpages" placeholder={t('All pages')} defaultValue={to} key={'t' + to} onBlur={(e) => setParam('to', byLabel(e.target.value.trim()))} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          </Field>
          <Field label={t('Steps')} group>
            <Segmented value={String(steps)} aria-label={t('Steps')} onValueChange={(next) => setParam('steps', next)} options={[2, 3, 4, 5, 6].map((k) => ({ value: String(k), label: n(k) }))} />
          </Field>
          <Field label={t('Paths shown')}>
            <SelectField value={top} onValueChange={(next) => setParam('top', next)}>
              {[10, 15, 25, 50].map((k) => (
                <SelectOption key={k} value={k}>
                  {t('Top %s paths', k)}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
        </div>
        <div className="flxan-flow">{!d ? <FlowSkeleton steps={steps} /> : <Flow d={d} onNode={(label) => { setSearch(label); pathsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />}</div>
        {!!d?.flow.columns[0]?.nodes.length && <p className="flxpt-muted">{t('Click a box to filter the paths below by that page. Thickness shows the number of visits.')}</p>}
      </Section>

      <div className="flxan-paths" ref={pathsRef}>
        <Paths d={d} tab={tab} setTab={setTab} search={search} setSearch={setSearch} top={top} cmp={cmp} />
      </div>
      <p className="flxpt-muted">{t('Journey: the order of pages seen in one visit (first 8 steps; refreshing the same page counts once). Events such as add to cart, the payment form, "Pay", payment method, order and WhatsApp/phone clicks appear as steps with ⚡. Only visits with at least 2 pages are shown. The goal is chosen from the steps under Settings › Funnels.')}</p>
    </Shell>
  );
}

export const JourneysScreen = withAnalytics(Journeys);

function FlowSkeleton({ steps }: { steps: number }) {
  return (
    <div className="flxan-skflow" style={cssVar({ '--steps': steps })}>
      {Array.from({ length: steps }, (_, i) => (
        <div key={i}>
          {Array.from({ length: Math.max(2, 5 - i) }, (_, j) => (
            <Skeleton key={j} style={cssVar({ '--box': Math.max(46, 110 - j * 18 - i * 8) + 'px' })} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** The flow chart (sankey): boxes per step joined by bands whose thickness is the number of visits. */
function Flow({ d, onNode }: { d: Data; onNode: (label: string) => void }) {
  const { t, n, pct } = useFmt();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [hot, setHot] = useState<string | null>(null);
  useEffect(() => {
    const el = box.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 900));
    ro.observe(el);
    setWidth(el.clientWidth || 900);
    return () => ro.disconnect();
  }, []);
  const cols = d.flow.columns.map((c) => c.nodes);
  if (!cols.length || !cols[0]?.length) {
    return (
      <EmptyBox icon={Route} title={t('No journeys yet')} body={t('No visit with at least 2 pages was found in this range. Widen the filters or wait for new visits.')} />
    );
  }
  const color: Record<string, string> = {};
  let ci = 0;
  cols.forEach((c) => c.forEach((x) => x.key !== '~' && !color[x.key] && (color[x.key] = `var(--flow-${(ci++ % FLOW_COLOURS) + 1})`)));
  const colorOf = (k: string) => color[k] ?? 'var(--flow-other)';
  const NW = 172;
  const GAP = 10;
  const MINH = 46;
  const colN = cols.length;
  const W = Math.max(width, colN * (NW + 70));
  const total = cols[0].reduce((a, x) => a + x.count, 0) || 1;
  const avail = Math.max(260, Math.min(560, 70 * Math.max(...cols.map((c) => c.length))));
  const k = avail / total;
  const colX = (i: number) => (colN === 1 ? 0 : (i * (W - NW)) / (colN - 1));
  const pos = new Map<string, { x: number; y: number; h: number; outY: number; inY: number; label: string }>();
  let H = 0;
  cols.forEach((c, i) => {
    let y = 34;
    c.forEach((x) => {
      const h = Math.max(MINH, x.count * k);
      pos.set(i + '|' + x.key, { x: colX(i), y, h, outY: y, inY: y, label: x.label });
      y += h + GAP;
    });
    H = Math.max(H, y);
  });
  const links = [...d.flow.links]
    .sort((a, b) => a.step - b.step || b.count - a.count)
    .map((l) => {
      const a = pos.get(l.step + '|' + l.from);
      const b = pos.get(l.step + 1 + '|' + l.to);
      if (!a || !b) return null;
      const th = Math.max(2, l.count * k);
      const y1 = a.outY + th / 2;
      const y2 = b.inY + th / 2;
      a.outY += th;
      b.inY += th;
      const x1 = a.x + NW;
      const x2 = b.x;
      const mx = (x1 + x2) / 2;
      return { l, th, path: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`, title: `${a.label} → ${b.label}: ${t('%s visits', n(l.count))}` };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <div ref={box} className={'flxan-sankey' + (hot ? ' is-hot' : '')} style={{ width: W, height: H }}>
      <svg className="flxan-sankey__links" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {links.map((x, i) => (
          <path key={i} className={'flxan-link' + (hot && (x.l.from === hot || x.l.to === hot) ? ' is-on' : '')} d={x.path} stroke={colorOf(x.l.from)} strokeWidth={x.th}>
            <title>{x.title}</title>
          </path>
        ))}
      </svg>
      {cols.map((c, i) => (
        <div key={i}>
          <div className="flxan-sankey__col" style={{ left: colX(i), width: NW }}>
            <strong>{i === 0 ? t('Entry') : t('Step %s', i + 1)}</strong> <small>{n(c.reduce((a, x) => a + x.count, 0))}</small>
          </div>
          {c.map((x) => {
            const p = pos.get(i + '|' + x.key)!;
            const endPct = x.count ? Math.round((x.ends / x.count) * 100) : 0;
            const sub = x.ends > 0 ? t('%s ended here', pct(endPct)) : i < colN - 1 ? t('all continued') : t('continuing');
            return (
              <Button
                variant="outline"
                key={x.key}
                type="button"
                className={'flxan-node' + (x.key === '~' ? ' is-other' : '') + (x.ev ? ' is-event' : '')}
                style={{ left: p.x, top: p.y, width: NW, height: p.h, ...cssVar({ '--c': colorOf(x.key), '--share': endPct + '%' }) }}
                title={x.label + (x.path ? ' (' + x.path + ')' : '')}
                onMouseEnter={() => setHot(x.key)}
                onMouseLeave={() => setHot(null)}
                onFocus={() => setHot(x.key)}
                onBlur={() => setHot(null)}
                onClick={() => x.key !== '~' && onNode(x.label)}
              >
                <strong>
                  {x.ev && <Zap aria-hidden="true" />}
                  {x.label}
                </strong>
                <small>
                  <span className="flxan-node__count">{n(x.count)}</span> · {sub}
                </small>
              </Button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

type PathRow = { p: Data['paths']['items'][number]; c: number; rank: number };

function Paths({ d, tab, setTab, search, setSearch, top, cmp }: { d: Data | undefined; tab: Tab; setTab: (tab: Tab) => void; search: string; setSearch: (q: string) => void; top: number; cmp: boolean }) {
  const { t, n, pct, locale } = useFmt();
  const hasGoal = !!d && d.summary.goalRate !== null;
  const q = search.trim().toLowerCase();
  const items: PathRow[] = (d?.paths.items ?? [])
    .map((p) => ({ p, c: tab === 'reach' ? p.reached : tab === 'never' ? p.sessions - p.reached : p.sessions }))
    .filter((x) => x.c && (!q || x.p.steps.some((s) => (s.label + ' ' + s.path).toLowerCase().includes(q))))
    .sort((a, b) => b.c - a.c)
    .map((x, i) => ({ ...x, rank: i + 1 }));
  const sum = items.reduce((a, x) => a + x.c, 0) || 1;
  const shown = items.slice(0, top);
  const columns: DataTableColumn<PathRow>[] = [
    {
      id: 'path',
      label: t('Path'),
      className: 'flxan-lbl flxpt-block',
      render: (x) => (
        <span className="flxan-path">
          <small className="flxpt-tabular">{n(x.rank)}</small>
          {x.p.steps.map((s, j) => (
            <span key={j}>
              {j > 0 && <ArrowRight size={14} aria-hidden="true" className="flxpt-flip" />}
              <StatusBadge tone={j === 0 ? 'ok' : j === x.p.steps.length - 1 ? 'warn' : undefined} title={s.path || s.label}>
                {s.ev && <Zap aria-hidden="true" />}
                {s.label}
              </StatusBadge>
            </span>
          ))}
        </span>
      ),
    },
    { id: 'visits', label: t('Visits'), className: 'flxpt-num', render: (x) => <strong className="flxpt-tabular">{n(x.c)}</strong> },
    {
      id: 'share',
      label: t('Share'),
      render: (x) => (
        <span className="flxan-part">
          <Progress value={(x.c / sum) * 100} aria-label={t('Share')} />
          <small className="flxpt-tabular">{pct((x.c / sum) * 100)}</small>
        </span>
      ),
    },
    ...(cmp ? [{ id: 'change', label: t('Against previous'), className: 'flxpt-num', render: (x: PathRow) => (x.p.change === null ? <small>{x.p.prev ? '—' : t('new')}</small> : <Delta ch={x.p.change} />) }] : []),
    ...(hasGoal ? [{ id: 'goal', label: t('Goal reached'), className: 'flxpt-num', render: (x: PathRow) => <StatusBadge tone={x.p.rate >= 50 ? 'ok' : x.p.rate > 0 ? 'warn' : undefined}>{pct(x.p.rate)}</StatusBadge> }] : []),
  ];
  return (
    <>
      <DataTable<PathRow>
        id="flxan-paths"
        label={t('Most frequent paths')}
        locale={locale}
        header={<h2 className="flxpt-head">{t('Most frequent paths')}</h2>}
        rows={shown}
        rowId={(x) => String(x.rank)}
        columns={columns}
        features={['search', 'resizing', 'reordering']}
        searchActive={!!q}
        toolbar={(visible) => (
          <ListFilters
            id="flxan-paths"
            locale={locale}
            chips={
              hasGoal ? (
                <Segmented<Tab>
                  aria-label={t('Goal reached')}
                  value={tab}
                  onValueChange={setTab}
                  options={[
                    { value: 'all', label: t('All') },
                    { value: 'reach', label: t('Reached the goal') },
                    { value: 'never', label: t('Did not reach') },
                  ]}
                />
              ) : undefined
            }
            search={visible.search && { label: t('Search pages…'), value: search, onChange: setSearch, onSubmit: () => undefined, ...(search ? { onClear: () => setSearch('') } : {}) }}
          />
        )}
        status={!d ? <Loading /> : !shown.length ? <EmptyBox icon={Route} title={q ? t('No path matches the search.') : t('No paths to show.')} /> : undefined}
      />
      {items.length > shown.length && <p className="flxpt-muted">{t('Showing %2$s of %1$s paths.', n(items.length), n(shown.length))}</p>}
    </>
  );
}
