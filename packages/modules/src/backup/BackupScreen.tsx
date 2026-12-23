// Flux Backup › Backups. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write
// goes through the Flux Backup GraphQL operations (plugins/flx-backup/graphql/operations).
// Dashboard, backup list, detail with the size breakdown,
// settings, back up now, restore, delete, lock, chunked upload and the running job's progress.
import { guardNavigation } from '../leaveGuard';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxBackupCancel, FlxBackupDashboard, FlxBackupDelete, FlxBackupDetail, FlxBackupJobRead, FlxBackupList, FlxBackupRestoreStart, FlxBackupSettingsScreen, FlxBackupStart, FlxBackupStep } from '@fluxwp/graphql/operations';
import type { FlxBackupStartType } from '@fluxwp/graphql/types';
import { X } from 'lucide-react';
import { Check, Loading, Screen } from '@fluxwp/ui';
import { Button, DialogFooter, Field, Input, Progress } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Window } from '../window';
import { translator } from './i18n';
import { BackupCtx, bytes, errText, Note, type Ctx, type Health, type Job, type Page, type Row } from './shared';
import { Dashboard } from './Dashboard';
import { BackupDetail, BackupList } from './List';
import { Settings } from './Settings';
import './backup.css';

type Notice = { kind: 'success' | 'error'; text: string };

export function BackupScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Backup />
    </FlxGraphQLProvider>
  );
}

const startPage = (s?: string): Page => (s === 'list' || s === 'settings' ? s : s?.startsWith('detail:') ? (s as Page) : 'dashboard');

