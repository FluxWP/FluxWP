// Workspace panel beside the chat: this chat's folder, the assistant's changes (commits and change requests with diffs), access settings.
import { Check, ChevronRight, ExternalLink, File as FileIcon, Folder, GitCommit, GitPullRequest, RefreshCw, Shield, X, ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Check as Choice, Loading } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Button, Field, Segmented, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@fluxwp/ui/reui';
import { ConfirmDialog, useAi } from '../common';
import type { ChatApi } from './api';
import { Markdown } from './Markdown';
import type { Boot, Change, ChangeFile, WsFile, WsItem, WsState } from './types';

export type WsTab = 'files' | 'changes' | 'settings';

/** Line diff: common head/tail trimmed, the middle by LCS (huge middles: all removed / all added). */
export function diffLines(a: string | null | undefined, b: string | null | undefined): Array<[string, string]> {
  const A = a == null ? [] : String(a).split('\n');
  const B = b == null ? [] : String(b).split('\n');
  if (a == null) return B.map((l) => ['+', l]);
  if (b == null) return A.map((l) => ['-', l]);
  let s = 0;
  let ea = A.length;
  let eb = B.length;
  const out: Array<[string, string]> = [];
  const tail: Array<[string, string]> = [];
  while (s < ea && s < eb && A[s] === B[s]) {
    out.push([' ', A[s] ?? '']);
    s++;
  }
  while (ea > s && eb > s && A[ea - 1] === B[eb - 1]) {
    tail.unshift([' ', A[ea - 1] ?? '']);
    ea--;
    eb--;
  }
  const n = ea - s;
  const m = eb - s;
  if (n * m > 4000000) {
    for (let i = s; i < ea; i++) out.push(['-', A[i] ?? '']);
    for (let j = s; j < eb; j++) out.push(['+', B[j] ?? '']);
    return out.concat(tail);
  }
  const L: Uint32Array[] = [];
  for (let x = n; x >= 0; x--) L[x] = new Uint32Array(m + 1);
  for (let x = n - 1; x >= 0; x--)
    for (let y = m - 1; y >= 0; y--) (L[x] as Uint32Array)[y] = A[s + x] === B[s + y] ? ((L[x + 1] as Uint32Array)[y + 1] ?? 0) + 1 : Math.max((L[x + 1] as Uint32Array)[y] ?? 0, (L[x] as Uint32Array)[y + 1] ?? 0);
  let x = 0;
  let y = 0;
  while (x < n && y < m) {
    if (A[s + x] === B[s + y]) {
      out.push([' ', A[s + x] ?? '']);
      x++;
      y++;
    } else if (((L[x + 1] as Uint32Array)[y] ?? 0) >= ((L[x] as Uint32Array)[y + 1] ?? 0)) out.push(['-', A[s + x++] ?? '']);
    else out.push(['+', B[s + y++] ?? '']);
  }
  while (x < n) out.push(['-', A[s + x++] ?? '']);
  while (y < m) out.push(['+', B[s + y++] ?? '']);
  return out.concat(tail);
}

function Diff({ f }: { f: ChangeFile }) {
  const { t } = useAi();
  const rows = useMemo(() => {
    if (f.big) return null;
    const d = diffLines(f.before, f.after);
    const keep: boolean[] = [];
    d.forEach((r, i) => {
      if (r[0] !== ' ') for (let k = Math.max(0, i - 3); k <= Math.min(d.length - 1, i + 3); k++) keep[k] = true;
    });
    const out: Array<{ k: string; op: string; a: number | ''; b: number | ''; text: string }> = [];
    let na = 0;
    let nb = 0;
    let gap = false;
    d.forEach((r, i) => {
      const op = r[0];
      if (op !== '+') na++;
      if (op !== '-') nb++;
      if (!keep[i]) {
        gap = true;
        return;
      }
      if (gap && out.length) out.push({ k: 'g' + i, op: 'gap', a: '', b: '', text: '⋯' });
      gap = false;
      out.push({ k: String(i), op, a: op === '+' ? '' : na, b: op === '-' ? '' : nb, text: r[1] });
    });
    return out;
  }, [f]);
  if (!rows) return <div className="flxai-empty">{t('The file is too large to show a diff.')}</div>;
  if (!rows.length) return <div className="flxai-empty">{t('No difference.')}</div>;
  return (
    <div className="flxai-diff">
      {rows.map((r) => (
        <div key={r.k} className={'flxai-dln' + (r.op === '+' ? ' is-add' : r.op === '-' ? ' is-del' : r.op === 'gap' ? ' is-gap' : '')}>
          <i>{r.a}</i>
          <i>{r.b}</i>
          <b>{r.op === 'gap' ? '' : r.op}</b>
          <code>{r.text}</code>
        </div>
      ))}
    </div>
  );
}

