// Audit log (page-logs.php): who did what and when, with filters and the CSV of the same filters.
import { useMemo, useState } from 'react';
import { DatePicker, ListBar, ListPages, listPerPage } from '@fluxwp/ui';
import { Button, Input, SelectField, SelectOption, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxCertificateLogs } from '@fluxwp/graphql/operations';
import type { FlxCertificateLogFilterInput } from '@fluxwp/graphql/types';
import type { Translate } from './i18n';
import { to } from './routing';
import { HeadActions, Link, List, LoadError, PER_PAGE, Skeleton, afterOf, useGo, useHead } from './shared';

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
  return (
    <>
      <HeadActions>
        {meta?.exportUrl ? (
          <Button asChild variant="outline">
            <a href={meta.exportUrl}>{t('Download CSV')}</a>
          </Button>
        ) : null}
      </HeadActions>
      <ListBar
        id="flxs-logs"
        className="flxs-filters"
        onSubmit={() => set({ s: search.trim() })}
        onClear={
          filters
            ? () => {
                setSearch('');
                go('logs');
              }
            : undefined
        }
        search={<Input type="search" value={search} placeholder={t('Search…')} aria-label={t('Search')} onChange={(e) => setSearch(e.target.value)} />}
        searchLabel={false}
        primary={
          <>
            <SelectField aria-label={t('Action')} value={get('act')} onValueChange={(value) => set({ act: value })}>
              <SelectOption value="">{t('All actions')}</SelectOption>
              {meta?.actions.map((a) => (
                <SelectOption key={a.key} value={a.key}>
                  {a.label}
                </SelectOption>
              ))}
            </SelectField>
            <SelectField aria-label={t('User')} value={get('user')} onValueChange={(value) => set({ user: value })}>
              <SelectOption value="">{t('All users')}</SelectOption>
              {meta?.users.map((u) => (
                <SelectOption key={u.id} value={u.id}>
                  {u.name}
                </SelectOption>
              ))}
            </SelectField>
            <div className="flxs-daterange">
              <DatePicker value={get('from')} max={get('to') || undefined} quick={false} placeholder={t('From')} aria-label={t('From')} onChange={(v) => set({ from: v })} />
              <span aria-hidden="true">–</span>
              <DatePicker value={get('to')} min={get('from') || undefined} quick={false} placeholder={t('To')} aria-label={t('To')} onChange={(v) => set({ to: v })} />
            </div>
          </>
        }
      />
      {list.isError ? <LoadError t={t} error={list.error} onRetry={() => void list.refetch()} /> : null}
      {list.isLoading ? (
        <Skeleton t={t} rows={8} />
      ) : (
        <List className="flxs-table--logs" aria-busy={list.isPlaceholderData}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('Time')}</TableHead>
              <TableHead>{t('User')}</TableHead>
              <TableHead>{t('Action')}</TableHead>
              <TableHead>{t('Description')}</TableHead>
              <TableHead>IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows.length ? (
              <TableRow>
                <TableCell colSpan={5} className="flxs-empty">
                  {t('No records.')}
                </TableCell>
              </TableRow>
            ) : null}
            {rows.map((l) => (
              <TableRow key={l.databaseId}>
                <TableCell data-label={t('Time')} className="flxs-nowrap">
                  {l.time}
                </TableCell>
                <TableCell data-label={t('User')}>{l.user}</TableCell>
                <TableCell data-label={t('Action')}>
                  <span className={'flxs-act flxs-act--' + l.action}>{l.actionLabel}</span>
                </TableCell>
                <TableCell data-label={t('Description')}>
                  <div>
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
                    {l.context ? (
                      <details className="flxs-ctx">
                        <summary>{t('Details')}</summary>
                        <pre className="flxs-pre">{l.context}</pre>
                      </details>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell data-label="IP" className="flxs-muted">
                  {l.ip}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </List>
      )}
      <ListPages
        id="flxs-logs"
        total={list.data?.flxCertificateLogs.totalCount ?? 0}
        per={per}
        page={page}
        options={PER_PAGE}
        onPage={(n) => setAt({ filters, page: n })}
        onPer={(n) => {
          setPer(n);
          setAt({ filters, page: 1 });
        }}
      />
    </>
  );
}