function Backup() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t, tn } = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [page, setPage] = useState<Page>(() => startPage(host.startPage));
  const [notice, setNotice] = useState<Notice | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [restoreRow, setRestoreRow] = useState<Row | null>(null);
  const [del, setDel] = useState<{ ids: string[]; then?: () => void } | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [jobOpen, setJobOpen] = useState(false);
  const info = useFlxQuery(FlxBackupSettingsScreen, {});
  const jobQ = useFlxQuery(FlxBackupJobRead, {});
  const health = info.data?.flxBackupHealth;

  const told = useCallback((text: string) => {
    setNotice({ kind: 'success', text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }, []);
  const failed = useCallback((e: unknown) => setNotice({ kind: 'error', text: errText(e, t) }), [t]);
  const refresh = useCallback(() => {
    for (const op of [FlxBackupDashboard, FlxBackupList, FlxBackupDetail, FlxBackupSettingsScreen]) void qc.invalidateQueries({ queryKey: flxQueryKey(scope, op) });
  }, [qc, scope]);

  // A job already running when the page opens (started elsewhere, or before a reload).
  const picked = useRef(false);
  useEffect(() => {
    const j = jobQ.data?.flxBackupJob;
    if (j && !picked.current) {
      picked.current = true;
      if (j.status === 'RUNNING') setJob(j);
    }
  }, [jobQ.data]);

  const step = useFlxMutation(FlxBackupStep, {});
  const finish = useCallback(
    (j: Job) => {
      refresh();
      if (j.status === 'DONE' && j.kind === 'BACKUP') told(t('Backup ready.') + (j.sizeLabel ? ' ' + j.sizeLabel : ''));
    },
    [refresh, told, t],
  );
  useEffect(() => {
    if (!job || job.status !== 'RUNNING') return;
    const timer = window.setTimeout(() => {
      step
        .mutateAsync({})
        .then((r) => r.flxBackupStep?.job ?? null)
        .catch(() => ajaxStep(job, health?.ajaxUrl, health?.nonce, i18n.language))
        .then((next) => {
          if (!next) return setJob((o) => (o ? { ...o, status: 'FAILED', error: t('An error occurred.') } : o));
          setJob(next);
          if (next.status !== 'RUNNING') finish(next);
        });
    }, 1300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  const start = useFlxMutation(FlxBackupStart, {
    onSuccess: (r) => {
      const p = r.flxBackupStart;
      if (p?.errors.length || !p?.job) return failed(new Error(p?.errors[0]?.message));
      setBackupOpen(false);
      setJob(p.job);
      setJobOpen(true);
    },
    onError: failed,
  });
  const restore = useFlxMutation(FlxBackupRestoreStart, {
    onSuccess: (r) => {
      const p = r.flxBackupRestoreStart;
      if (p?.errors.length || !p?.job) return failed(new Error(p?.errors[0]?.message));
      setRestoreRow(null);
      setJob(p.job);
      setJobOpen(true);
    },
    onError: failed,
  });
  const remove = useFlxMutation(FlxBackupDelete, {
    onSuccess: (r) => {
      const p = r.flxBackupDelete;
      if (p?.errors.length) return failed(new Error(p.errors[0]?.message));
      setDel(null);
      refresh();
      told(tn('%s backup deleted.', '%s backups deleted.', p?.deletedIds?.length ?? 0, String(p?.deletedIds?.length ?? 0)));
      del?.then?.();
    },
    onError: failed,
  });

  const busy = job?.status === 'RUNNING';
  const ctx: Ctx = {
    t,
    tn,
    lang: i18n.language,
    go: (p) => {
      setPage(p);
      setNotice(null);
    },
    openBackup: () => setBackupOpen(true),
    openRestore: setRestoreRow,
    askDelete: (ids, then) => setDel({ ids, then }),
    told,
    failed,
    busy,
    refresh,
  };

  const tabs: [Page, string][] = [
    ['dashboard', t('Dashboard')],
    ['list', t('Backups')],
    ['settings', t('Settings')],
  ];
  const current: Page = page.startsWith('detail:') ? 'list' : page;
  const lastRestore = health?.lastRestore;

  return (
    <BackupCtx.Provider value={ctx}>
      <Screen
        className="flxy-app flx-reui"
        width="wide"
        icon={host.appIcon}
        {...(page.startsWith('detail:') ? { backButton: { label: t('All backups'), onClick: () => ctx.go('list') } } : {})}
        title={t('Flux Backup')}
        subtitle={t('Automatic pre-update backups, scheduled backups and restore')}
        actions={
          current !== 'settings' && health ? (
            <>
              {current === 'list' && <Upload health={health} onDone={(id) => { refresh(); setPage(`detail:${id}`); }} onError={failed} t={t} lang={i18n.language} />}
              <Button type="button" size="lg" disabled={busy} onClick={() => setBackupOpen(true)}>
                {t('Back up now')}
              </Button>
            </>
          ) : null
        }
        tabs={tabs.map(([id, label]) => ({ id, label }))}
        tab={current}
        onTab={(p) => ctx.go(p)}
      >
        {health && !health.zipAvailable && <Note tone="destructive">{t('ZipArchive (PHP zip extension) is not available on the server.')}</Note>}
        {health && !health.writable && <Note tone="destructive">{t('The backup folder is not writable: %s', health.folder)}</Note>}
        {lastRestore && <Note tone="success">{lastRestore}</Note>}
        {notice && (
          <Note
            tone={notice.kind === 'error' ? 'destructive' : 'success'}
            action={
              <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Close')} onClick={() => setNotice(null)}>
                <X aria-hidden="true" />
              </Button>
            }
          >
            {notice.text}
          </Note>
        )}
        {job && !jobOpen && <JobNote t={t} job={job} lang={i18n.language} onOpen={() => setJobOpen(true)} onDismiss={() => setJob(null)} />}

        {page === 'dashboard' && <Dashboard />}
        {page === 'list' && <BackupList />}
        {page === 'settings' && <Settings />}
        {page.startsWith('detail:') && <BackupDetail id={page.slice(7)} onGone={() => ctx.go('list')} />}

        {backupOpen && health && <BackupDialog t={t} core={health.includeCoreDefault} busy={start.isPending} onClose={() => setBackupOpen(false)} onStart={(input) => start.mutate({ input })} />}
        {restoreRow && health && <RestoreDialog t={t} row={restoreRow} safety={health.safetyDefault} busy={restore.isPending} onClose={() => setRestoreRow(null)} onStart={(input) => restore.mutate({ input })} />}
        {del && (
          <Window title={t('Delete')} text={del.ids.length > 1 ? t('Permanently delete the selected backups?') : t('Permanently delete this backup?')} onClose={() => setDel(null)}>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDel(null)}>
                {t('Cancel')}
              </Button>
              <Button type="button" variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate({ input: { ids: del.ids } })}>
                {t('Delete')}
              </Button>
            </DialogFooter>
          </Window>
        )}
        {job && jobOpen && <JobDialog t={t} job={job} lang={i18n.language} onClose={() => setJobOpen(false)} onJob={setJob} onFail={failed} />}
        {!health && info.isLoading && <Loading />}
      </Screen>
    </BackupCtx.Provider>
  );
}

/** After a database restore the login session may be gone: step through admin-ajax with the job token. */
async function ajaxStep(job: Job, url?: string, nonce?: string, locale?: string): Promise<Job | null> {
  if (!url) return null;
  try {
    const body = new FormData();
    body.append('action', 'flxy_step');
    body.append('token', job.token);
    if (nonce) body.append('nonce', nonce);
    if (locale) body.append('locale', locale);
    const res = (await (await fetch(url, { method: 'POST', credentials: 'same-origin', body })).json()) as { success: boolean; data: Record<string, unknown> };
    if (!res.success) return null;
    const d = res.data;
    const status = String(d.status ?? '').toUpperCase();
    return {
      ...job,
      status: status === 'DONE' ? 'DONE' : status === 'FAILED' ? 'FAILED' : status === 'IDLE' ? 'IDLE' : 'RUNNING',
      phase: String(d.phase ?? job.phase),
      percent: Number(d.percent ?? job.percent),
      text: String(d.text ?? job.text),
      error: String(d.error ?? ''),
      cancelled: Boolean(d.cancelled),
      elapsed: Number(d.elapsed ?? 0),
      elapsedLabel: String(d.elapsed_h ?? job.elapsedLabel),
      eta: d.eta === null || d.eta === undefined ? null : Number(d.eta),
      etaLabel: String(d.eta_h ?? ''),
      sizeLabel: String(d.size_h ?? job.sizeLabel),
      result: String(d.result ?? job.result),
    };
  } catch {
    return null;
  }
}

function BackupDialog({ t, core, busy, onClose, onStart }: { t: Ctx['t']; core: boolean; busy: boolean; onClose: () => void; onStart: (i: { type: FlxBackupStartType; includeCore: boolean; label: string; lock: boolean }) => void }) {
  const [type, setType] = useState<FlxBackupStartType>('FULL');
  const [inc, setInc] = useState(core);
  const [label, setLabel] = useState('');
  const [lock, setLock] = useState(false);
  const opts: [FlxBackupStartType, string, string][] = [
    ['FULL', t('Full backup'), t('Database + wp-content (plugins, themes, uploads)')],
    ['DB', t('Database only'), t('Posts, pages, settings, users')],
    ['FILES', t('Files only'), t('The wp-content folder')],
  ];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onStart({ type, includeCore: type === 'FULL' && inc, label, lock });
  };
  return (
    <Window title={t('Back up now')} onClose={onClose}>
      <form className="flxy-stack" onSubmit={submit}>
        <Field group label={t('Backup type')}>
          <div className="flxy-choices">
            {opts.map(([v, title, sub]) => (
              <Check key={v} radio name="type" className="flxy-choice" checked={type === v} note={sub} onChange={() => setType(v)}>
                <strong>{title}</strong>
              </Check>
            ))}
          </div>
        </Field>
        {type === 'FULL' && (
          <Check checked={inc} onChange={setInc}>
            {t('Also include WordPress core files (wp-admin, wp-includes)')}
          </Check>
        )}
        <Field label={t('Description (optional)')}>
          <Input maxLength={120} value={label} placeholder={t('e.g. Before the theme change')} onChange={(e) => setLabel(e.target.value)} />
        </Field>
        <Check checked={lock} onChange={setLock}>
          {t('Lock: never delete automatically, even when the quota is full')}
        </Check>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {t('Start backup')}
          </Button>
        </DialogFooter>
      </form>
    </Window>
  );
}

function RestoreDialog({ t, row, safety, busy, onClose, onStart }: { t: Ctx['t']; row: Row; safety: boolean; busy: boolean; onClose: () => void; onStart: (i: { id: string; database: boolean; paths: string[]; safety: boolean }) => void }) {
  const r = row.restore;
  const [db, setDb] = useState(false);
  const [paths, setPaths] = useState<Set<string>>(new Set());
  const [safe, setSafe] = useState(safety);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState('');
  if (!r) return null;
  const mismatch = !!r.prefixInBackup && !!r.prefixOnSite && r.prefixInBackup !== r.prefixOnSite;
  const toggle = (path: string, on: boolean) =>
    setPaths((o) => {
      const n = new Set(o);
      if (on) n.add(path);
      else n.delete(path);
      return n;
    });
  const next = (e: FormEvent) => {
    e.preventDefault();
    if (!db && paths.size === 0) return setErr(t('Select at least one part.'));
    setErr('');
    setConfirm(true);
  };
  return (
    <Window title={t('Restore')} text={<strong>{r.title}</strong>} size="lg" onClose={onClose}>
      {r.foreignSite && <Note tone="warning" role="note">{t("This backup was taken on another site: %s. If you restore the database, the content comes from that site; this site's address (siteurl/home) is kept, but links to the old address inside the content are not changed automatically.", r.foreignSite)}</Note>}
      {mismatch && <Note tone="warning" role="note">{t("The table prefix in the backup (%1$s) differs from this site's prefix (%2$s); the database cannot be restored to this site, only files can be selected.", r.prefixInBackup ?? '', r.prefixOnSite ?? '')}</Note>}
      {confirm ? (
        <>
          <Note tone="warning" role="alert">{t('The selected parts will be returned to their state in the backup and their current state will be overwritten. Continue?')}</Note>
          <DialogFooter>
            <Button type="button" variant="outline" autoFocus onClick={() => setConfirm(false)}>
              {t('Cancel')}
            </Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => onStart({ id: row.id, database: db, paths: [...paths], safety: db && safe })}>
              {t('Start restore')}
            </Button>
          </DialogFooter>
        </>
      ) : (
        <form className="flxy-stack" onSubmit={next}>
          <div className="flxy-parts">
            {r.database && !mismatch && (
              <Check checked={db} onChange={setDb}>
                {t('Database (all tables)')}
              </Check>
            )}
            {r.groups.map((g) => (
              <Field key={g.key} group label={g.label}>
                {g.items.map((i) => (
                  <Check key={i.path} checked={paths.has(i.path)} onChange={(on) => toggle(i.path, on)}>
                    {i.label}
                  </Check>
                ))}
              </Field>
            ))}
          </div>
          {db && (
            <Check checked={safe} onChange={setSafe}>
              {t('First take a safety backup of the current database (recommended)')}
            </Check>
          )}
          <p className="flxy-sub">{t("The site address (siteurl/home), Flux Backup settings and the backup list are kept. Plugin and theme folders are replaced with their backed-up version; in other folders files are overwritten.")}</p>
          {err && <Note tone="destructive">{err}</Note>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit">{t('Start restore')}</Button>
          </DialogFooter>
        </form>
      )}
    </Window>
  );
}

/** How far a job is: the bar, the share and the time. */
function JobProgress({ job, lang, title }: { job: Job; lang: string; title: string }) {
  const share = Math.max(0, Math.min(100, Math.round(job.percent)));
  return (
    <>
      <Progress value={share} tone={job.status === 'FAILED' ? 'danger' : job.status === 'DONE' ? 'success' : 'default'} aria-label={title} />
      <p className="flxy-sub">
        {[new Intl.NumberFormat(lang, { style: 'percent' }).format(share / 100), job.elapsedLabel, job.etaLabel, job.status === 'DONE' ? job.sizeLabel : ''].filter(Boolean).join(' · ')}
      </p>
    </>
  );
}

/** The job in the page while its window is closed: also after a reload, from where it is. */
function JobNote({ t, job, lang, onOpen, onDismiss }: { t: Ctx['t']; job: Job; lang: string; onOpen: () => void; onDismiss: () => void }) {
  const running = job.status === 'RUNNING';
  const restore = job.kind === 'RESTORE';
  return (
    <Note
      tone={job.status === 'FAILED' ? 'destructive' : running ? 'warning' : 'success'}
      action={
        <Button type="button" variant="outline" size="sm" onClick={running ? onOpen : onDismiss}>
          {running ? t('Details') : t('Dismiss this notice.')}
        </Button>
      }
    >
      <span>{running ? (restore ? t('The restore has started in the background. Progress is shown in the toolbar indicator; do not change the site until it finishes.') : t('The backup is running in the background. Follow its progress in the toolbar indicator at the top; you can leave this page.')) : job.status === 'FAILED' ? t('Failed') + ': ' + job.error : restore ? job.result : t('Completed')}</span>
      {running && <JobProgress job={job} lang={lang} title={restore ? t('Restoring') : t('Backing up')} />}
    </Note>
  );
}

function JobDialog({ t, job, lang, onClose, onJob, onFail }: { t: Ctx['t']; job: Job; lang: string; onClose: () => void; onJob: (j: Job) => void; onFail: (e: unknown) => void }) {
  const cancel = useFlxMutation(FlxBackupCancel, {
    onSuccess: (r) => {
      if (r.flxBackupCancel?.job) onJob(r.flxBackupCancel.job);
    },
    onError: onFail,
  });
  const running = job.status === 'RUNNING';
  const restore = job.kind === 'RESTORE';
  const title = restore ? t('Restoring') : t('Backing up');
  return (
    <Window title={running ? title : job.status === 'FAILED' ? t('Failed') : t('Completed')} text={<strong>{job.title}</strong>} onClose={onClose}>
      <p role="status">{job.status === 'FAILED' ? job.error : job.status === 'DONE' && restore ? job.result : job.text || t('Starting…')}</p>
      <JobProgress job={job} lang={lang} title={title} />
      {running && <p className="flxy-sub">{restore ? t('Do not close this page until the restore finishes.') : t('You can keep this page open; if you close it, the job continues in the background.')}</p>}
      <DialogFooter>
        {running && (
          <Button type="button" variant="outline" disabled={cancel.isPending} onClick={() => cancel.mutate({})}>
            {t('Cancel')}
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose}>
          {t('Close')}
        </Button>
        {!running && restore && job.status === 'DONE' && (
          <Button type="button" onClick={() => window.location.reload()}>
            {t('Reload page')}
          </Button>
        )}
      </DialogFooter>
    </Window>
  );
}

/** Chunked upload (admin-ajax flxy_upload_*; a file stream does not go through GraphQL). */
function Upload({ health, onDone, onError, t, lang }: { health: Health; onDone: (id: string) => void; onError: (e: unknown) => void; t: Ctx['t']; lang: string }) {
  const [state, setState] = useState<{ name: string; pct: number; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);
  const uid = useRef('');
  const post = async (action: string, data: Record<string, string>) => {
    const body = new FormData();
    body.append('action', action);
    body.append('nonce', health.nonce);
    for (const [k, v] of Object.entries(data)) body.append(k, v);
    return (await (await fetch(health.ajaxUrl, { method: 'POST', credentials: 'same-origin', body })).json()) as { success: boolean; data: { message?: string; uid?: string; chunk?: number; received?: number; id?: string } };
  };
  const nf = (b: number) => bytes(b, lang);
  const fail = (msg?: string) => {
    if (uid.current) void post('flxy_upload_abort', { uid: uid.current });
    uid.current = '';
    setState(null);
    onError(new Error(t('Upload failed: %s', msg || t('An error occurred.'))));
  };
  const send = async (file: File, chunk: number, offset: number, tries: number): Promise<void> => {
    if (cancelled.current) return;
    if (offset >= file.size) {
      setState((s) => s && { ...s, pct: 100, text: t('Verifying…') });
      const res = await post('flxy_upload_finish', { uid: uid.current }).catch(() => null);
      if (!res?.success) return fail(res?.data?.message);
      uid.current = '';
      setState(null);
      onDone(String(res.data.id ?? ''));
      return;
    }
    const body = new FormData();
    body.append('action', 'flxy_upload_chunk');
    body.append('nonce', health.nonce);
    body.append('uid', uid.current);
    body.append('offset', String(offset));
    body.append('chunk', file.slice(offset, Math.min(file.size, offset + chunk)), 'chunk.bin');
    try {
      const res = (await (await fetch(health.ajaxUrl, { method: 'POST', credentials: 'same-origin', body })).json()) as { success: boolean; data: { message?: string; received?: number } };
      if (!res.success) {
        if (typeof res.data?.received === 'number' && tries < 3) return send(file, chunk, res.data.received, tries + 1);
        return fail(res.data?.message);
      }
      const got = res.data.received ?? offset;
      setState({ name: file.name, pct: (100 * got) / file.size, text: t('%1$s / %2$s', nf(got), nf(file.size)) });
      return send(file, chunk, got, 0);
    } catch {
      if (tries < 5 && !cancelled.current) {
        setState((s) => s && { ...s, text: t('Connection lost, retrying…') });
        await new Promise((r) => setTimeout(r, 1500 * (tries + 1)));
        return send(file, chunk, offset, tries + 1);
      }
      return fail();
    }
  };
  const pick = async (file: File | undefined) => {
    if (!file || state) return;
    if (!/\.zip$/i.test(file.name)) return onError(new Error(t('Only .zip backup files made with Flux Backup can be uploaded.')));
    cancelled.current = false;
    setState({ name: file.name, pct: 0, text: t('%1$s / %2$s', nf(0), nf(file.size)) });
    const res = await post('flxy_upload_start', { name: file.name, size: String(file.size) }).catch(() => null);
    if (!res?.success) return fail(res?.data?.message);
    uid.current = res.data.uid ?? '';
    await send(file, res.data.chunk || health.chunkSize || 2097152, 0, 0);
  };
  useEffect(() => {
    if (!state) return;
    return guardNavigation();
  }, [state]);
  return (
    <>
      <Button type="button" variant="outline" size="lg" disabled={!!state} onClick={() => file.current?.click()}>
        {t('Upload backup')}
      </Button>
      <input ref={file} type="file" hidden accept=".zip,application/zip" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      {state && (
        <Window title={t('Uploading %1$s…', state.name)} locked onClose={() => undefined}>
          <Progress value={Math.round(state.pct)} aria-label={t('Uploading %1$s…', state.name)} />
          <p className="flxy-sub" role="status">{state.text}</p>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                cancelled.current = true;
                if (uid.current) void post('flxy_upload_abort', { uid: uid.current });
                uid.current = '';
                setState(null);
              }}
            >
              {t('Cancel')}
            </Button>
          </DialogFooter>
        </Window>
      )}
    </>
  );
}
