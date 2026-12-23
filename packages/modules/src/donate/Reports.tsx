// Reports (?page=flxb-reports): pick a report, choose a period, read the totals and the table, download the CSV.
// Managers edit a report's JSON (?edit=<id>), add new ones (?new=1) and put shipped reports back.
// PHP preloads the page of the address (FLXB_Admin::preload_reports()).
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateReport, FlxDonateReportSource, FlxDonationReportDelete, FlxDonationReportSave } from '@fluxwp/graphql/operations';
import { DataTable, DatePicker, Loading, Screen } from '@fluxwp/ui';
import { Button, Field, Progress, SelectField, SelectOption, Stat, StatGroup, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { ConfirmDialog, EmptyBox, Section } from '../parts';
import { Failed, Ico, Save, useDirty, useDonate } from './shared';
import { useStartNotice } from './Partners';

type View = { page: 'reports'; id: string; period: string; from: string; to: string } | { page: 'edit'; id: string };

/** start page 'reports?id&period&from&to' or 'report-edit?id' → the view (the variables PHP preloads). */
export function reportView(page: string, query: string): View {
  const q = new URLSearchParams(query);
  if (page === 'report-edit') return { page: 'edit', id: q.get('id') ?? '' };
  return { page: 'reports', id: q.get('id') ?? '', period: q.get('period') ?? '', from: q.get('from') ?? '', to: q.get('to') ?? '' };
}

function address(v: View): string {
  const q = new URLSearchParams({ page: 'flxb-reports' });
  if (v.page === 'edit') {
    if (v.id) q.set('edit', v.id);
    else q.set('new', '1');
  } else {
    if (v.id) q.set('r', v.id);
    if (v.period) q.set('period', v.period);
    if (v.period === 'custom') {
      if (v.from) q.set('from', v.from);
      if (v.to) q.set('to', v.to);
    }
  }
  return '?' + q.toString();
}

export function Reports({ page, query, notice }: { page: string; query: string; notice: ReactNode }) {
  const host = useHost();
  useStartNotice(query);
  const [view, setView] = useState<View>(() => reportView(page, query));
  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-reports') return;
    const s = address(view);
    if (u.search !== s) history.replaceState(history.state, '', u.pathname + s);
  }, [view, host.mode]);
  return view.page === 'edit' ? <Editor key={view.id} id={view.id} go={setView} notice={notice} /> : <Report v={view} go={setView} notice={notice} />;
}

