// Log: the classic log screen (flxi-kayitlar): shared list bar (search, status, channel), the log table,
// page numbers with "Per page", and the row dialog with the details and the stored body.
import { useEffect, useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxMailLog, FlxMailLogs } from '@fluxwp/graphql/operations';
import { ListBar, ListPages, Loading, listPerPage } from '@fluxwp/ui';
import { Badge, Card, Input, NativeSelect, NativeSelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { errorText, MailDialog, useMail } from './common';

const LIST = 'flxi-log';
/** Offset cursor of flx_gql_paginate. */
const cursorAt = (offset: number): string | undefined => (offset > 0 ? btoa('flxo:' + (offset - 1)) : undefined);

export function LogsPage({ initialStatus = '', initialTemplate = '', initialCampaign = '' }: { initialStatus?: string; initialTemplate?: string; initialCampaign?: string }) {
  const { t } = useMail();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [channel, setChannel] = useState('');
  const [template, setTemplate] = useState(initialTemplate);
  const [campaign, setCampaign] = useState(initialCampaign);
  const [per, setPer] = useState(() => listPerPage(LIST, 20));
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => setStatus(initialStatus), [initialStatus]);
  useEffect(() => setTemplate(initialTemplate), [initialTemplate]);
  useEffect(() => setCampaign(initialCampaign), [initialCampaign]);
  useEffect(() => setPage(1), [q, status, channel, template, campaign, per]);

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
  const filtered = Boolean(q || status || channel || template || campaign);

  return (
    <div>
      <ListBar
        id={LIST}
        className="flxi-filters"
        onSubmit={() => setQ(search.trim())}
        onClear={
          filtered
            ? () => {
                setSearch('');
                setQ('');
                setStatus('');
                setChannel('');
                setTemplate('');
                setCampaign('');
              }
            : undefined
        }
        search={<Input type="search" value={search} placeholder={t('Recipient or subject')} aria-label={t('Recipient or subject')} onChange={(e) => setSearch(e.target.value)} />}
        primary={
          <>
            <NativeSelect aria-label={t('Status')} value={status} onChange={(e) => setStatus(e.target.value)}>
              <NativeSelectOption value="">{t('All statuses')}</NativeSelectOption>
              <NativeSelectOption value="sent">{t('Sent')}</NativeSelectOption>
              <NativeSelectOption value="failed">{t('Failed')}</NativeSelectOption>
              <NativeSelectOption value="blocked">{t('Disabled, not sent')}</NativeSelectOption>
              <NativeSelectOption value="sending">{t('Sending')}</NativeSelectOption>
            </NativeSelect>
            <NativeSelect aria-label={t('Channel')} value={channel} onChange={(e) => setChannel(e.target.value)}>
              <NativeSelectOption value="">{t('All channels')}</NativeSelectOption>
              <NativeSelectOption value="email">{t('Email')}</NativeSelectOption>
              <NativeSelectOption value="whatsapp">WhatsApp</NativeSelectOption>
              <NativeSelectOption value="sms">SMS</NativeSelectOption>
            </NativeSelect>
          </>
        }
      />
      {list.isError ? <p className="flxi-err">{errorText(list.error, t('Something went wrong.'))}</p> : null}
      {list.isLoading && !list.data ? (
        <Loading />
      ) : (
        <Card className="flxi-card flxi-card--flush" aria-busy={list.isFetching}>
          <div className="flxi-tablewrap">
            <Table className="flxi-table flxi-table--log">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('Time')}</TableHead>
                  <TableHead scope="col">{t('Recipient')}</TableHead>
                  <TableHead scope="col">{t('Subject / email')}</TableHead>
                  <TableHead scope="col">{t('Status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length ? null : (
                  <TableRow>
                    <TableCell colSpan={4} className="flxi-empty">
                      {t('No entries.')}
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((row) => (
                  <TableRow
                    key={row.databaseId}
                    className="flxi-logrow"
                    aria-haspopup="dialog"
                    tabIndex={0}
                    onClick={() => setOpen(row.databaseId)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setOpen(row.databaseId);
                      }
                    }}
                  >
                    <TableCell className="flxi-nowrap">
                      {row.createdAt?.short ?? ''}
                      <br />
                      <span className="flxi-muted">{row.channelLabel}</span>
                    </TableCell>
                    <TableCell className="flxi-break">{row.recipient}</TableCell>
                    <TableCell>
                      <strong>{row.subject || '—'}</strong>
                      <br />
                      <span className="flxi-muted">{row.templateLabel}</span>
                    </TableCell>
                    <TableCell>
                      <Badge radius="full" variant={row.status === 'sent' ? 'success-light' : row.status === 'failed' ? 'destructive-light' : row.status === 'sending' ? 'info-light' : 'secondary'}>{statusLabel(row.status, t)}</Badge>
                      {row.error ? <div className="flxi-err">{row.error.slice(0, 160)}</div> : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
      <ListPages id={LIST} total={total} per={per} page={page} onPage={setPage} onPer={setPer} />
      {open !== null ? <LogDialog id={open} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

function LogDialog({ id, onClose }: { id: number; onClose: () => void }) {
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
    <MailDialog className="flxi-log-dialog" title={q.isError ? errorText(q.error, t('Something went wrong.')) : r ? r.subject || r.recipient : '…'} onClose={onClose}>
      <dl className="flxi-dl">
        {meta.map(([k, v]) => (
          <Pair key={k} k={k} v={v} />
        ))}
      </dl>
      {r ? <iframe title={t('Email preview')} sandbox="allow-same-origin" srcDoc={r.body || '<p style="font-family:sans-serif;color:#888;margin:16px">—</p>'} /> : q.isError ? null : <Loading />}
    </MailDialog>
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

function statusLabel(status: string, t: (s: string) => string): string {
  if (status === 'sent') return t('Sent');
  if (status === 'failed') return t('Failed');
  if (status === 'blocked') return t('Disabled, not sent');
  if (status === 'sending') return t('Sending');
  return status;
}
