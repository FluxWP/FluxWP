// Audit log (page-logs.php): who did what and when, with filters and the CSV of the same filters.
import { useMemo, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { DataTable, DatePicker, ListFilters, Loading, listPerPage, type DataTableColumn } from '@fluxwp/ui';
import { Button, Label, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxCertificateLogs } from '@fluxwp/graphql/operations';
import type { FlxCertificateLogFilterInput, FlxCertificateLogsQuery } from '@fluxwp/graphql/types';
import { EmptyBox } from '../parts';
import type { Translate } from './i18n';
import { to } from './routing';
import { HeadActions, Link, LoadError, PER_PAGE, afterOf, useGo, useHead } from './shared';

type Row = FlxCertificateLogsQuery['flxCertificateLogs']['nodes'][number];

export function Logs({ t, q }: { t: Translate; q: URLSearchParams }) {
  const go = useGo();
  const get = (k: string) => q.get(k) ?? '';
  const [search, setSearch] = useState(get('s'));
  const [per, setPer] = useState(() => listPerPage('flxs-logs', 50));
  // The page number belongs to the filters it was opened with.
  const filters = [...q]
    .filter(([k, v]) => k !== 'paged' && v)
    .map(([k, v]) => k + '=' + v)
    .join('&');
  const [at, setAt] = useState({ filters, page: Number(q.get('paged')) || 1 });
  const page = at.filters === filters ? at.page : 1;
  const filter = useMemo(() => {
    const out: FlxCertificateLogFilterInput = {};
    if (q.get('act')) out.action = q.get('act');
    if (Number(q.get('user'))) out.userId = Number(q.get('user'));
    if (q.get('type')) out.objectType = q.get('type');
    if (Number(q.get('object'))) out.objectId = Number(q.get('object'));
    if (q.get('from')) out.from = q.get('from');
    if (q.get('to')) out.to = q.get('to');
    if (q.get('s')) out.search = q.get('s');
    return out;
  }, [q]);
  const list = useFlxQuery(FlxCertificateLogs, { first: per, after: afterOf((page - 1) * per), filter }, { placeholderData: (old) => old });
  const rows = list.data?.flxCertificateLogs.nodes ?? [];
  const meta = list.data?.flxCertificateLogsMeta;
  useHead(t('Logs'), t('Who did what and when: certificates created, edited or revoked, the result of every message with its sender, and changes to connections and settings.'));
  const set = (change: Record<string, string>) => go(to('logs', { ...Object.fromEntries(q), paged: '', ...change }));
  const active = ['act', 'user', 'type', 'object', 'from', 'to'].filter((k) => get(k)).length;
  const columns: DataTableColumn<Row>[] = [
    { id: 'time', label: t('Time'), className: 'flxpt-nowrap', render: (l) => l.time },
    { id: 'user', label: t('User'), render: (l) => l.user },
    { id: 'action', label: t('Action'), render: (l) => l.actionLabel },
    {
      id: 'description',
      label: t('Description'),
      className: 'flxpt-block',
      render: (l) => (
        <div className="flxpt-cell">
          <span>
            {l.message}
            {l.certificateUrl ? (
              <>
                {' · '}
                <a href={l.certificateUrl} target="_blank" rel="noreferrer">
                  {t('View certificate')}
                </a>
              </>
            ) : null}
            {l.recipient !== null ? (
              <>
                {' · '}
                <Link to={to('queue', { s: l.recipient ?? '' })}>{t('View in queue')}</Link>
              </>
            ) : null}
          </span>
        </div>
      ),
    },
    { id: 'ip', label: 'IP', render: (l) => <small>{l.ip || '–'}</small> },
  ];
  return (
    <>
      <HeadActions>
        {meta?.exportUrl ? (
          <Button asChild variant="outline">
            <a href={meta.exportUrl}>{t('Download CSV')}</a>
          </Button>
        ) : null}
      </HeadActions>
      {list.isError && list.data ? <LoadError t={t} error={list.error} onRetry={() => void list.refetch()} /> : null}
      <DataTable
        id="flxs-logs"
        label={t('Logs')}
        rows={rows}
        rowId={(l) => String(l.databaseId)}
        columns={columns}
        busy={list.isPlaceholderData}
        expand={{ label: () => t('Details'), available: (l) => !!l.context, render: (l) => <pre className="flxs-pre">{l.context}</pre> }}
        status={
          !list.data ? (
            list.isError ? (
              <LoadError t={t} error={list.error} onRetry={() => void list.refetch()} />
            ) : (
              <Loading />
            )
          ) : !rows.length ? (
            <EmptyBox icon={ScrollText} title={t('No records.')} />
          ) : undefined
        }
        searchActive={get('s') !== ''}
        filtersActive={active > 0}
        toolbar={({ search: shown, filters: more }) => (
          <ListFilters
            id="flxs-logs"
            active={active}
            onClear={active ? () => go(to('logs', { s: get('s') })) : undefined}
            search={
              shown && {
                label: t('Search'),
                placeholder: t('Search…'),
                value: search,
                onChange: setSearch,
                onSubmit: () => set({ s: search.trim() }),
                onClear: get('s')
                  ? () => {
                      setSearch('');
                      set({ s: '' });
                    }
                  : undefined,
              }
            }
          >
            {more && (
              <>
                <Label>
                  {t('Action')}
                  <SelectField aria-label={t('Action')} value={get('act')} onValueChange={(value) => set({ act: value })}>
                    <SelectOption value="">{t('All actions')}</SelectOption>
                    {meta?.actions.map((a) => (
                      <SelectOption key={a.key} value={a.key}>
                        {a.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
                <Label>
                  {t('User')}
                  <SelectField aria-label={t('User')} value={get('user')} onValueChange={(value) => set({ user: value })}>
                    <SelectOption value="">{t('All users')}</SelectOption>
                    {meta?.users.map((u) => (
                      <SelectOption key={u.id} value={u.id}>
                        {u.name}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
                <Label>
                  {t('From')}
                  <DatePicker value={get('from')} max={get('to') || undefined} quick={false} aria-label={t('From')} onChange={(v) => set({ from: v })} />
                </Label>
                <Label>
                  {t('To')}
                  <DatePicker value={get('to')} min={get('from') || undefined} quick={false} aria-label={t('To')} onChange={(v) => set({ to: v })} />
                </Label>
              </>
            )}
          </ListFilters>
        )}
        pagination={{
          total: list.data?.flxCertificateLogs.totalCount ?? 0,
          per,
          page,
          options: PER_PAGE,
          onPage: (n) => setAt({ filters, page: n }),
          onPer: (n) => {
            setPer(n);
            setAt({ filters, page: 1 });
          },
        }}
      />
    </>
  );
}
