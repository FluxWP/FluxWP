// Flux Files: Trash and Activity views, and the upload panel.
import { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { FlxFilesLog, FlxFilesTrashList, FlxFilesTrashPurge, FlxFilesTrashRestore } from '@fluxwp/graphql/operations';
import type { FlxFilesVia } from '@fluxwp/graphql/types';
import { Loading } from '@fluxwp/ui';
import { Badge, Button, Progress, Segmented, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { Note } from '../parts';
import { Ic } from './icons';
import type { Translate } from './i18n';
import { Blank, IconBtn, useDialogs } from './ui';
import { errText, FileIcon, ok, useEnv } from './data';
import { ViaBadge } from './FilesDialogs';
import { dir, extOf, lower, size } from './util';

export function TrashView({ t, onChanged, onCount }: { t: Translate; onChanged: () => void; onCount: (n: number) => void }) {
  const { client, scope, cfg } = useEnv();
  const d = useDialogs();
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: [scope, 'files-trash'],
    queryFn: async () => {
      const r = (await client.request(FlxFilesTrashList, { first: 50 })).flxFilesTrash;
      const nodes = [...r.items.nodes];
      let next = r.items.pageInfo;
      while (next.hasNextPage && nodes.length < 2000) {
        const more = (await client.request(FlxFilesTrashList, { first: 50, after: next.endCursor })).flxFilesTrash;
        nodes.push(...more.items.nodes);
        next = more.items.pageInfo;
      }
      onCount(nodes.length);
      return { days: r.days, items: nodes };
    },
  });
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      await q.refetch();
      onChanged();
    } catch (e) {
      d.toast(errText(e, t('error')), 'bad');
    }
    setBusy(false);
  };
  const restore = (id: string) =>
    run(async () => {
      const r = ok((await client.request(FlxFilesTrashRestore, { input: { ids: [id] } })).flxFilesTrashRestore);
      if (r.failed.length) await d.alert({ title: t('some_failed'), message: r.failed.map((x) => x.path + ': ' + x.message).join('\n') });
      if (r.items[0]) d.toast(t('restored_to', r.items[0].path));
    });
  const purge = async (id: string) => {
    if (!(await d.confirm({ title: t('delete_forever'), message: t('delete_forever_msg'), ok: t('delete_forever'), danger: true }))) return;
    await run(async () => void ok((await client.request(FlxFilesTrashPurge, { input: { ids: [id] } })).flxFilesTrashPurge));
  };
  const empty = async () => {
    if (!(await d.confirm({ title: t('empty_trash'), message: t('empty_trash_msg'), ok: t('empty_trash'), danger: true }))) return;
    await run(async () => {
      const r = ok((await client.request(FlxFilesTrashPurge, { input: { all: true } })).flxFilesTrashPurge);
      d.toast(t('removed_n', r.removed ?? 0));
    });
  };
  if (q.isPending) return <Loading />;
  if (q.isError) return <Note tone="destructive">{errText(q.error, t('error'))}</Note>;
  const { days, items } = q.data;
  return (
    <>
      <div className="flxfm-subhead">
        <p>{days ? t('trash_days', days) : t('trash_forever')}</p>
        {items.length && cfg.writable ? (
          <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={empty}>
            <Ic n="trash" />
            {t('empty_trash')}
          </Button>
        ) : null}
      </div>
      {!items.length ? (
        <Blank icon="trash" title={t('trash_empty')} />
      ) : (
        <Table className="flxfm-trash" aria-label={t('trash')}>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t('col_name')}</TableHead>
              <TableHead scope="col">{t('col_origin')}</TableHead>
              <TableHead scope="col">{t('col_deleted')}</TableHead>
              <TableHead scope="col" aria-label={t('actions')} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((it) => (
              <TableRow key={it.id}>
                <TableCell>
                  <span className="flxfm-name">
                    <FileIcon it={{ name: it.name, extension: extOf(it.name), kind: it.kind, isDir: it.isDir, shared: false }} />
                    <strong>{it.name}</strong>
                  </span>
                </TableCell>
                <TableCell data-label={t('col_origin')} title={it.path}>
                  {dir(it.path) || '/'}
                </TableCell>
                <TableCell data-label={t('col_deleted')} title={it.deleted.label}>
                  <span className="flxfm-tags">
                    {it.deleted.relative} · {it.user} <ViaBadge via={it.via} t={t} />
                  </span>
                  {it.until ? <small>{t('until', it.until)}</small> : null}
                </TableCell>
                <TableCell>
                  {cfg.writable ? (
                    <div className="flx-acts">
                      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void restore(it.id)}>
                        <Ic n="restore" />
                        {t('restore')}
                      </Button>
                      <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => void purge(it.id)}>
                        <Ic n="trash" />
                        {t('delete_forever')}
                      </Button>
                    </div>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}

const VIAS: Array<FlxFilesVia | ''> = ['', 'PANEL', 'AI', 'MCP'];

export function LogView({ t, path, onClearPath, onGo, onCount }: { t: Translate; path: string; onClearPath: () => void; onGo: (p: string) => void; onCount: (n: number) => void }) {
  const { client, scope } = useEnv();
  const [via, setVia] = useState<FlxFilesVia | ''>('');
  const q = useInfiniteQuery({
    queryKey: [scope, 'files-log', path, via],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const r = (await client.request(FlxFilesLog, { first: 50, after: pageParam, path: path || null, via: via || null })).flxFilesLog;
      if (r.totalCount != null) onCount(r.totalCount);
      return r;
    },
    getNextPageParam: (p) => (p.pageInfo.hasNextPage ? p.pageInfo.endCursor : undefined),
  });
  const rows = q.data?.pages.flatMap((p) => p.nodes) ?? [];
  const link = (p: string) => (
    <Button type="button" variant="link" size={null} className="flxfm-path" onClick={() => onGo(p)}>
      {p}
    </Button>
  );
  return (
    <>
      <div className="flxfm-subhead">
        <Segmented size="sm" aria-label={t('activity')} value={via} onValueChange={setVia} options={VIAS.map((v) => ({ value: v, label: v ? t('via_' + lower(v)) : t('all') }))} />
        {path ? (
          <Badge variant="secondary" className="flxfm-filter">
            {path}
            <IconBtn icon="x" size="icon-xs" label={t('close')} onClick={onClearPath} />
          </Badge>
        ) : null}
      </div>
      {q.isPending ? <Loading /> : null}
      {q.isError ? <Note tone="destructive">{errText(q.error, t('error'))}</Note> : null}
      {q.data && !rows.length ? <Blank icon="activity" title={t('log_empty')} /> : null}
      {rows.length ? (
        <ol className="flxfm-log">
          {rows.map((e, i) => {
            const a = e.action ? lower(e.action) : '';
            return (
              <li key={i} data-action={a}>
                <div>
                  <div>
                    <b>{t('a_' + a)}</b> {e.path ? link(e.path) : null}
                    {e.to ? (
                      <>
                        {' '}
                        → {a === 'chmod' ? <code>{e.to}</code> : link(e.to)}
                      </>
                    ) : null}
                  </div>
                  <div className="flxfm-tags flxfm-muted">
                    <span title={e.when.label}>{e.when.relative}</span> · {e.user} · <ViaBadge via={e.via} t={t} />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
      {q.hasNextPage ? (
        <div className="flxfm-more">
          <Button type="button" variant="outline" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
            {t('load_more')}
          </Button>
        </div>
      ) : null}
    </>
  );
}

export interface UpJob {
  id: number;
  name: string;
  size: number;
  pct: number;
  state: 'queue' | 'run' | 'ok' | 'skip' | 'bad';
  msg: string;
}

export function UploadPanel({ jobs, onClose, t }: { jobs: UpJob[]; onClose: () => void; t: Translate }) {
  if (!jobs.length) return null;
  const done = jobs.filter((j) => j.state === 'ok' || j.state === 'skip' || j.state === 'bad').length;
  return (
    <section className="flxfm-float flxfm-uploads" aria-label={t('upload')}>
      <header>
        <strong role="status">{done < jobs.length ? t('uploading_n', done, jobs.length) : t('uploaded_n', jobs.length)}</strong>
        <IconBtn icon="x" size="icon-sm" label={t('close')} onClick={onClose} />
      </header>
      <ul>
        {jobs.map((j) => (
          <li key={j.id} data-state={j.state}>
            <span title={j.name}>{j.name}</span>
            <small>{j.state === 'skip' ? t('skipped') : j.state === 'bad' ? j.msg : j.size >= 0 ? size(j.size) : ''}</small>
            <Progress value={j.pct} tone={j.state === 'ok' ? 'success' : j.state === 'bad' ? 'danger' : 'default'} aria-label={j.name} />
          </li>
        ))}
      </ul>
    </section>
  );
}