function Report({ v, go, notice }: { v: Extract<View, { page: 'reports' }>; go: (v: View) => void; notice: ReactNode }) {
  const host = useHost();
  const { t } = useDonate();
  const q = useFlxQuery(FlxDonateReport, { id: v.id, period: v.period, from: v.from, to: v.to }, { placeholderData: keepPreviousData });
  const r = q.data?.flxDonationReport;
  const [period, setPeriod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  useEffect(() => {
    if (!r) return;
    setPeriod(r.period);
    setFrom(r.from);
    setTo(r.to);
  }, [r?.id, r?.period, r?.from, r?.to]); // eslint-disable-line react-hooks/exhaustive-deps

  const actions =
    r?.canManage ? (
      <>
        <Button variant="outline" type="button" onClick={() => go({ page: 'edit', id: '' })}>
          <Ico name="plus" size={15} /> {t('New report')}
        </Button>
        {r.id ? (
          <Button variant="outline" type="button" onClick={() => go({ page: 'edit', id: r.id })}>
            {t('Edit JSON')}
          </Button>
        ) : null}
      </>
    ) : null;
  const show = (e: FormEvent) => {
    e.preventDefault();
    go(period === 'custom' ? { ...v, id: r?.id ?? v.id, period, from, to } : { ...v, id: r?.id ?? v.id, period, from: '', to: '' });
  };
  const firstNum = r?.columns.findIndex((c) => c.num) ?? -1;
  let body: ReactNode;
  if (!r) body = q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />;
  else if (!r.id)
    body = (
      <Section>
        <EmptyBox title={t('No reports')} />
      </Section>
    );
  else
    body = (
      <div className="flxpt-stack">
        <nav className="flxpt-row" aria-label={t('Reports')}>
          {r.reports.map((x) => (
            <Button variant={x.value === r.id ? 'default' : 'outline'} size="sm" key={x.value} type="button" aria-pressed={x.value === r.id} onClick={() => go({ page: 'reports', id: x.value, period: '', from: '', to: '' })}>
              {x.label}
            </Button>
          ))}
        </nav>
        <form className="flxpt-row flxdn-dates" onSubmit={show}>
          <SelectField value={period} onValueChange={setPeriod} aria-label={t('Period')}>
            {r.periods.map((p) => (
              <SelectOption key={p.value} value={p.value}>
                {p.label}
              </SelectOption>
            ))}
          </SelectField>
          <label>
            {t('From')}
            <DatePicker
              value={from}
              onChange={(x: string) => {
                setFrom(x);
                setPeriod('custom');
              }}
              aria-label={t('From')}
            />
          </label>
          <label>
            {t('To')}
            <DatePicker
              value={to}
              onChange={(x: string) => {
                setTo(x);
                setPeriod('custom');
              }}
              aria-label={t('To')}
            />
          </label>
          <Button type="submit">{t('Show')}</Button>
          <Button variant="outline" asChild className="is-last">
            <a href={r.csvUrl}>
              <Ico name="download" />
              {t('CSV')}
            </a>
          </Button>
        </form>
        {r.description ? <p className="flxpt-muted">{r.description}</p> : null}
        {r.kpis.length ? (
          <StatGroup>
            {r.kpis.map((k) => (
              <Stat key={k.label} label={k.label} value={k.value} note={k.sub} />
            ))}
          </StatGroup>
        ) : null}
        <DataTable
          key={r.id}
          id={'flxb-report-' + r.id}
          label={r.reports.find((x) => x.value === r.id)?.label ?? t('Reports')}
          rows={r.rows}
          rowId={(row) => String(r.rows.indexOf(row))}
          busy={q.isFetching}
          columns={r.columns.map((c, j) => ({
            id: 'c' + j,
            label: c.label,
            ...(c.num ? { className: 'flxpt-num' } : {}),
            render: (row: (typeof r.rows)[number]) => (
              <span className="flxpt-cell">
                {row.cells[j]}
                {row.bar > 0 && j === firstNum ? <Progress value={row.bar} aria-label={c.label} className="flxdn-rbar" /> : null}
              </span>
            ),
          }))}
          status={!r.rows.length ? <EmptyBox title={t('Nothing in this period')} /> : undefined}
        />
        {r.note ? <p className="flxpt-muted">{r.note}</p> : null}
      </div>
    );
  return (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Reports')} subtitle={t('Counts and totals grouped the way each report says. Reports are JSON and can be edited.')} actions={actions} notice={notice}>
      {body}
    </Screen>
  );
}

function Editor({ id, go, notice }: { id: string; go: (v: View) => void; notice: ReactNode }) {
  const host = useHost();
  const { t, told, open } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxDonateReportSource, { id });
  const s = q.data?.flxDonationReportSource;
  const [json, setJson] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  const text = json ?? s?.json ?? '';
  const reload = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateReport) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateReportSource) });
  };
  const fail = (e: Error) => told({ kind: 'error', text: e.message || t('The action could not be completed.') });
  const save = useFlxMutation(FlxDonationReportSave, {
    onSuccess: (r) => {
      const res = r.flxDonationReportSave;
      const err = res?.errors?.[0]?.message;
      if (err || !res?.id) {
        told({ kind: 'error', text: err || t('The action could not be completed.') });
        return;
      }
      told({ kind: 'ok', text: res.message || t('Saved.') });
      saved();
      reload();
      go({ page: 'reports', id: res.id, period: '', from: '', to: '' });
    },
    onError: fail,
  });
  const del = useFlxMutation(FlxDonationReportDelete, {
    onSuccess: (r) => {
      setAsk(false);
      told({ kind: 'ok', text: r.flxDonationReportDelete?.message || t('Saved.') });
      reload();
      go({ page: 'reports', id, period: '', from: '', to: '' });
    },
    onError: fail,
  });
  const [dirty, saved] = useDirty(json !== null && json !== s?.json);
  const report: View = { page: 'reports', id, period: '', from: '', to: '' };
  // An unsaved text goes through the address, so that the browser asks before it is left.
  const back = { label: t('Reports'), onClick: () => (dirty && host.mode === 'wp' ? open(location.pathname + address(report)) : go(report)) };
  if (!s) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Reports')} backButton={back} notice={notice}>
        {q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  const busy = save.isPending || del.isPending;
  return (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={s.title || t('New report')} backButton={back} notice={notice}>
      <div className="flxdn-grid is-wide">
        <Section>
          <form
            className="flxpt-stack"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate({ input: { json: text, old: s.id } });
            }}
          >
            <Field label={t('Report (JSON)')}>
              <Textarea rows={22} className="flxdn-code" spellCheck={false} value={text} onChange={(e) => setJson(e.target.value)} />
            </Field>
            <Save label={t('Save')} busy={busy} dirty={dirty}>
              {s.edited ? (
                <Button variant="destructive" type="button" disabled={busy} onClick={() => setAsk(true)}>
                  {s.builtin ? t('Put back the original') : t('Delete')}
                </Button>
              ) : null}
            </Save>
          </form>
        </Section>
        <Section title={t('What you can use')}>
          {s.help.map((h) => (
            <div key={h.source}>
              <h3 className="flxpt-head">
                <code>"source": "{h.source}"</code> {h.label}
              </h3>
              <p className="flxpt-muted">
                <b>group</b> {h.group.join(', ')}
              </p>
              <p className="flxpt-muted">
                <b>metrics</b> {h.metrics.join(', ')}
              </p>
            </div>
          ))}
          <p className="flxpt-muted">
            <b>filter</b> <code>paid</code>, <code>type_slugs</code>, <code>type_ids</code>, <code>status</code>, <code>currency</code>, <code>partner_ids</code>, <code>source_ids</code>, <code>tracked</code>
          </p>
          <p className="flxpt-muted">
            <b>period</b> {s.periods} · <b>date</b> created, done, target · <b>sort</b> "-amount" · <b>chart</b> "bar" · <b>limit</b>
          </p>
          <p className="flxpt-muted">{t('Titles can be one text or {"tr": "...", "en": "..."}.')}</p>
        </Section>
      </div>
      {ask ? (
        <ConfirmDialog
          title={s.builtin ? t('Put back the original') : t('Delete')}
          text={t('Are you sure?')}
          cancel={t('Close')}
          action={s.builtin ? t('Put back the original') : t('Delete')}
          busy={busy}
          onConfirm={() => del.mutate({ input: { id: s.id } })}
          onClose={() => setAsk(false)}
        />
      ) : null}
    </Screen>
  );
}