/* WordPress' CodeMirror (same as Flux Files), loaded when first needed. */
type CMInst = { getValue: () => string; on: (ev: string, fn: () => void) => void; addKeyMap: (m: Record<string, () => void>) => void; refresh: () => void; getWrapperElement: () => HTMLElement; focus: () => void };
type CMLib = (el: HTMLElement, opts: Record<string, unknown>) => CMInst;
let cmPromise: Promise<CMLib | null> | null = null;
const cmLib = (): CMLib | null => ((window as unknown as { wp?: { CodeMirror?: CMLib } }).wp?.CodeMirror ?? null);
function loadCm(boot: Boot | null): Promise<CMLib | null> {
  const lib = cmLib();
  if (lib) return Promise.resolve(lib);
  const cm = boot?.cm;
  if (!cm?.js) return Promise.resolve(null);
  if (!cmPromise) {
    cmPromise = new Promise<CMLib | null>((res) => {
      const w = window as unknown as { wp?: object };
      w.wp = w.wp || {};
      if (cm.css && !document.querySelector('link[data-flxai-cm]')) {
        const l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = cm.css;
        l.setAttribute('data-flxai-cm', '1');
        document.head.appendChild(l);
      }
      const sc = document.createElement('script');
      sc.src = cm.js;
      sc.onload = () => res(cmLib());
      sc.onerror = () => res(null);
      document.head.appendChild(sc);
    });
  }
  return cmPromise;
}
const CM_MODES: Record<string, string> = { php: 'application/x-httpd-php', js: 'text/javascript', mjs: 'text/javascript', jsx: 'text/jsx', ts: 'text/typescript', json: 'application/json', css: 'text/css', scss: 'text/x-scss', html: 'text/html', htm: 'text/html', svg: 'application/xml', xml: 'application/xml', md: 'text/x-gfm', markdown: 'text/x-gfm', sql: 'text/x-mysql', yml: 'text/x-yaml', yaml: 'text/x-yaml', sh: 'text/x-sh', diff: 'text/x-diff' };

function Code({ boot, path, value, edit, onChange, onSave }: { boot: Boot | null; path: string; value: string; edit: boolean; onChange: (v: string) => void; onSave: () => void }) {
  const slot = useRef<HTMLDivElement>(null);
  const [lib, setLib] = useState<CMLib | null>(cmLib());
  const cb = useRef({ onChange, onSave });
  cb.current = { onChange, onSave };
  useEffect(() => {
    let live = true;
    void loadCm(boot).then((l) => live && setLib(() => l));
    return () => {
      live = false;
    };
  }, [boot]);
  useEffect(() => {
    if (!lib || !slot.current) return;
    const ext = (path.split('.').pop() ?? '').toLowerCase();
    const cm = lib(document.createElement('div'), { value, mode: CM_MODES[ext] ?? 'text/plain', lineNumbers: true, lineWrapping: true, readOnly: !edit, indentWithTabs: true, tabSize: 4, indentUnit: 4, styleActiveLine: edit });
    cm.on('change', () => cb.current.onChange(cm.getValue()));
    const save = () => cb.current.onSave();
    cm.addKeyMap({ 'Ctrl-S': save, 'Cmd-S': save });
    const wrap = cm.getWrapperElement();
    slot.current.appendChild(wrap);
    cm.refresh();
    if (edit) cm.focus();
    return () => wrap.remove();
    // The editor is re-created per file and mode; typing does not rebuild it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib, path, edit]);
  if (lib) return <div ref={slot} className="flxai-cm" />;
  if (edit)
    return (
      <Textarea
        className="flxai-ws-edit"
        aria-label={path}
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 's') {
            e.preventDefault();
            onSave();
          }
        }}
      />
    );
  return (
    <div className="flxai-diff is-view">
      {value.split('\n').map((l, i) => (
        <div key={i} className="flxai-dln">
          <i>{i + 1}</i>
          <code>{l}</code>
        </div>
      ))}
    </div>
  );
}

