// Log: every message sent from the site. The list with search, status and channel, and the row dialog with the
// details and the stored body.
import { useEffect, useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { ScrollText } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxMailLog, FlxMailLogs } from '@fluxwp/graphql/operations';
import type { FlxMailLogsQuery } from '@fluxwp/graphql/types';
import { DataTable, ListFilters, listPerPage, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { EmptyBox, FormDialog, StatusBadge, useTyped, type Tone } from '../parts';
import { cursorAt, LoadError, useMail } from './common';

type Row = FlxMailLogsQuery['flxMailLogs']['nodes'][number];
const LIST = 'flxi-log';

export function LogsPage({ initialStatus = '', initialTemplate = '', initialCampaign = '', initialSearch = '' }: { initialStatus?: string; initialTemplate?: string; initialCampaign?: string; initialSearch?: string }) {
  const { t, lang } = useMail();
  const [page, setPage] = useState(1);
  const [typed, setTyped, q, find] = useTyped(initialSearch, () => setPage(1));
  const [status, setStatus] = useState(initialStatus);
  const [channel, setChannel] = useState('');
  const [template, setTemplate] = useState(initialTemplate);
  const [campaign, setCampaign] = useState(initialCampaign);
  const [per, setPer] = useState(() => Math.min(50, listPerPage(LIST, 20)));
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => setStatus(initialStatus), [initialStatus]);
  useEffect(() => setTemplate(initialTemplate), [initialTemplate]);
  useEffect(() => setCampaign(initialCampaign), [initialCampaign]);
  useEffect(() => find(initialSearch), [initialSearch]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPage(1), [status, channel, template, campaign, per]);

  const list = useFlxQuery(
    FlxMailLogs,
    {
      first: per,
      after: cursorAt((page - 1) * per),
      search: q || undefined,
      status: status || undefined,
      channel: channel || undefined,
      template: template || undefined,
      campaign: campaign ? Number(campaign) : undefined,
    },
    { placeholderData: keepPreviousData },
  );
  const rows = list.data?.flxMailLogs.nodes ?? [];
  const total = list.data?.flxMailLogs.totalCount ?? 0;
  const filtered = Boolean(status || channel || template || campaign);

  const columns: DataTableColumn<Row>[] = [
    {
      id: 'subject',
      label: t('Subject / email'),
      className: 'flxpt-block',
      render: (r) => (
        <span className="flxpt-cell">
          <Button type="button" variant="link" size={null} className="flxpt-link flxmail-open" aria-haspopup="dialog" onClick={() => setOpen(r.databaseId)}>
            {r.subject || '—'}
          </Button>
          <small>{r.templateLabel}</small>
        </span>
      ),
    },
    { id: 'recipient', label: t('Recipient'), minPreset: 'simple', className: 'flxmail-break', render: (r) => <bdi>{r.recipient}</bdi> },
    {
      id: 'status',
      label: t('Status'),
      minPreset: 'simple',
      className: 'flxmail-break',
      render: (r) => (
        <span className="flxpt-cell">
          <StatusBadge tone={toneOf(r.status)}>{statusLabel(r.status, t)}</StatusBadge>
          {r.error ? <small className="flxmail-bad">{r.error.slice(0, 160)}</small> : null}
        </span>
      ),
    },
    { id: 'channel', label: t('Channel'), render: (r) => r.channelLabel },
    { id: 'time', label: t('Time'), minPreset: 'simple', className: 'flxpt-nowrap', render: (r) => r.createdAt?.short ?? '' },
  ];

  return (
    <>
      <DataTable<Row>
        id={LIST}
        label={t('Log')}
        locale={lang}
        rows={rows}
        rowId={(r) => String(r.databaseId)}
        columns={columns}
        features={['search', 'filters', 'pagination', 'resizing', 'reordering']}
        busy={list.isFetching}
        rowClassName={() => 'flxmail-clickable'}
        searchActive={q !== ''}
        filtersActive={filtered}
        toolbar={(visible) => (
          <ListFilters
            id={LIST}
            locale={lang}
            search={visible.search && { label: t('Recipient or subject'), value: typed, onChange: setTyped, onSubmit: () => find(), ...(typed ? { onClear: () => find('') } : {}) }}
            chips={
              visible.filters && (
                <div className="flxmail-filters">
                  <SelectField aria-label={t('Status')} value={status} onValueChange={setStatus}>
                    <SelectOption value="">{t('All statuses')}</SelectOption>
                    <SelectOption value="sent">{t('Sent')}</SelectOption>
                    <SelectOption value="failed">{t('Failed')}</SelectOption>
                    <SelectOption value="blocked">{t('Disabled, not sent')}</SelectOption>
                    <SelectOption value="sending">{t('Sending')}</SelectOption>
                  </SelectField>
                  <SelectField aria-label={t('Channel')} value={channel} onValueChange={setChannel}>
                    <SelectOption value="">{t('All channels')}</SelectOption>
                    <SelectOption value="email">{t('Email')}</SelectOption>
                    <SelectOption value="whatsapp">WhatsApp</SelectOption>
                    <SelectOption value="sms">SMS</SelectOption>
                  </SelectField>
                  {filtered ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setStatus('');
                        setChannel('');
                        setTemplate('');
                        setCampaign('');
                      }}
                    >
                      {t('Clear')}
                    </Button>
                  ) : null}
                </div>
              )
            }
          />
        )}
        pagination={{ total, per, page, onPage: setPage, onPer: setPer, options: [10, 20, 50] }}
        status={list.isLoading ? <Loading /> : list.isError && !list.data ? <LoadError error={list.error} retry={() => void list.refetch()} /> : rows.length === 0 ? <EmptyBox icon={ScrollText} title={t('No entries.')} /> : undefined}
      />
      {open !== null ? <LogDialog id={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

export function LogDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const { t } = useMail();
  const q = useFlxQuery(FlxMailLog, { id });
  const r = q.data?.flxMailLog;
  const meta: [string, string][] = r
    ? (
        [
          [t('To'), r.recipient],
          [t('From'), r.sender],
          [t('Status'), statusLabel(r.status, t) + (r.error ? ' · ' + r.error : '')],
          [t('Email'), r.templateLabel],
          [t('Time'), r.createdAt?.short ?? ''],
        ] as [string, string][]
      ).filter((p) => p[1])
    : [];
  return (
    <FormDialog size="lg" className="flxmail-log" title={r ? r.subject || r.recipient : t('Log')} onClose={onClose}>
      {q.isError ? <LoadError error={q.error} retry={() => void q.refetch()} /> : null}
      {meta.length ? (
        <dl className="flxmail-dl">
          {meta.map(([k, v]) => (
            <Pair key={k} k={k} v={v} />
          ))}
        </dl>
      ) : null}
      {r ? (
        <iframe
          title={t('Email preview')}
          sandbox="allow-same-origin"
          srcDoc={r.body || '<p style="font-family:sans-serif;color:#767676;margin:16px">—</p>'}
          // The window opens with the keyboard in the email, where Esc would not reach the window.
          onLoad={(e) => e.currentTarget.contentDocument?.addEventListener('keydown', (k) => k.key === 'Escape' && onClose())}
        />
      ) : q.isError ? null : (
        <Loading />
      )}
    </FormDialog>
  );
}

function Pair({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}

const toneOf = (status: string): Tone | undefined => (status === 'sent' ? 'ok' : status === 'failed' ? 'bad' : status === 'sending' ? 'info' : undefined);

function statusLabel(status: string, t: (s: string) => string): string {
  if (status === 'sent') return t('Sent');
  if (status === 'failed') return t('Failed');
  if (status === 'blocked') return t('Disabled, not sent');
  if (status === 'sending') return t('Sending');
  return status;
}
