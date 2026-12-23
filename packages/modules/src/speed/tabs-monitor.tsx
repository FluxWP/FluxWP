// Performance › Summary, Records and one record. Reads flxSpeedLive / Hints / Summary / Records / Record.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxSpeedLive, FlxSpeedProfile, FlxSpeedRecord, FlxSpeedRecords, FlxSpeedRecordsClear, FlxSpeedSummary } from '@fluxwp/graphql/operations';
import type { FlxSpeedSummaryQuery } from '@fluxwp/graphql/types';
import { DataTable, Empty, ListFilters, Loading, listPerPage, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, Field, Input, Label, Progress, Segmented, SelectField, SelectOption, Stat, StatGroup, type BadgeProps } from '@fluxwp/ui/reui';
import { Ask, DataList, Failed, Note, Section, emptyFilter, errorText, fmtKb, fmtMs, num, statTone, useSpeed, useT, type RecordFilter, type RecordRow, type Tr } from './ui';

const periods = (t: (s: string) => string): [number, string][] => [
  [1, t('Last hour')],
  [24, t('Last 24 hours')],
  [168, t('Last 7 days')],
];

/** Live server cards; refreshed every 15 seconds while the screen is open. */
export function LiveCards({ note = true }: { note?: boolean }) {
  const { t } = useT();
  const q = useFlxQuery(FlxSpeedLive, {}, { refetchInterval: 15_000, refetchIntervalInBackground: false });
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const l = q.data.flxSpeedLive;
  return (
    <>
      <StatGroup>
        {l.meters.map((m) => {
          const tone = m.pct === null ? 'default' : m.pct >= 90 ? 'danger' : m.pct >= 70 ? 'warning' : 'default';
          return (
            <Stat
              key={m.key}
              label={m.label}
              value={m.text}
              tone={tone}
              note={
                <>
                  {m.pct !== null && <Progress value={m.pct} tone={tone} className="flxpf-meter" aria-label={m.label} />}
                  {m.sub}
                </>
              }
            />
          );
        })}
      </StatGroup>
      {note && <p className="flxpf-desc">{l.note}</p>}
    </>
  );
}

const FLAG_TONE: Record<string, BadgeProps['variant']> = {
  fatal: 'destructive-light',
  error: 'destructive-light',
  '5xx': 'destructive-light',
  db_error: 'destructive-light',
  log_error: 'destructive-light',
  http_fail: 'destructive-light',
  slow: 'warning-light',
  slow_query: 'warning-light',
  profile: 'primary-light',
};

function FlagBadges({ flags }: { flags: { key: string; label: string }[] }) {
  return (
    <span className="flxpf-flags">
      {flags.map((f) => (
        <Badge key={f.key} variant={FLAG_TONE[f.key] ?? 'secondary'}>
          {f.label}
        </Badge>
      ))}
    </span>
  );
}

export function SummaryTab() {
  const { t } = useT();
  const { hours } = useSpeed();
  const q = useFlxQuery(FlxSpeedSummary, { hours });
  return (
    <>
      <LiveCards />
      {q.isLoading && <Loading />}
      {q.isError && <Failed error={q.error} />}
      {q.data && <SummaryBody data={q.data} />}
    </>
  );
}

