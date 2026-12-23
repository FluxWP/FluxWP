// Flux Files dialogs: info, permissions, folder picker, preview, version history (with diff), settings.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  FlxFilesChmod,
  FlxFilesFile,
  FlxFilesRevert,
  FlxFilesSettingsUpdate,
  FlxFilesShare,
  FlxFilesSize,
  FlxFilesVersionContent,
  FlxFilesVersions,
} from '@fluxwp/graphql/operations';
import { Check } from '@fluxwp/ui';
import { Badge, Button, DialogFooter, Field, Input, Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { Note } from '../parts';
import { Window } from '../window';
import { Ic } from './icons';
import type { Translate } from './i18n';
import { Crumb, IconBtn, Sep, useDialogs } from './ui';
import { copyText, download, errText, loadFolder, ok, rawUrl, useEnv, type Settings } from './data';
import { base, diffLines, join, lower, size, type Item } from './util';

const flagText = (it: Item, t: Translate) => ({
  locked: it.locked ? t('locked_hint') : '',
  sensitive: it.sensitive ? t('sensitive_hint') : '',
  core: it.core ? t('core_hint') : '',
});

/* ------------------------------------------------------------------- diff */
export function DiffView({ a, b, t }: { a: string; b: string; t: Translate }) {
  const rows = useMemo(() => (a === b ? [] : diffLines(a, b)), [a, b]);
  if (a === b) return <p className="flxfm-muted">{t('no_changes')}</p>;
  const add = rows.filter((x) => x[0] === '+').length;
  const del = rows.filter((x) => x[0] === '-').length;
  return (
    <>
      <div className="flxfm-diffstat">
        <span data-diff="add">+{add}</span> <span data-diff="del">−{del}</span>
      </div>
      <pre className="flxfm-diff">
        {rows.map((x, i) => (
          <span key={i} data-diff={x[0] === '+' ? 'add' : x[0] === '-' ? 'del' : x[0] === '@' ? 'gap' : undefined}>
            {x[0] === '@' ? '⋯ ' + t('lines_same', x[1]) : x[0] + ' ' + x[1]}
            {'\n'}
          </span>
        ))}
      </pre>
    </>
  );
}

export function ViaBadge({ via, t }: { via: string | null; t: Translate }) {
  const v = via ? lower(via) : 'panel';
  return <Badge variant={v === 'ai' ? 'primary-light' : v === 'mcp' ? 'info-light' : 'secondary'}>{t('via_' + v)}</Badge>;
}

/* ------------------------------------------------------------------- info */
export function InfoDialog({ it, onClose, t }: { it: Item; onClose: () => void; t: Translate }) {
  const { client } = useEnv();
  const d = useDialogs();
  const [calc, setCalc] = useState<'idle' | 'busy' | string>('idle');
  const f = flagText(it, t);
  const rows: [string, ReactNode][] = [
    [t('col_name'), it.name],
    [t('location'), <code key="l">{it.path || '/'}</code>],
    [t('type'), it.isDir ? t('folder') : (it.extension ? it.extension.toUpperCase() + ' · ' : '') + t('kind_' + lower(it.kind))],
    [
      t('col_size'),
      it.isDir ? (
        calc === 'idle' ? (
          <Button
            type="button"
            variant="link"
            size={null}
            onClick={() => {
              setCalc('busy');
              client
                .request(FlxFilesSize, { path: it.path })
                .then((r) => {
                  const z = r.flxFilesSize;
                  setCalc(size(z.bytes) + ' · ' + t('files_n', z.files) + (z.partial ? ' · ' + t('partial') : ''));
                })
                .catch((e) => {
                  setCalc('idle');
                  d.toast(errText(e, t('error')), 'bad');
                });
            }}
          >
            {t('calculate')}
          </Button>
        ) : calc === 'busy' ? (
          t('calculating')
        ) : (
          calc
        )
      ) : (
        size(it.size)
      ),
    ],
    [t('col_modified'), <span key="m">{it.modified.label} <span className="flxfm-muted">· {it.modified.relative}</span></span>],
    [t('col_perms'), <span key="p"><code>{it.permissions}</code>{it.writable ? '' : <> <Badge variant="warning-light">{t('not_writable')}</Badge></>}</span>],
  ];
  const notes = [f.locked && 'locked', f.sensitive && 'sensitive', f.core && 'core', it.shared && 'shared'].filter(Boolean);
  return (
    <Window title={it.isDir ? t('folder_info') : t('file_info')} onClose={onClose}>
      <dl className="flxfm-dl">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        {notes.length ? (
          <div>
            <dt>{t('notes')}</dt>
            <dd className="flxfm-tags">
              {f.locked ? <Badge variant="secondary"><Ic n="lock" />{f.locked}</Badge> : null}
              {f.sensitive ? <Badge variant="warning-light"><Ic n="shield" />{f.sensitive}</Badge> : null}
              {f.core ? <Badge variant="secondary">{f.core}</Badge> : null}
              {it.shared ? <Badge variant="success-light"><Ic n="globe" /><span>{t('shared_title')} · <code>[flx_files folder="{it.path}"]</code></span></Badge> : null}
            </dd>
          </div>
        ) : null}
      </dl>
    </Window>
  );
}

/* ------------------------------------------------------------ permissions */
export function PermsDialog({ it, onClose, onDone, t }: { it: Item; onClose: () => void; onDone: () => void; t: Translate }) {
  const { client } = useEnv();
  const d = useDialogs();
  const [mode, setMode] = useState(it.permissions.slice(-3));
  const who = [t('perm_owner'), t('perm_group'), t('perm_public')];
  const what: [number, string][] = [[4, t('perm_read')], [2, t('perm_write')], [1, t('perm_exec')]];
  const digit = (i: number): number => parseInt(mode[i] ?? '0', 10) || 0;
  const flip = (i: number, v: number) => {
    const ds = [0, 1, 2].map(digit);
    ds[i] = (ds[i] ?? 0) ^ v;
    setMode(ds.join(''));
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    client.request(FlxFilesChmod, { input: { path: it.path, mode } }).then((r) => {
      ok(r.flxFilesChmod);
      d.toast(t('saved'));
      onClose();
      onDone();
    }).catch((e) => d.toast(errText(e, t('error')), 'bad'));
  };
  return (
    <Window title={t('permissions')} text={it.path} onClose={onClose}>
      <form className="flxfm-form" onSubmit={save}>
        <Table aria-label={t('permissions')} className="flxfm-perm">
          <TableHeader>
            <TableRow>
              <TableHead />
              {what.map((w) => (
                <TableHead key={w[0]} scope="col">
                  {w[1]}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {who.map((w, i) => (
              <TableRow key={w}>
                <TableHead scope="row">{w}</TableHead>
                {what.map((x) => (
                  <TableCell key={x[0]}>
                    <Check aria-label={w + ': ' + x[1]} checked={Boolean(digit(i) & x[0])} onChange={() => flip(i, x[0])} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Field label={t('perm_numeric')} help={t('perm_hint')}>
          <Input type="text" className="flxfm-octal" inputMode="numeric" maxLength={3} value={mode} onChange={(e) => setMode(e.target.value.replace(/[^0-7]/g, ''))} />
        </Field>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={!/^[0-7]{3}$/.test(mode)}>
            {t('save')}
          </Button>
        </DialogFooter>
      </form>
    </Window>
  );
}

/* ----------------------------------------------------------- folder picker */
export function PickFolder({ title, start, onPick, onClose, t }: { title: string; start: string; onPick: (dest: string) => void; onClose: () => void; t: Translate }) {
  const { client, cfg, scope } = useEnv();
  const [cur, setCur] = useState(start);
  const q = useQuery({ queryKey: [scope, 'files-pick', cur], queryFn: ({ signal }) => loadFolder(client, cur, { foldersOnly: true }, signal) });
  const parts = cur ? cur.split('/') : [];
  let acc = '';
  return (
    <Window title={title} onClose={onClose}>
      <nav className="flxfm-crumbs is-wrap" aria-label={t('folder')}>
        <Crumb current={!cur} onClick={() => setCur('')}>
          {cfg.rootName}
        </Crumb>
        {parts.map((x) => {
          acc = join(acc, x);
          const to = acc;
          return (
            <span key={to} className="flxfm-part">
              <Sep />
              <Crumb current={to === cur} onClick={() => setCur(to)}>
                {x}
              </Crumb>
            </span>
          );
        })}
      </nav>
      <ul className="flxfm-pick">
        {q.isPending ? <li className="flxfm-muted">{t('loading')}</li> : null}
        {q.isError ? <li className="flxfm-err">{errText(q.error, t('error'))}</li> : null}
        {q.data && !q.data.items.length ? <li className="flxfm-muted">{t('no_subfolders')}</li> : null}
        {q.data?.items
          .filter((i) => i.isDir)
          .map((i) => (
            <li key={i.path}>
              <Button type="button" variant="ghost" className="flxfm-line" onClick={() => setCur(i.path)}>
                <Ic n="folder" />
                {i.name}
              </Button>
            </li>
          ))}
      </ul>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t('cancel')}
        </Button>
        <Button
          type="button"
          onClick={() => {
            onClose();
            onPick(cur);
          }}
        >
          {t('choose_here')}
        </Button>
      </DialogFooter>
    </Window>
  );
}

/* ---------------------------------------------------------------- preview */
export function Preview({ list, index, onClose, t }: { list: Item[]; index: number; onClose: () => void; t: Translate }) {
  const { cfg } = useEnv();
  const [i, setI] = useState(index);
  const x = list[i];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setI((v) => Math.max(0, v - 1));
      if (e.key === 'ArrowRight') setI((v) => Math.min(list.length - 1, v + 1));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [list.length]);
  if (!x) return null;
  const u = rawUrl(cfg, x.path);
  const kind = x.kind;
  return (
    <Window title={x.name} size="full" className="flxfm-preview" onClose={onClose}>
      <div className="flxfm-pv">
        {kind === 'IMAGE' ? <img src={u} alt="" /> : kind === 'VIDEO' ? <video src={u} controls autoPlay playsInline /> : kind === 'AUDIO' ? <audio src={u} controls autoPlay /> : <iframe src={u} title={x.name} />}
      </div>
      <div className="flxfm-pv-foot">
        <span className="flxfm-muted">
          {size(x.size)} · {x.modified.relative}
          {list.length > 1 ? ` · ${i + 1}/${list.length}` : ''}
        </span>
        <IconBtn icon="left" variant="outline" label={t('previous')} disabled={i <= 0} onClick={() => setI(i - 1)} />
        <IconBtn icon="right" variant="outline" label={t('next')} disabled={i >= list.length - 1} onClick={() => setI(i + 1)} />
        <Button type="button" variant="outline" onClick={() => download(cfg, [x.path])}>
          <Ic n="download" />
          {t('download')}
        </Button>
      </div>
    </Window>
  );
}

/* ---------------------------------------------------------------- versions */
export function VersionsDialog({ path, current, settings, onClose, onRestored, t }: { path: string; current?: () => string; settings: Settings; onClose: () => void; onRestored: () => void; t: Translate }) {
  const { client, scope } = useEnv();
  const d = useDialogs();
  const [sel, setSel] = useState<string | null>(null);
  const list = useQuery({ queryKey: [scope, 'files-versions', path], queryFn: () => client.request(FlxFilesVersions, { path }).then((r) => r.flxFilesVersions) });
  useEffect(() => {
    if (!sel && list.data?.[0]) setSel(list.data[0].id);
  }, [list.data, sel]);
  const both = useQuery({
    queryKey: [scope, 'files-version', path, sel],
    enabled: !!sel,
    queryFn: async () => {
      const old = await client.request(FlxFilesVersionContent, { path, versionId: sel ?? '' });
      const now = current ? current() : ((await client.request(FlxFilesFile, { path })).flxFilesFile.content ?? '');
      return { old: old.flxFilesVersionContent ?? '', now };
    },
  });
  const revert = async () => {
    if (!sel) return;
    if (!(await d.confirm({ title: t('restore_version'), message: t('restore_version_msg'), ok: t('restore_version') }))) return;
    try {
      ok((await client.request(FlxFilesRevert, { input: { path, versionId: sel } })).flxFilesRevert);
      d.toast(t('restored'));
      onClose();
      onRestored();
    } catch (e) {
      d.toast(errText(e, t('error')), 'bad');
    }
  };
  return (
    <Window title={t('versions') + ' · ' + base(path)} text={t('versions_hint', settings.versions)} size="full" onClose={onClose}>
      <div className="flxfm-vers">
        <ul className="flxfm-vlist">
          {list.isPending ? <li className="flxfm-muted">{t('loading')}</li> : null}
          {list.data && !list.data.length ? <li className="flxfm-muted">{t('no_versions')}</li> : null}
          {list.data?.map((v) => (
            <li key={v.id}>
              <Button type="button" variant="ghost" size={null} className="flxfm-line flxfm-version" aria-pressed={sel === v.id} onClick={() => setSel(v.id)}>
                <strong title={v.saved.label}>{v.saved.relative}</strong>
                <span className="flxfm-muted">
                  {v.user} · <ViaBadge via={v.via} t={t} /> · {size(v.size)}
                </span>
              </Button>
            </li>
          ))}
        </ul>
        <div>
          {sel && both.isPending ? <p className="flxfm-muted">{t('loading')}</p> : null}
          {both.isError ? <Note tone="destructive">{errText(both.error, t('error'))}</Note> : null}
          {both.data ? (
            <>
              <div className="flxfm-vact">
                <span className="flxfm-muted">{t('diff_vs_current')}</span>
                <Button type="button" onClick={revert}>
                  <Ic n="restore" />
                  {t('restore_version')}
                </Button>
              </div>
              <DiffView a={both.data.old} b={both.data.now} t={t} />
            </>
          ) : null}
        </div>
      </div>
    </Window>
  );
}

/* ----------------------------------------------------------------- settings */
export function SettingsDialog({ onClose, onSaved, t }: { onClose: () => void; onSaved: () => void; t: Translate }) {
  const { client, settings: s } = useEnv();
  const d = useDialogs();
  const [f, setF] = useState({ showHidden: s.showHidden, mcpWrite: s.mcpWrite, aiCode: s.aiCode, trashDays: String(s.trashDays), versions: String(s.versions), quotaGb: String(s.quotaGb || 0) });
  const [shared, setShared] = useState(s.shared);
  const sw = (k: 'showHidden' | 'mcpWrite' | 'aiCode', label: string, desc: string) => (
    <Check switch checked={f[k]} onChange={(v) => setF({ ...f, [k]: v })} note={desc}>
      <strong>{label}</strong>
    </Check>
  );
  const num = (k: 'trashDays' | 'versions' | 'quotaGb', label: string, desc: string, max?: number) => (
    <div className="flxfm-num">
      <Label htmlFor={'flxfm-set-' + k}>
        <strong>{label}</strong>
        <small>{desc}</small>
      </Label>
      <Input id={'flxfm-set-' + k} type="number" min={0} max={max} step={1} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const risky = (f.mcpWrite && !s.mcpWrite) || (f.aiCode && !s.aiCode);
    if (risky && !(await d.confirm({ title: t('set_ai'), message: t('set_risky'), ok: t('save'), danger: true }))) return;
    try {
      ok(
        (
          await client.request(FlxFilesSettingsUpdate, {
            input: { settings: { showHidden: f.showHidden, mcpWrite: f.mcpWrite, aiCode: f.aiCode, trashDays: Number(f.trashDays) || 0, versions: Number(f.versions) || 0, quotaGb: Number(f.quotaGb) || 0 } },
          })
        ).flxFilesSettingsUpdate,
      );
      d.toast(t('saved'));
      onClose();
      onSaved();
    } catch (err) {
      d.toast(errText(err, t('error')), 'bad');
    }
  };
  const unshare = async (p: string) => {
    try {
      ok((await client.request(FlxFilesShare, { input: { path: p, on: false } })).flxFilesShare);
      setShared((l) => l.filter((x) => x !== p));
      onSaved();
    } catch (e) {
      d.toast(errText(e, t('error')), 'bad');
    }
  };
  return (
    <Window title={t('settings')} onClose={onClose}>
      <form className="flxfm-form" onSubmit={save}>
        <h3>{t('set_view')}</h3>
        {sw('showHidden', t('set_hidden'), t('set_hidden_d'))}
        {num('quotaGb', t('set_quota'), t('set_quota_d'))}
        <h3>{t('set_safety')}</h3>
        {num('trashDays', t('set_trash'), t('set_trash_d'), 365)}
        {num('versions', t('set_versions'), t('set_versions_d'), 50)}
        <h3>{t('set_ai')}</h3>
        <p className="flxfm-muted">{t('set_ai_d')}</p>
        {sw('mcpWrite', t('set_mcp'), t('set_mcp_d'))}
        {sw('aiCode', t('set_code'), t('set_code_d'))}
        <h3>{t('set_shared')}</h3>
        <p className="flxfm-muted">{t('set_shared_d')}</p>
        {shared.length ? (
          <ul className="flxfm-shared">
            {shared.map((p) => (
              <li key={p}>
                <code>[flx_files folder="{p}"]</code>
                <IconBtn icon="copy" size="icon-sm" label={t('copy')} onClick={() => copyText(`[flx_files folder="${p}"]`, () => d.toast(t('copied')))} />
                <IconBtn icon="x" size="icon-sm" variant="destructive" label={t('unshare')} onClick={() => unshare(p)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="flxfm-muted">{t('set_shared_none')}</p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit">{t('save')}</Button>
        </DialogFooter>
      </form>
    </Window>
  );
}