interface View {
  path: string;
  file?: WsFile;
  err?: string;
  mode: 'preview' | 'code' | 'edit';
  draft: string | null;
  stamp: number;
}

export interface WsFocus {
  change?: number;
  report?: string;
  n: number;
}

export function Workspace({ api, boot, chatId, tab, setTab, focus, reloadKey, onClose, onDecided, rest }: { api: ChatApi; boot: Boot | null; chatId: number; tab: WsTab; setTab: (t: WsTab) => void; focus: WsFocus; reloadKey: number; onClose: () => void; onDecided: () => void; rest: boolean }) {
  const { t, tn, num, md } = useAiWs();
  const [data, setData] = useState<WsState | null>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [kids, setKids] = useState<Record<string, WsItem[] | 'load' | { err: string }>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [view, setView] = useState<View | null>(null);
  const [openCh, setOpenCh] = useState<Record<number, boolean>>({});
  const [detail, setDetail] = useState<Record<number, Change | { err: string }>>({});
  const [asking, setAsking] = useState<number | null>(null);
  const [access, setAccess] = useState<'workspace' | 'site'>('workspace');
  const [folders, setFolders] = useState('');
  const noteT = useRef(0);
  const flash = (m: string, ms = 0) => {
    setNote(m);
    window.clearTimeout(noteT.current);
    if (ms) noteT.current = window.setTimeout(() => setNote(''), ms);
  };
  const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

  const loadDetail = useCallback(
    (id: number) => {
      api.change(id).then((r) => setDetail((d) => ({ ...d, [id]: r }))).catch((e: unknown) => setDetail((d) => ({ ...d, [id]: { err: msg(e) } })));
    },
    [api],
  );
  const loadKids = useCallback(
    (path: string) => {
      setKids((k) => ({ ...k, [path]: k[path] ?? 'load' }));
      api.wsList(chatId, path).then((r) => setKids((k) => ({ ...k, [path]: r.items }))).catch((e: unknown) => setKids((k) => ({ ...k, [path]: { err: msg(e) } })));
    },
    [api, chatId],
  );

  // Chat switched: everything starts over.
  useEffect(() => {
    setData(null);
    setKids({});
    setOpen({});
    setView(null);
    setOpenCh({});
    setDetail({});
    setErr('');
    setNote('');
  }, [chatId]);

  // Load / refresh (after every turn).
  useEffect(() => {
    if (!chatId) return;
    let live = true;
    api
      .ws(chatId)
      .then((d) => {
        if (!live) return;
        setData(d);
        setAccess(d.access);
        setFolders(d.folders.join('\n'));
        setDetail({});
        setOpenCh((o) => {
          Object.keys(o).forEach((k) => o[+k] && loadDetail(+k));
          return o;
        });
        setOpen((o) => {
          Object.keys(o).forEach((p) => o[p] && loadKids(p));
          return o;
        });
      })
      .catch((e: unknown) => live && setErr(msg(e)));
    return () => {
      live = false;
    };
  }, [api, chatId, reloadKey, loadDetail, loadKids]);

  const openFile = useCallback(
    (path: string, mode: View['mode']) => {
      setView({ path, mode, draft: null, stamp: Date.now() });
      api.wsFile(chatId, path).then((file) => setView((v) => (v && v.path === path ? { ...v, file } : v))).catch((e: unknown) => setView((v) => (v && v.path === path ? { ...v, err: msg(e) } : v)));
    },
    [api, chatId],
  );

  // A chat link (change / report) was clicked.
  useEffect(() => {
    if (!focus.n) return;
    if (focus.change) {
      setTab('changes');
      setOpenCh((o) => ({ ...o, [focus.change as number]: true }));
      loadDetail(focus.change);
    } else if (focus.report) {
      setTab('files');
      openFile(focus.report, 'preview');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus.n]);

  const decide = (id: number, merge: boolean, path?: string) => {
    if (busy) return;
    setBusy(true);
    flash('');
    api
      .decideChange(id, merge, path)
      .then((r) => {
        setBusy(false);
        const n: string[] = [];
        if (r.conflicts?.length) n.push(t('The file changed in the meantime and was not applied: %s', r.conflicts.join(', ')));
        if (r.errors) Object.entries(r.errors).forEach(([p, m]) => n.push(p + ': ' + m));
        flash(n.join(' · '));
        setOpenCh((o) => ({ ...o, [id]: true }));
        void api.ws(chatId).then((d) => {
          setData(d);
          setDetail({});
          loadDetail(id);
        });
        if (r.change.status !== 'open') onDecided();
      })
      .catch((e: unknown) => {
        setBusy(false);
        flash(msg(e));
      });
  };

  const save = () => {
    const v = view;
    if (!v?.file || v.draft == null || busy) return;
    const txt = v.draft;
    setBusy(true);
    api
      .wsSave(chatId, v.path, txt)
      .then(() => {
        setBusy(false);
        setView((x) => (x && x.file ? { ...x, file: { ...x.file, content: txt }, draft: null } : x));
        flash(t('Saved.'), 2000);
      })
      .catch((e: unknown) => {
        setBusy(false);
        flash(msg(e));
      });
  };

  const saveSettings = () => {
    setBusy(true);
    api
      .wsSettings(chatId, access, folders)
      .then((d) => {
        setBusy(false);
        setData(d);
        flash(t('Saved.'), 2500);
      })
      .catch((e: unknown) => {
        setBusy(false);
        flash(msg(e));
      });
  };

  const pending = data ? data.changes.filter((c) => c.kind === 'pr' && c.status === 'open') : [];

  const tree = (items: WsItem[] | 'load' | { err: string } | undefined, depth: number): ReactElement | null => {
    if (items === 'load' || !items) return <Loading />;
    if ('err' in items) return <div className="flxai-empty">{items.err}</div>;
    if (!items.length) return depth ? <div className="flxai-ws-row flxai-note" style={{ ['--d' as string]: depth }}>{t('Empty folder')}</div> : null;
    return (
      <>
        {items.map((it) => {
          const dir = it.type === 'dir';
          const on = dir && open[it.path];
          return (
            <div key={it.path}>
              <Button
                type="button"
                variant="ghost"
                size={null}
                className="flxai-ws-row"
                aria-expanded={dir ? !!on : undefined}
                style={{ ['--d' as string]: depth }}
                onClick={() => {
                  if (dir) {
                    setOpen((o) => ({ ...o, [it.path]: !o[it.path] }));
                    if (!open[it.path]) loadKids(it.path);
                  } else openFile(it.path, /\.(md|markdown|html?)$/i.test(it.path) ? 'preview' : 'code');
                }}
              >
                <span className="car">{dir ? <ChevronRight size={12} /> : null}</span>
                {dir ? <Folder size={14} /> : <FileIcon size={14} />}
                <span className="nm">{it.name}</span>
                <small>{dir ? (it.count != null ? it.count : '') : it.ago}</small>
              </Button>
              {on && tree(kids[it.path], depth + 1)}
            </div>
          );
        })}
      </>
    );
  };

  const opLabel = (op: string) => ({ add: t('added'), edit: t('changed'), delete: t('deleted') })[op] ?? op;
  const status = (c: Change) => {
    const m: Record<string, [string, 'secondary' | 'warning-light' | 'success-light']> = {
      open: [t('Waiting for approval'), 'warning-light'],
      merged: [t('Merged'), 'success-light'],
      rejected: [t('Rejected'), 'secondary'],
      partial: [t('Partly merged'), 'success-light'],
      done: [t('Saved'), 'secondary'],
    };
    const x = m[c.status];
    return <Badge variant={x?.[1] ?? 'secondary'}>{x?.[0] ?? c.status}</Badge>;
  };
  const inFiles = (href: string) => (
    <Button asChild variant="ghost" size="icon-xs">
      <a href={href} target="_blank" rel="noopener" title={t('Open in Flux Files')} aria-label={t('Open in Flux Files')}>
        <ExternalLink aria-hidden="true" />
      </a>
    </Button>
  );

  const filesTab = () => {
    if (!data) return null;
    if (view) {
      const f = view.file;
      const isHtml = /\.html?$/i.test(view.path);
      const isMd = isHtml || /\.(md|markdown)$/i.test(view.path);
      const modes: View['mode'][] = [...(isMd ? (['preview'] as const) : []), ...(f?.editable ? (['edit'] as const) : isMd ? (['code'] as const) : [])];
      const dirty = view.draft != null && f && view.draft !== f.content;
      const viewUrl = boot?.view && rest ? `${boot.view.url.replace('%d', String(chatId))}${boot.view.url.includes('?') ? '&' : '?'}path=${encodeURIComponent(view.path)}&_wpnonce=${encodeURIComponent(boot.view.nonce)}&v=${view.stamp}` : '';
      return (
        <>
          <div className="flxai-ws-path">
            <Button type="button" variant="ghost" size="icon-xs" title={t('Back')} aria-label={t('Back')} onClick={() => setView(null)}>
              <ArrowLeft aria-hidden="true" className="flxai-flip" />
            </Button>
            <code>{view.path}</code>
            {f?.files && inFiles(f.files)}
          </div>
          {view.err ? (
            <div className="flxai-empty">{view.err}</div>
          ) : !f ? (
            <Loading />
          ) : (
            <>
              {(modes.length > 1 || f.editable) && (
                <div className="flxai-ws-vbar">
                  <Segmented size="sm" value={view.mode} onValueChange={(m) => setView({ ...view, mode: m })} options={modes.map((m) => ({ value: m, label: { preview: t('Preview'), code: t('Code'), edit: t('Edit') }[m] }))} aria-label={view.path} />
                  {view.mode === 'edit' && (
                    <>
                      <span className="flxai-grow" />
                      {dirty && (
                        <Button type="button" variant="outline" size="sm" onClick={() => setView({ ...view, draft: null })}>
                          {t('Discard')}
                        </Button>
                      )}
                      <Button type="button" size="sm" disabled={!dirty || busy} onClick={save}>
                        {t('Save')}
                      </Button>
                    </>
                  )}
                </div>
              )}
              {view.mode === 'preview' && isHtml ? (
                viewUrl ? (
                  <div className="flxai-ws-html">
                    <iframe sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" title={view.path} src={viewUrl} />
                    <Button asChild variant="outline" size="sm">
                      <a href={viewUrl} target="_blank" rel="noopener">
                        {t('Open full screen')}
                      </a>
                    </Button>
                  </div>
                ) : (
                  <Code boot={boot} path={view.path} value={f.content} edit={false} onChange={() => {}} onSave={() => {}} />
                )
              ) : view.mode === 'preview' ? (
                <div className="flxai-ws-md">{md(f.content)}</div>
              ) : (
                <Code key={view.path + view.mode} boot={boot} path={view.path} value={view.draft ?? f.content} edit={view.mode === 'edit'} onChange={(v) => setView((x) => (x ? { ...x, draft: v } : x))} onSave={save} />
              )}
            </>
          )}
        </>
      );
    }
    return (
      <>
        <div className="flxai-ws-path">
          <Folder size={14} />
          <code title={data.dir}>{data.dir}</code>
          {data.files && inFiles(data.files)}
        </div>
        {data.items && data.items.length ? <div>{tree(data.items, 0)}</div> : <div className="flxai-empty">{t('The folder is empty. Notes, reports and drafts the assistant writes show up here.')}</div>}
        {data.access === 'workspace' && data.folders.length > 0 && (
          <>
            <h3 className="flxai-subhead">{t('Allowed folders')}</h3>
            <div>
              {data.folders.map((f) => (
                <div key={f}>
                  <Button
                    type="button"
                    variant="ghost"
                    size={null}
                    className="flxai-ws-row"
                    aria-expanded={!!open[f]}
                    style={{ ['--d' as string]: 0 }}
                    onClick={() => {
                      setOpen((o) => ({ ...o, [f]: !o[f] }));
                      if (!open[f]) loadKids(f);
                    }}
                  >
                    <span className="car">
                      <ChevronRight size={12} />
                    </span>
                    <Folder size={14} />
                    <span className="nm">{f}</span>
                  </Button>
                  {open[f] && tree(kids[f], 1)}
                </div>
              ))}
            </div>
          </>
        )}
      </>
    );
  };

  const changeCard = (c: Change) => {
    const pr = c.kind === 'pr';
    const live = pr && c.status === 'open';
    const add = c.files.reduce((a, f) => a + f.add, 0);
    const del = c.files.reduce((a, f) => a + f.del, 0);
    const det = detail[c.id];
    return (
      <article key={c.id} className={'flxai-ch' + (live ? ' is-open' : '')}>
        <Button
          type="button"
          variant="ghost"
          size={null}
          className="flxai-ch-h"
          aria-expanded={!!openCh[c.id]}
          onClick={() => {
            const on = !openCh[c.id];
            setOpenCh({ ...openCh, [c.id]: on });
            if (on) loadDetail(c.id);
          }}
        >
          {pr ? <GitPullRequest size={15} /> : <GitCommit size={15} />}
          <span className="flxai-ch-t">
            <b>{c.title || (pr ? t('Change request') : t('Change'))}</b>
            <small>
              {(pr ? '#' + c.id + ' · ' : '') + tn('1 file', '%s files', c.files.length, num(c.files.length))} · {c.ago} <span className="n is-add">+{add}</span> <span className="n is-del">−{del}</span>
            </small>
          </span>
          {status(c)}
        </Button>
        {live && (
          <div className="flxai-ch-acts">
            <Button type="button" size="sm" disabled={busy} onClick={() => decide(c.id, true)}>
              <Check aria-hidden="true" /> {t('Merge')}
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setAsking(c.id)}>
              {t('Reject')}
            </Button>
          </div>
        )}
        {openCh[c.id] && (
          <div className="flxai-ch-files">
            {!det ? (
              <Loading />
            ) : 'err' in det ? (
              <div className="flxai-empty">{det.err}</div>
            ) : (
              det.files.map((f) => (
                <div key={f.path} className="flxai-cf">
                  <div className="flxai-cf-h">
                    <span className="flxai-note">{opLabel(f.op)}</span>
                    <code title={f.path}>
                      <bdi>{f.path}</bdi>
                    </code>
                    {f.state && <Badge variant={f.state === 'merged' ? 'success-light' : 'secondary'}>{f.state === 'merged' ? t('Merged') : t('Rejected')}</Badge>}
                    {live && !f.state && (
                      <span className="flxai-row is-tight">
                        <Button type="button" variant="outline" size="xs" disabled={busy} onClick={() => decide(c.id, true, f.path)}>
                          {t('Merge this one')}
                        </Button>
                        <Button type="button" variant="ghost" size="xs" disabled={busy} onClick={() => decide(c.id, false, f.path)}>
                          {t('Reject')}
                        </Button>
                      </span>
                    )}
                  </div>
                  <Diff f={f} />
                </div>
              ))
            )}
          </div>
        )}
      </article>
    );
  };

  const settingsTab = () => {
    if (!data) return null;
    return (
      <>
        <form
          className="flxai-stack"
          onSubmit={(e) => {
            e.preventDefault();
            saveSettings();
          }}
        >
          <Field group label={data.task > 0 ? t("This task's file access") : t("This chat's file access")}>
            <Choice radio name="access" checked={access === 'workspace'} note={t('The assistant sees only this chat\'s folder and the folders you allow below.')} onChange={() => setAccess('workspace')}>
              {t('Its own folder only')}
            </Choice>
            <Choice radio name="access" checked={access === 'site'} note={t('The assistant can read the site\'s files; every file it wants to change comes to you as a change request.')} onChange={() => setAccess('site')}>
              {t('Whole site readable')}
            </Choice>
          </Field>
          <Field label={t('Allowed folders')} help={t('One folder per line (relative to the site root). Changes in these folders come to you for approval too.')}>
            <Textarea className="flxai-mono" rows={3} placeholder="wp-content/themes/fluxwp" value={folders} onChange={(e) => setFolders(e.target.value)} />
          </Field>
          <div>
            <Button type="submit" disabled={busy}>
              {t('Save')}
            </Button>
          </div>
        </form>
        <div className="flxai-ws-rules">
          <Shield size={16} />
          <div>
            <b>{t('Rules that always apply')}</b>
            <ul>
              <li>{t('The assistant cannot change any file outside its own folder directly.')}</li>
              <li>{t('Other chats\' and tasks\' folders are closed; skill files are read-only.')}</li>
              <li>{t('Files with passwords or keys (wp-config, .env, .sql) and WordPress core are never opened.')}</li>
              <li>{t('At most 50 files per turn, at most 1 MB per file.')}</li>
            </ul>
            <p>
              <code>{data.dir}</code>
            </p>
          </div>
        </div>
      </>
    );
  };

  const big = (icon: ReactElement, text: string) => (
    <div className="flxai-ws-big">
      {icon}
      <p>{text}</p>
    </div>
  );
  const labels = { files: t('Files'), changes: t('Changes'), settings: t('Settings') };
  const body = !chatId ? (
    big(<Folder size={26} aria-hidden="true" />, t("Once the chat starts, this chat's folder and the assistant's changes show up here."))
  ) : err && !data ? (
    <Alert variant="destructive">
      <AlertDescription>{err}</AlertDescription>
    </Alert>
  ) : !data ? (
    <Loading />
  ) : !data.ready ? (
    big(<Folder size={26} aria-hidden="true" />, t('The workspace needs the Flux Files plugin. Install it from FluxWP Panel › Packages.'))
  ) : tab === 'files' ? (
    filesTab()
  ) : tab === 'changes' ? (
    data.changes.length ? (
      data.changes.map(changeCard)
    ) : (
      big(<GitCommit size={26} aria-hidden="true" />, t("No changes yet. What the assistant writes to its own folder shows up as a commit, what it proposes for the site's files as a change request."))
    )
  ) : (
    settingsTab()
  );

  return (
    <aside className="flxai-ws" aria-label={t('Workspace')}>
      <Tabs
        className="flxai-ws-tabs"
        value={tab}
        onValueChange={(k) => {
          setTab(k as WsTab);
          flash('');
        }}
      >
        <div className="flxai-ws-head">
          <TabsList aria-label={t('Workspace')}>
            {(['files', 'changes', 'settings'] as const).map((k) => (
              <TabsTrigger key={k} value={k}>
                {labels[k]}
                {k === 'changes' && pending.length > 0 && (
                  <Badge variant="warning-light" size="sm">
                    {pending.length}
                  </Badge>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
          <span className="flxai-grow" />
          <Button type="button" variant="ghost" size="icon-xs" title={t('Refresh')} aria-label={t('Refresh')} onClick={() => chatId && api.ws(chatId).then(setData).catch((e: unknown) => setErr(msg(e)))}>
            <RefreshCw aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon-xs" title={t('Close')} aria-label={t('Close')} onClick={onClose}>
            <X aria-hidden="true" />
          </Button>
        </div>
        <TabsContent value={tab} className="flxai-ws-body">
          {note && (
            <Alert variant="warning" role="status">
              <AlertDescription>{note}</AlertDescription>
            </Alert>
          )}
          {body}
        </TabsContent>
      </Tabs>
      {asking != null && (
        <ConfirmDialog
          title={t('Reject this change request?')}
          text={t('The files stay as they are; the assistant is told it was rejected.')}
          action={t('Reject')}
          onConfirm={() => {
            const id = asking;
            setAsking(null);
            decide(id, false);
          }}
          onClose={() => setAsking(null)}
        />
      )}
    </aside>
  );
}

/** `t`, `tn`, `num` plus a markdown renderer for file previews. */
function useAiWs() {
  const ai = useAi();
  return { ...ai, md: (text: string) => <Markdown text={text} mermaid="" widgets={false} running={false} /> };
}