function SummaryBody({ data }: { data: FlxSpeedSummaryQuery }) {
  const { t, lang: lg } = useT();
  const { go, hours, setHours } = useSpeed();
  const s = data.flxSpeedSummary;
  const hints = data.flxSpeedHints;
  const order = ['fatal', 'error', '5xx', 'slow', 'slow_query', 'http_fail'];
  const flags = order.map((k) => s.flags.find((f) => f.key === k)).filter((f): f is NonNullable<typeof f> => !!f && f.count > 0);
  return (
    <>
      {hints.length > 0 && (
        <Section title={t('Suggestions')}>
          <ul className="flxpf-hints">
            {hints.map((h, i) => (
              <li key={i} data-status={h.status.toLowerCase()}>
                <strong>{h.label}:</strong> {h.message} {h.actionUrl && <a href={h.actionUrl}>{h.actionLabel}</a>}
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Segmented className="flxpf-period" aria-label={t('Period')} value={String(hours)} onValueChange={(v) => setHours(Number(v))} options={periods(t).map(([h, label]) => ({ value: String(h), label }))} />
      <StatGroup>
        <Stat label={t('Recorded requests')} value={num(s.recorded, lg)} />
        <Stat label={t('Average time')} value={fmtMs(s.msAvg, lg)} />
        <Stat label="p95" value={fmtMs(s.msP95, lg)} />
        <Stat label={t('Longest')} value={fmtMs(s.msMax, lg)} />
        {flags.map((f) => (
          <Stat key={f.key} label={f.label} value={num(f.count, lg)} tone={statTone(f.tone)} onClick={() => go('records', { filter: { flag: f.key, hours: String(hours) } })} />
        ))}
      </StatGroup>
      <p className="flxpf-desc">{t('Times are calculated from recorded requests: sampled requests plus slow/failing ones, so the average may look higher than the real average.')}</p>

      <Section title={t('By request type')}>
        <p className="flxpf-desc">
          {t(
            'The time visitors wait is the "Front end" row. Cron, Ajax and REST are mostly background work (backup step, scheduled task, Heartbeat); when they take long they do not slow pages directly, but they keep the server busy.',
          )}
        </p>
        <DataList
          label={t('By request type')}
          numeric={[1, 2, 3, 4, 5]}
          head={[t('Type'), t('Request'), t('Average'), 'p50', 'p95', t('Longest')]}
          empty={t('No records.')}
          rows={s.byType.map((r) => [r.label, num(r.count, lg), fmtMs(r.msAvg, lg), fmtMs(r.msP50, lg), fmtMs(r.msP95, lg), fmtMs(r.msMax, lg)])}
        />
      </Section>

      <Section title={t('Slowest URLs')}>
        <DataList
          label={t('Slowest URLs')}
          numeric={[1, 2, 3, 4]}
          head={[t('URL'), t('Request'), t('Average'), t('Longest'), t('Errors')]}
          empty={t('No records.')}
          rows={s.slowestUrls.map((u) => [
            <Button type="button" variant="link" size={null} className="flxpf-url" onClick={() => go('records', { filter: { q: u.url, slow: true } })}>
              {u.url}
            </Button>,
            num(u.count, lg),
            fmtMs(u.msAvg, lg),
            fmtMs(u.msMax, lg),
            num(u.errors, lg),
          ])}
        />
      </Section>

      <Section title={t('Query time by component (per request)')}>
        <DataList
          label={t('Query time by component (per request)')}
          numeric={[1, 2, 3]}
          head={[t('Component'), t('Request'), t('Queries'), t('Per request')]}
          empty={t('No records.')}
          rows={s.components.map((c) => [c.component, num(c.requests, lg), num(c.queries, lg), fmtMs(c.msPerRequest, lg)])}
        />
      </Section>

      <Section title={t('Slow and failed queries')}>
        <DataList
          label={t('Slow and failed queries')}
          numeric={[2, 3, 4]}
          head={['SQL', t('Component'), t('Count'), t('Average'), t('Longest')]}
          empty={t('No records.')}
          rows={s.slowQueries.map((x) => [
            <>
              <code>{x.sql}</code>
              {x.error && <div className="flxpf-bad">{x.error}</div>} <RecordLink id={x.lastId} />
            </>,
            x.component,
            num(x.count, lg),
            fmtMs(x.msAvg, lg),
            fmtMs(x.msMax, lg),
          ])}
        />
      </Section>

      <Section title={t('PHP errors')}>
        <DataList
          label={t('PHP errors')}
          numeric={[3]}
          head={[t('Level'), t('Message'), t('Component'), t('Request')]}
          empty={t('No records.')}
          rows={s.phpErrors.map((e) => [
            e.level,
            <>
              {e.message}
              <br />
              <code>{e.file}</code> <RecordLink id={e.lastId} />
            </>,
            e.component,
            num(e.requests, lg),
          ])}
        />
      </Section>

      <Section title={t('HTTP API calls')}>
        <DataList
          label={t('HTTP API calls')}
          numeric={[2, 3, 4]}
          head={[t('Endpoint'), t('Component'), t('Count'), t('Failed'), t('Average'), t('Last error')]}
          empty={t('No records.')}
          rows={s.httpCalls.map((h) => [<code>{h.endpoint}</code>, h.component, num(h.count, lg), num(h.failed, lg), fmtMs(h.msAvg, lg), h.lastError])}
        />
      </Section>
    </>
  );
}

/** "#12": opens the record a row was last seen in. */
function RecordLink({ id }: { id: number }) {
  const { go } = useSpeed();
  return (
    <Button type="button" variant="link" size={null} onClick={() => go('records', { id })}>
      #{id}
    </Button>
  );
}

const TABLE_ID = 'flxpf-records';
const PAGE = 30;

function recordColumns(t: Tr, lang: string, open: (id: number) => void): DataTableColumn<RecordRow>[] {
  return [
    {
      id: 'url',
      label: t('URL'),
      minPreset: 'simple',
      className: 'flxpf-urlcell',
      render: (r) => (
        <div>
          <Button type="button" variant="link" size={null} className="flxpf-url" onClick={() => open(r.databaseId)}>
            <span>
              <code>{r.method}</code> {r.url}
            </span>
          </Button>{' '}
          <Badge variant="outline">{r.typeLabel || r.type}</Badge>
        </div>
      ),
    },
    { id: 'at', label: t('Time'), minPreset: 'simple', className: 'flxpf-nowrap', render: (r) => r.at.short },
    { id: 'status', label: t('Status'), minPreset: 'simple', className: 'flxpf-num', render: (r) => r.status },
    { id: 'ms', label: t('Time'), minPreset: 'simple', className: 'flxpf-num', render: (r) => fmtMs(r.ms, lang) },
    { id: 'memory', label: t('Memory'), className: 'flxpf-num', render: (r) => fmtKb(r.memKb, lang) },
    { id: 'queries', label: t('Queries'), className: 'flxpf-num', render: (r) => num(r.queries, lang) },
    { id: 'http', label: 'HTTP', className: 'flxpf-num', render: (r) => num(r.http, lang) },
    { id: 'errors', label: t('Errors'), className: 'flxpf-num', render: (r) => num(r.errors, lang) },
    { id: 'flags', label: t('Flags'), minPreset: 'simple', render: (r) => <FlagBadges flags={r.flags} /> },
  ];
}
const isBad = (r: RecordRow): boolean => r.flags.some((f) => ['fatal', 'error', '5xx'].includes(f.key));

export function RecordsTab({ filter, setFilter }: { filter: RecordFilter; setFilter: (f: RecordFilter) => void }) {
  const { t, lang } = useT();
  const { config, go, notify } = useSpeed();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [term, setTerm] = useState(filter.q);
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(() => listPerPage(TABLE_ID, PAGE));
  const [profileUrl, setProfileUrl] = useState('');
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    setTerm(filter.q);
    setPage(1);
  }, [filter]);

  const vars = {
    first: per,
    after: page > 1 ? btoa('flxo:' + ((page - 1) * per - 1)) : null,
    hours: filter.hours ? Number(filter.hours) : null,
    flag: filter.flag || null,
    type: filter.type || null,
    q: filter.q || null,
    slow: filter.slow,
  };
  const q = useFlxQuery(FlxSpeedRecords, vars, { placeholderData: (old) => old });
  const clear = useFlxMutation(FlxSpeedRecordsClear, {
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxSpeedRecords) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxSpeedSummary) });
      notify('success', t('All records deleted.'));
    },
    onError: (e) => notify('error', errorText(e, t('The action could not be completed.'))),
  });
  const profile = useFlxMutation(FlxSpeedProfile, {
    onSuccess: (r) => {
      const p = r.flxSpeedProfile;
      if (p?.errors.length) return notify('error', p.errors.map((e) => e.message).join(' '));
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxSpeedRecords) });
      if (p?.recordId) go('records', { id: p.recordId });
    },
    onError: (e) => notify('error', errorText(e, t('The action could not be completed.'))),
  });
  const columns = useMemo(() => recordColumns(t, lang, (id) => go('records', { id })), [t, lang, go]);

  const submitProfile = (e: FormEvent) => {
    e.preventDefault();
    profile.mutate({ input: { url: profileUrl } });
  };
  const conn = q.data?.flxSpeedRecords;
  const total = conn?.totalCount ?? 0;
  const set = (patch: Partial<RecordFilter>) => setFilter({ ...filter, ...patch });
  const inPanel = [filter.flag, filter.type, filter.slow].filter(Boolean).length;

  return (
    <>
      {!config.recording && <Note tone="warning">{t('Recording is off: only the live panel works.')}</Note>}
      <form className="flxpf-profile" onSubmit={submitProfile}>
        <Field label={t('URL to profile')} help={t('"Profile page" opens the URL as a visitor (bypassing cache) and records it in full detail.')}>
          <Input type="text" value={profileUrl} onChange={(e) => setProfileUrl(e.currentTarget.value)} placeholder="/donate/" />
        </Field>
        <Button type="submit" disabled={profile.isPending}>
          {t('Profile page')}
        </Button>
      </form>
      <DataTable<RecordRow>
        id={TABLE_ID}
        label={t('Records')}
        locale={lang}
        rows={conn?.nodes ?? []}
        rowId={(r) => String(r.databaseId)}
        rowClassName={(r) => (isBad(r) ? 'flxpf-badrow' : '')}
        columns={columns}
        searchActive={filter.q !== ''}
        filtersActive={inPanel > 0 || filter.hours !== ''}
        busy={q.isFetching}
        status={q.isLoading ? <Loading /> : q.isError ? <Failed error={q.error} /> : total === 0 ? <Empty title={t('No records yet. Slow or failing requests and sampled requests appear here.')} /> : undefined}
        pagination={{
          total,
          page,
          per,
          onPage: setPage,
          onPer: (n) => {
            setPer(n);
            setPage(1);
          },
        }}
        toolbar={({ search, filters }) => (
          <ListFilters
            id={TABLE_ID}
            locale={lang}
            active={inPanel}
            onClear={inPanel ? () => set({ flag: emptyFilter.flag, type: emptyFilter.type, slow: emptyFilter.slow }) : undefined}
            search={
              search && {
                label: t('Search URL'),
                value: term,
                onChange: setTerm,
                onSubmit: () => set({ q: term.trim() }),
                ...(filter.q ? { onClear: () => set({ q: '' }) } : {}),
              }
            }
            chips={
              filters && (
                <Segmented
                  aria-label={t('Period')}
                  value={filter.hours}
                  onValueChange={(hours) => set({ hours })}
                  options={[{ value: '', label: t('All time') }, ...periods(t).map(([h, label]) => ({ value: String(h), label }))]}
                />
              )
            }
          >
            {filters && (
              <>
                <Label>
                  {t('Flags')}
                  <SelectField aria-label={t('Flags')} value={filter.flag} onValueChange={(flag) => set({ flag })}>
                    <SelectOption value="">{t('All flags')}</SelectOption>
                    {config.flags.map((f) => (
                      <SelectOption key={f.key} value={f.key}>
                        {f.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
                <Label>
                  {t('Type')}
                  <SelectField aria-label={t('Type')} value={filter.type} onValueChange={(type) => set({ type })}>
                    <SelectOption value="">{t('All types')}</SelectOption>
                    {config.types.map((f) => (
                      <SelectOption key={f.key} value={f.key}>
                        {f.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
                <Label>
                  {t('Order')}
                  <SelectField aria-label={t('Order')} value={filter.slow ? 'slow' : 'new'} onValueChange={(v) => set({ slow: v === 'slow' })}>
                    <SelectOption value="new">{t('Newest')}</SelectOption>
                    <SelectOption value="slow">{t('Slowest')}</SelectOption>
                  </SelectField>
                </Label>
              </>
            )}
          </ListFilters>
        )}
      />
      {config.canManage && total > 0 && (
        <Button type="button" variant="destructive" size="sm" className="flxpf-clear" disabled={clear.isPending} onClick={() => setConfirm(true)}>
          {t('Delete all records')}
        </Button>
      )}
      {confirm && <Ask danger title={t('Delete all records')} text={t('Delete all records?')} action={t('Delete all records')} onClose={() => setConfirm(false)} onYes={() => clear.mutate({})} />}
    </>
  );
}

/** One record: the shared request panel (assets/panel.js) draws it, the same script the bottom panel uses. */
export function RecordDetail({ id }: { id: number }) {
  const { t } = useT();
  const q = useFlxQuery(FlxSpeedRecord, { id });
  const rootRef = useRef<HTMLDivElement>(null);
  const d = q.data?.flxSpeedRecord ?? null;

  useEffect(() => {
    const host = rootRef.current;
    if (!host || !d) return undefined;
    const nodes: HTMLElement[] = [];
    const json = (key: string, value: unknown) => {
      const s = document.createElement('script');
      s.type = 'application/json';
      s.id = key;
      s.textContent = JSON.stringify(value).replace(/</g, '\\u003c');
      host.appendChild(s);
      nodes.push(s);
    };
    json('flxp-data', d.data);
    json('flxp-cfg', { mode: 'embed', slowQ: d.panel.slowQueryMs, slowMs: d.panel.slowMs, labels: d.labels });
    json('flxp-i18n', d.panel.strings);
    if (!document.getElementById('flxp-css')) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.id = 'flxp-css';
      l.href = d.panel.styleUrl;
      document.head.appendChild(l);
    }
    const s = document.createElement('script');
    s.src = d.panel.scriptUrl;
    host.appendChild(s);
    nodes.push(s);
    return () => {
      nodes.forEach((n) => n.remove());
      const root = document.getElementById('flxp-panel');
      if (root) {
        root.innerHTML = '';
        root.hidden = true;
        root.className = 'flxp';
      }
    };
  }, [d]);

  return (
    <>
      {q.isLoading && <Loading />}
      {q.isError && <Failed error={q.error} />}
      {q.data && !d && <Note tone="destructive">{t('Record not found.')}</Note>}
      {d && (
        <>
          <p className="flxpf-head">
            <strong>#{d.record.databaseId}</strong> · {d.record.at.date} {d.record.at.short.split(' ')[1]} · <FlagBadges flags={d.record.flags} />
          </p>
          <div ref={rootRef}>
            <div id="flxp-panel" className="flxp" hidden />
          </div>
        </>
      )}
    </>
  );
}
