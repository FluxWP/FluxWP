// Flux Analytics › Product telemetry: anonymous data FluxWP installs send once a day (usage, versions,
// PHP errors, setup wizard). Only managers, and only when the telemetry hub is on in Settings.
import { useState, type ReactNode } from 'react';
import { Bug, CircleAlert, CircleCheck, FileText, LogOut, Target, Trash2, Users, Wand } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAnalyticsTelemetry, FlxAnalyticsTelemetryErrors, FlxAnalyticsTelemetryForget } from '@fluxwp/graphql/operations';
import type { FlxAnalyticsTelemetryErrorsQuery, FlxAnalyticsTelemetryQuery } from '@fluxwp/graphql/types';
import { DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Segmented, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { BarTable, ConfirmDialog, Kpi, KpiRow, Shell, useFilters, useFmt, withAnalytics } from './lib';
import { EmptyBox, Note, NoticeBar, Section, StatusBadge, type NoticeText } from '../parts';

type T = FlxAnalyticsTelemetryQuery['flxAnalyticsTelemetry'];
type ErrorRow = FlxAnalyticsTelemetryErrorsQuery['flxAnalyticsTelemetryErrors']['items'][number];
type Tab = 'overview' | 'errors' | 'onboarding';

/** Share table: the first value is a count, drawn as a bar against the total. */
function Shares({ title, rows, head, total, empty, wide }: { title: string; rows: { key: string; label: ReactNode; vals: ReactNode[]; n: number }[]; head: string[]; total: number; empty?: string; wide?: boolean }) {
  const [name = '', ...cols] = head;
  return (
    <Section title={title} {...(wide ? { className: 'is-wide' } : {})}>
      <BarTable rows={rows} title={name} label={(r) => r.label} sort={(r) => r.n} total={total} empty={empty} cols={cols.map((h, i) => ({ head: h, cell: (r: { vals: ReactNode[] }) => r.vals[i] }))} />
    </Section>
  );
}

function Telemetry() {
  const { t, n, pct, locale } = useFmt();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const { param, setParam } = useFilters(['tab', 'r', 'c', 'p', 't']);
  const tab = (['overview', 'errors', 'onboarding'].includes(param('tab') ?? '') ? param('tab') : 'overview') as Tab;
  const days = [7, 30, 90].includes(Number(param('r'))) ? Number(param('r')) : 30;
  const country = param('c') ?? '';
  const plugin = param('p') ?? '';
  const type = param('t') ?? '';
  const [clearAll, setClearAll] = useState(false);
  const [notice, setNotice] = useState<NoticeText | null>(null);

  const q = useFlxQuery(FlxAnalyticsTelemetry, { days, country }, { placeholderData: (p) => p });
  const err = useFlxQuery(FlxAnalyticsTelemetryErrors, { days, country, plugin, type }, { enabled: tab === 'errors', placeholderData: (p) => p });
  const forget = useFlxMutation(FlxAnalyticsTelemetryForget, {
    onSuccess: (r) => {
      if (r.flxAnalyticsTelemetryForget?.errors.length) return setNotice({ kind: 'bad', text: r.flxAnalyticsTelemetryForget.errors[0]?.message ?? '' });
      setNotice({ kind: 'ok', text: t('Error record removed. It will reappear if it happens again.') });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAnalyticsTelemetryErrors) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAnalyticsTelemetry) });
    },
    onError: (e) => setNotice({ kind: 'bad', text: e.message }),
  });

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Shell title={t('Product telemetry')}><Note kind="bad">{q.error?.message || t('Could not load. Try again in a moment.')}</Note></Shell>;
  const d: T = q.data.flxAnalyticsTelemetry;
  const o = d.overview;
  const installs = o.installs;
  const share = (c: number) => pct(installs ? (c / installs) * 100 : 0);

  const errors = err.data?.flxAnalyticsTelemetryErrors.items ?? [];
  const errorColumns: DataTableColumn<ErrorRow>[] = [
    {
      id: 'error',
      label: t('Error'),
      className: 'flxan-lbl flxpt-block',
      render: (e) => (
        <div className="flxpt-cell flxan-error">
          <StatusBadge tone={e.fatal ? 'bad' : e.type.includes('WARNING') ? 'warn' : undefined}>{e.type.replace('E_', '')}</StatusBadge>
          {e.more ? (
            <details>
              <summary>{e.message}</summary>
              <p>{e.more}</p>
            </details>
          ) : (
            <p>{e.message}</p>
          )}
          <small>
            <code>{e.file + (e.line ? ':' + e.line : '')}</code>
          </small>
        </div>
      ),
    },
    {
      id: 'package',
      label: t('Package'),
      render: (e) => (
        <div className="flxpt-cell">
          {e.pluginName}
          <small>{e.version}</small>
        </div>
      ),
    },
    { id: 'sites', label: t('Site'), className: 'flxpt-num', render: (e) => n(e.sites) },
    { id: 'count', label: t('Count'), className: 'flxpt-num', render: (e) => n(e.count) },
    { id: 'last', label: t('Last'), className: 'flxpt-num', render: (e) => <span title={e.last.label ?? undefined}>{e.last.relative}</span> },
    {
      id: 'actions',
      label: t('Actions'),
      className: 'flxpt-num',
      locked: true,
      render: (e) => (
        <Button variant="outline" size="sm" type="button" title={t('Remove as resolved')} onClick={() => forget.mutate({ input: { hash: e.hash } })}>
          {t('Resolved')}
        </Button>
      ),
    },
  ];

  return (
    <Shell
      title={t('Product telemetry')}
      notice={<NoticeBar notice={notice} close={t('Close')} onClose={() => setNotice(null)} />}
      head={
        <>
          <Segmented aria-label={t('Date range')} value={String(days)} onValueChange={(k) => setParam('r', k)} options={[7, 30, 90].map((r) => ({ value: String(r), label: t('%s days', r) }))} />
          {(d.countries.length > 0 || country) && (
            <SelectField className="flxan-pick" aria-label={t('Country')} value={country} onValueChange={(next) => setParam('c', next)}>
              <SelectOption value="">{t('All countries')}</SelectOption>
              {d.countries.map((c) => (
                <SelectOption key={c.code} value={c.code}>
                  {c.name} ({n(c.sites)})
                </SelectOption>
              ))}
            </SelectField>
          )}
        </>
      }
    >
      <p className="flxpt-muted">{t('Anonymous data sent once a day by sites that tick "Help us improve the product" in FluxWP Panel. IP and site address are not stored; records are kept for 90 days.')}</p>
      <Segmented<Tab> aria-label={t('Product telemetry')} value={tab} onValueChange={(k) => setParam('tab', k === 'overview' ? null : k)} options={[{ value: 'overview', label: t('Overview') }, { value: 'errors', label: t('Errors') }, { value: 'onboarding', label: t('Setup wizard') }]} />

      {tab === 'overview' && (
        <>
          <KpiRow per={4}>
            <Kpi label={t('Reporting sites')} value={n(installs)} sub={t('Unique installs')} icon={Users} />
            <Kpi label={t('Reports')} value={n(o.reports)} sub={t('At most one per site per day')} icon={FileText} />
            <Kpi label={t('Distinct errors')} value={n(o.errorsOpen)} sub={t('%s fatal', n(o.fatalOpen))} icon={Bug} />
            <Kpi label={t('Error events')} value={n(o.events)} sub={t('Total occurrences')} icon={CircleAlert} />
          </KpiRow>
          {!installs ? (
            <Section>
              <EmptyBox icon={Users} title={t('No reports yet.')} body={t('FluxWP Panel on sites sends to this URL:')} />
              <code className="flxan-url">{d.endpoint}</code>
            </Section>
          ) : (
            <>
              <Shares title={t('Mobile app: daily active accounts')} head={[t('UTC day / platform'), t('Consenting accounts')]} total={Math.max(1, ...o.appUsage.map((x) => x.accounts))} empty={t('No eligible totals yet. Both device and site consent are needed.')} rows={o.appUsage.map((x) => ({ key: x.day + x.platform, label: x.day + ' · ' + x.platform, vals: [n(x.accounts)], n: x.accounts }))} />
              <div className="flxan-grid">
                <Shares title={t('Plugin usage')} head={[t('Package'), t('Site'), t('Share'), t('Common version')]} total={installs} rows={o.usage.map((x) => ({ key: x.slug, label: x.name, vals: [n(x.sites), share(x.sites), x.topVersion], n: x.sites }))} />
                <Shares title={t('Used together')} head={[t('Pair'), t('Site'), t('Share')]} total={installs} rows={o.pairs.map((x) => ({ key: x.aName + x.bName, label: x.aName + ' + ' + x.bName, vals: [n(x.sites), share(x.sites)], n: x.sites }))} />
                  <Shares wide title={t('Most common package sets')} head={[t('Set (excluding FluxWP Panel)'), t('Site'), t('Share')]} total={installs} rows={o.combos.map((x, i) => ({ key: String(i), label: <>{x.names.length ? x.names.join(', ') : t('FluxWP Panel only')} <small>{x.names.length}</small></>, vals: [n(x.sites), share(x.sites)], n: x.sites }))} />
                <Shares title="PHP" head={[t('Version'), t('Site'), t('Share')]} total={installs} rows={o.php.map((x) => ({ key: x.key, label: 'PHP ' + x.label, vals: [n(x.sites), share(x.sites)], n: x.sites }))} />
                <Shares title="WordPress" head={[t('Version'), t('Site'), t('Share')]} total={installs} rows={o.wp.map((x) => ({ key: x.key, label: 'WordPress ' + x.label, vals: [n(x.sites), share(x.sites)], n: x.sites }))} />
                <Shares title={t('Site language')} head={[t('Language'), t('Site'), t('Share')]} total={installs} rows={o.locales.map((x) => ({ key: x.key, label: x.label, vals: [n(x.sites), share(x.sites)], n: x.sites }))} />
                {!country && (
                  <Shares
                    title={t('Country')}
                    head={[t('Country'), t('Site'), t('Share')]}
                    total={installs}
                    rows={o.countries.map((x) => ({
                      key: x.key,
                      label: x.key !== '?' ? <><Button type="button" variant="link" size={null} className="flxan-go" onClick={() => setParam('c', x.key.toLowerCase())}>{x.label}</Button> <small>{x.key}</small></> : x.label,
                      vals: [n(x.sites), share(x.sites)],
                      n: x.sites,
                    }))}
                  />
                )}
              </div>
              <p className="flxpt-muted">{t('Country comes from the sending site\'s settings (WooCommerce store country or the Settings › General time zone). IP addresses are never looked up or stored. Click a country to filter every tab.')}</p>
            </>
          )}
        </>
      )}

      {tab === 'errors' && (
        <>
          <DataTable<ErrorRow>
            id="flxan-errors"
            label={t('Errors')}
            locale={locale}
            header={
              <div className="flxpt-row">
                <SelectField className="flxan-pick" aria-label={t('Package')} value={plugin} onValueChange={(next) => setParam('p', next)}>
                  <SelectOption value="">{t('All packages')}</SelectOption>
                  {(err.data?.flxAnalyticsTelemetryErrors.plugins ?? []).map((p) => (
                    <SelectOption key={p.value} value={p.value}>
                      {p.label}
                    </SelectOption>
                  ))}
                </SelectField>
                <SelectField className="flxan-pick" aria-label={t('Type')} value={type} onValueChange={(next) => setParam('t', next)}>
                  <SelectOption value="">{t('All types')}</SelectOption>
                  <SelectOption value="fatal">{t('Fatal only')}</SelectOption>
                  {['E_WARNING', 'E_NOTICE', 'E_DEPRECATED', 'E_USER_WARNING', 'E_USER_NOTICE', 'E_USER_DEPRECATED'].map((x) => (
                    <SelectOption key={x} value={x}>
                      {x}
                    </SelectOption>
                  ))}
                </SelectField>
                <span className="flxpt-muted is-last">{t('%s records', n(errors.length))}</span>
              </div>
            }
            rows={errors}
            rowId={(e) => e.hash}
            columns={errorColumns}
            features={['resizing', 'reordering']}
            status={err.isLoading ? <Loading /> : !errors.length ? <EmptyBox icon={CircleCheck} title={t('No errors in this range.')} /> : undefined}
          />
          {errors.length > 0 && (
            <div className="flxpt-row is-end">
              <Button variant="destructive" size="sm" type="button" onClick={() => setClearAll(true)}>
                <Trash2 aria-hidden="true" />
                {t('Clear all errors')}
              </Button>
            </div>
          )}
          <p className="flxpt-muted">{t('Server paths, domain, URLs, emails and IPs are removed from messages. The same error in the same package, version, file and line is one record; "Sites" is how many different installs saw it.')}</p>
        </>
      )}

      {tab === 'onboarding' && <Onboarding d={d} />}
      {clearAll && <ConfirmDialog icon={Trash2} text={t('Delete all error records?')} action={t('Clear all errors')} onYes={() => forget.mutate({ input: { hash: 'all' } })} onClose={() => setClearAll(false)} />}
    </Shell>
  );
}

