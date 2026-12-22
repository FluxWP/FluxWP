// Flux AI › Logs: every model request and tool call, filters, paging and the masked content.
import { useMemo, useState } from 'react';
import { FlxAiLogBody, FlxAiLogs } from '@fluxwp/graphql/operations';
import type { FlxAiLogKind, FlxAiLogsQuery } from '@fluxwp/graphql/types';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { Check, DataTable, ListFilters, Loading, listPerPage, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, Label, Segmented, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { AiDialog, Failed, useAi, type AiT } from './common';

type Row = FlxAiLogsQuery['flxAiLogs']['nodes'][number];

const TABLE_ID = 'flxai-logs';
const DAYS = [1, 7, 30, 90, 365];
const DEFAULT_DAYS = 7;

function logColumns({ t, num, usd, ms }: AiT, open: (id: number) => void): DataTableColumn<Row>[] {
  return [
    { id: 'time', label: t('Time'), locked: true, minPreset: 'simple', className: 'flxai-nowrap', render: (r) => r.time.label },
    { id: 'where', label: t('Where'), minPreset: 'simple', render: (r) => [r.sourceLabel, r.purposeLabel].filter(Boolean).join(' · ') + (r.chatId ? ' #' + r.chatId : '') },
    { id: 'who', label: t('Who'), render: (r) => (r.userId ? r.userName : t('System')) },
    {
      id: 'model',
      label: t('Model / tool'),
      minPreset: 'simple',
      render: (r) => (
        <div className="flxai-cell">
          {r.kind === 'TOOL' ? (
            <span>
              <Badge variant="secondary">{t('tool')}</Badge> {r.tool}
            </span>
          ) : (
            r.modelLabel
          )}
          {!r.ok && <small className="flxai-err">{r.errorLabel}</small>}
        </div>
      ),
    },
    { id: 'input', label: t('Input'), className: 'flxai-num', render: (r) => num(r.inTokens) },
    { id: 'output', label: t('Output'), className: 'flxai-num', render: (r) => num(r.outTokens) },
    { id: 'cache', label: t('Cache'), className: 'flxai-num', render: (r) => (r.cacheRead || r.cacheWrite ? `${num(r.cacheRead)} / ${num(r.cacheWrite)}` : '—') },
    { id: 'duration', label: t('Duration'), className: 'flxai-num', render: (r) => ms(r.ms) },
    { id: 'cost', label: t('Cost'), minPreset: 'simple', className: 'flxai-num', render: (r) => (r.kind === 'TOOL' ? '—' : usd(r.cost, 5) + (r.estimated ? ' ~' : '')) },
    {
      id: 'content',
      label: t('Content'),
      render: (r) =>
        r.hasBody ? (
          <Button type="button" variant="outline" size="xs" onClick={() => open(r.databaseId)}>
            {t('Content')}
          </Button>
        ) : (
          '—'
        ),
    },
  ];
}

export function Logs() {
  const ai = useAi();
  const { t, lang } = ai;
  const [link] = useState(() => new URLSearchParams(window.location.search)); // "Logs" of a system: &days=30&source=…
  const [days, setDays] = useState(() => (DAYS.includes(Number(link.get('days'))) ? Number(link.get('days')) : DEFAULT_DAYS));
  const [kind, setKind] = useState<FlxAiLogKind | ''>('');
  const [source, setSource] = useState(() => link.get('source') ?? '');
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(() => listPerPage(TABLE_ID, 50));
  const [body, setBody] = useState<number | null>(null);
  const after = page > 1 ? btoa('flxo:' + ((page - 1) * per - 1)) : null;
  const q = useFlxQuery(FlxAiLogs, { first: per, after, days, kind: kind || null, source: source || null, errorsOnly }, { placeholderData: (p) => p });
  const columns = useMemo(() => logColumns(ai, setBody), [t, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const active = [kind, source, errorsOnly].filter(Boolean).length;

  return (
    <>
      <DataTable<Row>
        id={TABLE_ID}
        label={t('Logs')}
        locale={lang}
        rows={q.data?.flxAiLogs.nodes ?? []}
        rowId={(r) => String(r.databaseId)}
        columns={columns}
        filtersActive={active > 0 || days !== DEFAULT_DAYS}
        busy={q.isFetching}
        status={q.isLoading ? <Loading /> : q.isError ? <Failed error={q.error} /> : q.data?.flxAiLogs.nodes.length === 0 ? <p className="flxai-empty">{t('No records.')}</p> : undefined}
        pagination={{
          total: q.data?.flxAiLogs.totalCount ?? 0,
          page,
          per,
          onPage: setPage,
          onPer: (n) => {
            setPer(n);
            setPage(1);
          },
        }}
        toolbar={({ filters }) => (
          <ListFilters
            id={TABLE_ID}
            locale={lang}
            search={false}
            active={active}
            onClear={
              active
                ? () => {
                    setKind('');
                    setSource('');
                    setErrorsOnly(false);
                    setPage(1);
                  }
                : undefined
            }
            chips={
              filters && (
                <Segmented
                  value={String(days)}
                  onValueChange={(v) => {
                    setDays(Number(v));
                    setPage(1);
                  }}
                  options={DAYS.map((d) => ({ value: String(d), label: d === 1 ? t('24 hours') : t('%d days', d) }))}
                  aria-label={t('Period')}
                />
              )
            }
            options={
              filters && (
                <Check
                  checked={errorsOnly}
                  onChange={(v) => {
                    setErrorsOnly(v);
                    setPage(1);
                  }}
                >
                  {t('Errors only')}
                </Check>
              )
            }
          >
            {filters && (
              <>
                <Label>
                  {t('Kind')}
                  <SelectField
                    value={kind}
                    onValueChange={(v) => {
                      setKind(v as FlxAiLogKind | '');
                      setPage(1);
                    }}
                    aria-label={t('Kind')}
                  >
                    <SelectOption value="">{t('All')}</SelectOption>
                    <SelectOption value="MODEL">{t('Model requests')}</SelectOption>
                    <SelectOption value="TOOL">{t('Tool calls')}</SelectOption>
                  </SelectField>
                </Label>
                <Label>
                  {t('Source')}
                  <SelectField
                    value={source}
                    onValueChange={(v) => {
                      setSource(v);
                      setPage(1);
                    }}
                    aria-label={t('Source')}
                  >
                    <SelectOption value="">{t('All systems')}</SelectOption>
                    {(q.data?.flxAiLogSources ?? []).map((s) => (
                      <SelectOption key={s.id} value={s.id}>
                        {s.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
              </>
            )}
          </ListFilters>
        )}
      />
      <p className="flxai-note">{t('Cache column: tokens read / written. "~" is estimated from the price list. Content: last outgoing messages and the incoming reply, shortened; e-mail, phone, IBAN and keys are masked.')}</p>
      {body !== null && <LogContent id={body} onClose={() => setBody(null)} />}
    </>
  );
}

function LogContent({ id, onClose }: { id: number; onClose: () => void }) {
  const { t } = useAi();
  const q = useFlxQuery(FlxAiLogBody, { id });
  const b = q.data?.flxAiLogBody;
  return (
    <AiDialog title={t('Content')} onClose={onClose} className="flxai-dialog is-wide">
      {q.isLoading && <Loading />}
      {q.isError && <Failed error={q.error} />}
      {b && (
        <div className="flxai-stack">
          {b.request.map((m, i) => (
            <div key={i}>
              <strong>{m.role}</strong>
              <pre className="flxai-pre">{m.text}</pre>
            </div>
          ))}
          {b.reply && (
            <div>
              <strong>{t('Reply')}</strong>
              <pre className="flxai-pre">{b.reply}</pre>
            </div>
          )}
          {b.toolCalls && (
            <div>
              <strong>{t('Tool calls')}</strong>
              <pre className="flxai-pre">{b.toolCalls}</pre>
            </div>
          )}
          {b.error && <pre className="flxai-pre flxai-err">{b.error}</pre>}
        </div>
      )}
    </AiDialog>
  );
}
