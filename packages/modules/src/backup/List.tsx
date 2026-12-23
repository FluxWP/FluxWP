// Backups › Backups (list with filters, bulk delete, lock, upload) and the detail page with the size breakdown.
import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Lock, LockOpen, RefreshCw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useFlxMutation, useFlxQuery, useGraphQL, flxQueryKey } from '@fluxwp/graphql/react';
import { FlxBackupDetail, FlxBackupList, FlxBackupLock } from '@fluxwp/graphql/operations';
import type { FlxBackupDetailQuery, FlxBackupType } from '@fluxwp/graphql/types';
import { DataTable, Empty, ListFilters, Loading, listPerPage, type DataTableColumn } from '@fluxwp/ui';
import { Button, Segmented, Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { bytes, Dot, Note, Section, TypeBadge, useBackup, type Ctx, type Row } from './shared';

const TABLE_ID = 'flxy-backups';
const PAGE = 20;

function columnsOf(c: Pick<Ctx, 't' | 'go' | 'busy' | 'openRestore' | 'askDelete'>, locking: boolean, onLock: (r: Row) => void): DataTableColumn<Row>[] {
  const { t, go, busy, openRestore, askDelete } = c;
  return [
    {
      id: 'backup',
      label: t('Backup'),
      minPreset: 'simple',
      render: (r) => (
        <div className="flxy-cell">
          <Button type="button" variant="link" size={null} className="flxy-title" onClick={() => go(`detail:${r.id}`)}>
            {r.title}
          </Button>
          {r.status === 'FAILED' && <small className="flxy-failed">{r.error || t('Failed')}</small>}
          {r.status === 'RUNNING' && <small>{r.progress || t('Running…')}</small>}
          {r.label && r.label !== r.title && <small>{r.label}</small>}
        </div>
      ),
    },
    { id: 'type', label: t('Type'), minPreset: 'simple', render: (r) => <TypeBadge label={r.typeLabel} color={r.typeColor} /> },
    { id: 'date', label: t('Date'), minPreset: 'simple', className: 'flxy-nowrap', render: (r) => <span title={r.created?.label}>{r.created?.relative}</span> },
    { id: 'contents', label: t('Contents'), className: 'flxy-contents', render: (r) => r.contents.join(', ') || '—' },
    { id: 'size', label: t('Size'), minPreset: 'simple', className: 'flxy-num', render: (r) => (r.status === 'OK' ? r.sizeLabel : '—') },
    {
      id: 'keep',
      label: t('Retention'),
      render: (r) => (
        <span className="flxy-keep">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="flxy-lock"
            disabled={r.status !== 'OK' || locking}
            title={r.locked ? t('Locked: never deleted automatically. Click to unlock.') : t('Lock: the quota and retention period will not delete this backup.')}
            aria-label={r.locked ? t('Locked: never deleted automatically. Click to unlock.') : t('Lock: the quota and retention period will not delete this backup.')}
            aria-pressed={r.locked}
            onClick={() => onLock(r)}
          >
            {r.locked ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
          </Button>
          {r.keepLabel}
        </span>
      ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      minPreset: 'simple',
      render: (r) => (
        <div className="flxy-acts">
          {r.status === 'OK' && (
            <>
              <Button asChild variant="outline" size="sm">
                <a href={r.downloadUrl}>{t('Download')}</a>
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => openRestore(r)}>
                {t('Restore')}
              </Button>
            </>
          )}
          {r.status !== 'RUNNING' && (
            <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => askDelete([r.id])}>
              {t('Delete')}
            </Button>
          )}
        </div>
      ),
    },
  ];
}

export function BackupList() {
  const ctx = useBackup();
  const { t, lang, askDelete, failed, busy } = ctx;
  const [type, setType] = useState<FlxBackupType | ''>('');
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(() => listPerPage(TABLE_ID, PAGE));
  const [sel, setSel] = useState<Set<string>>(new Set());
  const after = page > 1 ? btoa('flxo:' + ((page - 1) * per - 1)) : null;
  const q = useFlxQuery(FlxBackupList, { first: per, after, type: type || null }, { placeholderData: (old) => old });
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const lock = useFlxMutation(FlxBackupLock, {
    onSuccess: (r) => {
      const e = r.flxBackupLock?.errors[0];
      if (e) return failed(new Error(e.message));
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxBackupList) });
    },
    onError: failed,
  });
  // The context is new with every step of a running job; the table only needs what changes a row.
  const columns = useMemo(() => columnsOf(ctx, lock.isPending, (r) => lock.mutate({ input: { id: r.id, locked: !r.locked } })), [t, busy, lock.isPending]); // eslint-disable-line react-hooks/exhaustive-deps
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Note tone="destructive">{q.error?.message || t('An error occurred.')}</Note>;
  const rows = q.data.flxBackups?.nodes ?? [];
  const counts = q.data.flxBackupCounts;
  const nf = new Intl.NumberFormat(lang);
  const turn = (n: number) => {
    setPage(n);
    setSel(new Set());
  };
  return (
    <>
      <div className="flxy-listinfo">
        <p className="flxy-sub">{t('Backups are stored in %s. Hostinger does not include this folder in its own backups: download important backups to your computer.', q.data.flxBackupHealth.folder)}</p>
        <span className="flxy-acts">
          <strong>{t('Total %s', counts.usedLabel)}</strong>
          <Button type="button" variant="outline" size="sm" disabled={q.isFetching} onClick={() => void q.refetch()}>
            <RefreshCw aria-hidden="true" />
            {t('Refresh list')}
          </Button>
        </span>
      </div>
      <DataTable<Row>
        id={TABLE_ID}
        label={t('Backups')}
        locale={lang}
        rows={rows}
        rowId={(r) => r.id}
        columns={columns}
        filtersActive={type !== ''}
        busy={q.isFetching}
        status={rows.length === 0 ? <Empty title={t('No backups.')} /> : undefined}
        toolbar={({ filters }) => (
          <ListFilters
            id={TABLE_ID}
            locale={lang}
            chips={
              filters && (
                <Segmented<FlxBackupType | ''>
                  aria-label={t('Type')}
                  value={type}
                  onValueChange={(v) => {
                    setType(v);
                    turn(1);
                  }}
                  options={[{ value: '' as const, label: `${t('All')} (${nf.format(counts.all)})` }, ...counts.types.map((c) => ({ value: c.type, label: `${c.label} (${nf.format(c.count)})` }))]}
                />
              )
            }
          />
        )}
        selection={{
          selected: sel,
          onChange: setSel,
          label: (r) => t('Select') + ': ' + r.title,
          allowed: (r) => r.status !== 'RUNNING',
          actions: (
            <div className="flxy-acts">
              <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => askDelete([...sel], () => setSel(new Set()))}>
                {t('Delete selected')} ({nf.format(sel.size)})
              </Button>
            </div>
          ),
        }}
        pagination={{
          total: q.data.flxBackups?.totalCount ?? rows.length,
          page,
          per,
          onPage: turn,
          onPer: (n) => {
            setPer(n);
            turn(1);
          },
        }}
      />
    </>
  );
}