function Onboarding({ d }: { d: T }) {
  const { t, n, pct } = useFmt();
  const O = d.onboarding;
  const runs = O.runs;
  const share = (c: number, of: number) => pct(of ? (c / of) * 100 : 0);
  if (!runs) {
    return (
      <Section>
        <EmptyBox icon={Wand} title={t('No wizard data yet.')} body={t('FluxWP Panel 1.0.11 and later sends the last step and choices when the wizard is finished or closed.')} />
      </Section>
    );
  }
  return (
    <>
      <KpiRow per={4}>
        <Kpi label={t('Wizard runs')} value={n(runs)} sub={t('Latest run per install')} icon={Users} />
        <Kpi label={t('Finished')} value={share(O.done, runs)} sub={n(O.done) + ' ' + t('sites')} icon={Target} />
        <Kpi label={t('Skipped')} value={share(O.skipped, runs)} sub={n(O.skipped) + ' ' + t('sites')} icon={LogOut} />
        <Kpi label={t('Abandoned')} value={share(O.left, runs)} sub={O.medianSeconds ? t('Median time for finishers: %s min', n(Math.max(1, Math.round(O.medianSeconds / 60)))) : t('No finisher yet')} icon={CircleAlert} />
      </KpiRow>
      <div className="flxan-grid">
        <Shares title={t('Reached each step')} head={[t('Steps'), t('Site'), t('Share')]} total={runs} rows={O.reach.map((x) => ({ key: x.step, label: x.label, vals: [n(x.count), share(x.count, runs)], n: x.count }))} />
        <Shares title={t('Where they stopped')} head={[t('Last step'), t('Site'), t('Share')]} total={runs} empty={t('Everyone finished.')} rows={O.stops.map((x) => ({ key: x.step + x.outcome, label: <>{x.label} <small>{x.outcome === 'skip' ? t('skipped') : t('closed')}</small></>, vals: [n(x.count), share(x.count, runs)], n: x.count }))} />
        <Shares wide title={t('Card choices')} head={[t('Card'), t('Picked'), t('Share'), t('Picked then removed'), t('Removed suggestion')]} total={runs} rows={[...O.cards].sort((a, b) => b.picked - a.picked).map((x) => ({ key: x.slug, label: x.name, vals: [n(x.picked), share(x.picked, runs), n(x.dropped), n(x.recOff)], n: x.picked }))} />
        <Shares title={t('Preset (finishers)')} head={[t('Choice'), t('Site'), t('Share')]} total={O.done} rows={O.presets.map((x) => ({ key: x.key, label: x.key, vals: [n(x.count), share(x.count, O.done)], n: x.count }))} />
        <Shares title={t('Colour style (finishers)')} head={[t('Choice'), t('Site'), t('Share')]} total={O.done} rows={O.styles.map((x) => ({ key: x.key, label: x.key, vals: [n(x.count), share(x.count, O.done)], n: x.count }))} />
      </div>
    </>
  );
}

export const TelemetryScreen = withAnalytics(Telemetry);