type Detail = NonNullable<FlxBackupDetailQuery['flxBackup']>;

export function BackupDetail({ id, onGone }: { id: string; onGone: () => void }) {
  const { t, tn, lang, openRestore, askDelete, busy } = useBackup();
  const q = useFlxQuery(FlxBackupDetail, { id });
  const [zip, setZip] = useState(false);
  if (q.isLoading) return <Loading />;
  const b: Detail | null | undefined = q.data?.flxBackup;
  if (q.isError || !b) {
    return (
      <Note
        tone="destructive"
        action={
          <Button type="button" variant="outline" size="sm" onClick={onGone}>
            {t('All backups')}
          </Button>
        }
      >
        {q.error?.message || t('Backup not found.')}
      </Note>
    );
  }
  const nf = new Intl.NumberFormat(lang);
  const br = b.breakdown;
  const total = br ? (zip ? br.zip : br.raw) : 0;
  return (
    <>
      <Section
        title={b.title}
        actions={
          <>
            {b.status === 'OK' && (
              <>
                <Button asChild variant="outline">
                  <a href={b.downloadUrl}>{t('Download')}</a>
                </Button>
                <Button type="button" variant="outline" disabled={busy} onClick={() => openRestore(b)}>
                  {t('Restore')}
                </Button>
              </>
            )}
            {b.status !== 'RUNNING' && (
              <Button type="button" variant="destructive" disabled={busy} onClick={() => askDelete([b.id], onGone)}>
                {t('Delete')}
              </Button>
            )}
          </>
        }
      >
        <dl className="flxy-meta">
          <dt>{t('Type')}</dt>
          <dd>
            <TypeBadge label={b.typeLabel} color={b.typeColor} />
          </dd>
          <dt>{t('Date')}</dt>
          <dd>{b.created?.label}</dd>
          {b.originalCreated && (
            <>
              <dt>{t('Originally taken')}</dt>
              <dd>{b.originalCreated.label}</dd>
            </>
          )}
          {b.originalSite && (
            <>
              <dt>{t('Taken on site')}</dt>
              <dd>{b.originalSite}</dd>
            </>
          )}
          <dt>{t('Size')}</dt>
          <dd>{b.status === 'OK' ? b.sizeLabel + ' · ' + tn('%s file', '%s files', b.files, nf.format(b.files)) : '—'}</dd>
          <dt>{t('Contents')}</dt>
          <dd>{b.contents.join(', ')}</dd>
          <dt>{t('Source')}</dt>
          <dd>{b.sourceLabel}</dd>
          {b.packages.length > 0 && (
            <>
              <dt>{t('Updated packages')}</dt>
              <dd>{b.packages.map((p) => p.label).join(', ')}</dd>
            </>
          )}
          <dt>{t('Retention')}</dt>
          <dd>{b.keepLabel}</dd>
          <dt>WordPress</dt>
          <dd>{b.wpVersion}</dd>
          {b.error && (
            <>
              <dt>{t('Failed')}</dt>
              <dd className="flxy-failed">{b.error}</dd>
            </>
          )}
        </dl>
      </Section>
      {b.status === 'RUNNING' && <Empty title={t('The backup is running; details will appear here when it finishes.')} />}
      {b.status === 'OK' && !br && <Empty title={t('The backup file could not be read; the size breakdown cannot be shown.')} />}
      {br && (
        <Section
          title={t('Size breakdown')}
          actions={
            <Segmented
              size="sm"
              aria-label={t('Measure')}
              value={zip ? 'zip' : 'raw'}
              onValueChange={(v) => setZip(v === 'zip')}
              options={[
                { value: 'raw', label: t('Original size') },
                { value: 'zip', label: t('In archive') },
              ]}
            />
          }
        >
          <p className="flxy-sub">{t('Original size: the size of the files on the site (for the database, the size of the SQL dump). In archive: the compressed size inside the zip. Images and videos are already compressed, so they do not get smaller in the archive.')}</p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{t('Section')}</TableHead>
                <TableHead scope="col" className="flxy-num">
                  {t('Files / rows')}
                </TableHead>
                <TableHead scope="col" className="flxy-num">
                  {zip ? t('Size in archive') : t('Original size')}
                </TableHead>
                <TableHead scope="col">{t('Share')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {br.categories.map((c) => (
                <Category key={c.key} c={c} zip={zip} total={total} lang={lang} />
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableHead scope="row">{t('Total %s', '')}</TableHead>
                <TableCell />
                <TableCell className="flxy-num">{bytes(total, lang)}</TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        </Section>
      )}
    </>
  );
}

function Category({ c, zip, total, lang }: { c: NonNullable<Detail['breakdown']>['categories'][number]; zip: boolean; total: number; lang: string }) {
  const { t, tn } = useBackup();
  const [open, setOpen] = useState(false);
  const size = zip ? c.zip : c.raw;
  const nf = new Intl.NumberFormat(lang);
  const pct = total > 0 ? (100 * size) / total : 0;
  const count = c.isDatabase ? tn('%s row', '%s rows', c.count, nf.format(c.count)) : tn('%s file', '%s files', c.count, nf.format(c.count));
  const share = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 });
  return (
    <Fragment>
      <TableRow>
        <TableCell>
          {c.items.length > 0 ? (
            <Button type="button" variant="ghost" size="sm" className="flxy-cat" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" className="flxy-flip" />}
              <Dot color={c.color} />
              {c.label}
            </Button>
          ) : (
            <span className="flxy-cat is-leaf">
              <Dot color={c.color} />
              {c.label}
            </span>
          )}
        </TableCell>
        <TableCell className="flxy-num">{count}</TableCell>
        <TableCell className="flxy-num">{bytes(size, lang)}</TableCell>
        <TableCell className="flxy-nowrap">
          <span className="flxy-share" style={{ width: Math.max(2, pct) * 0.8, background: c.color }} />
          {share.format(pct / 100)}
        </TableCell>
      </TableRow>
      {open &&
        c.items.map((i) => (
          <TableRow key={i.name} className="flxy-sub-row">
            <TableCell>{i.label}</TableCell>
            <TableCell className="flxy-num">{nf.format(i.count)}</TableCell>
            <TableCell className="flxy-num">{bytes(zip ? i.zip : i.raw, lang)}</TableCell>
            <TableCell />
          </TableRow>
        ))}
      {open && c.moreCount > 0 && (
        <TableRow className="flxy-sub-row">
          <TableCell>{tn('%s other item', '%s other items', c.moreItems, nf.format(c.moreItems))}</TableCell>
          <TableCell className="flxy-num">{nf.format(c.moreCount)}</TableCell>
          <TableCell className="flxy-num">{bytes(zip ? c.moreZip : c.moreRaw, lang)}</TableCell>
          <TableCell />
        </TableRow>
      )}
    </Fragment>
  );
}
