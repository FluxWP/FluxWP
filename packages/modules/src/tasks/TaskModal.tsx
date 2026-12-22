// Flux Tasks görev penceresi: veriyi yükler, kaydeder ve parçaları (task/) yerleştirir.
// Masaüstünde pencere, telefonda tam ekran, toplantıda sayfanın kendisi.
import { useEffect, useReducer, useRef, type ReactNode } from 'react';
import { trimEnd, type FlxgFile, type FlxgTask } from '@fluxwp/core';
import { Button, Dialog, DialogContent, DialogTitle, Segmented, Skeleton } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { rank, store } from './engine';
import { tt } from './i18n';
import { bytes, cls, useYtg } from './ui';
import { useOpener } from './layer';
import { clone, DrCtx, mem, mergeInflight, remember, useMobile, type DCtx, type Detail, type DS, type Up } from './task/state';
import { CloseTask, Head } from './task/Head';
import { Main } from './task/Main';
import { Side, SideRail } from './task/Comments';

/** Açık görev varsa pencereyi gösterir. */
export function TaskDrawer() {
  const c = useYtg();
  const id = c.e.S.openTask;
  return id ? <Drawer id={id} /> : null;
}

function Drawer({ id }: { id: number }) {
  const c = useYtg();
  const { e, ui } = c;
  const host = useHost();
  const mobile = useMobile();
  const [, force] = useReducer((x: number) => x + 1, 0);
  const ref = useRef<DS>({
    task: null, error: '', tab: 'details', editing: false, pend: {}, saving: 0, remoteStale: false, subPend: {}, subOpen: {}, agOpen: {}, mtgCustom: false,
    ai: null, pending: [], mentions: [], draft: '', draftFor: 0, focusSubAdd: false, seq: 0, composerText: () => '',
  });
  const D = ref.current;
  const elRef = useRef<HTMLElement>(null);
  const onCloseFocus = useOpener();
  const close = () => e.openTask(0);

  const load = async (tid: number) => {
    const seq = ++D.seq;
    try {
      const r = await e.api.task(tid);
      if (seq !== D.seq || e.S.openTask !== tid) return;
      D.task = r.task;
      D.error = '';
      mergeInflight(D.task);
      remember(r.task);
      D.remoteStale = false;
      if (typeof r.unread === 'number' && r.unread !== e.S.unread) e.S.unread = r.unread;
      force();
    } catch (er) {
      if (seq !== D.seq) return;
      D.error = er instanceof Error ? er.message : String(er);
      force();
    }
  };

  useEffect(() => {
    D.tab = 'details';
    D.pending = [];
    D.mentions = [];
    D.error = '';
    const cached = mem.cache.get(id);
    D.task = cached ?? null;
    if (cached) mergeInflight(cached);
    force();
    void load(id);
    e.emit('open-task', id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    const off = e.on('task-remote', () => {
        if (!D.task) return;
        if (D.editing || D.composerText().trim() || D.pending.length) {
          D.remoteStale = true;
          return;
        }
        void load(D.task.id);
      });
    return () => void off();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const task = D.task;
  const role = task?.role ?? 'view';
  const canEdit = rank(role) >= 3;
  const canComment = rank(role) >= 2;
  // Toplantı masaüstünde pencere değil, sayfanın kendisidir.
  const inPage = !!task && e.isMeetingList(task.list) && !mobile;
  useEffect(() => {
    if (!inPage) return;
    const root = elRef.current?.closest('.flxg');
    root?.classList.add('is-task-page');
    return () => root?.classList.remove('is-task-page');
  }, [inPage]);

  // Esc önce yazılan alandan çıkar (yazılan kaydedilir), sonra pencereyi kapatır.
  const onEsc = () => {
    const a = document.activeElement as HTMLElement | null;
    if (a && (a.isContentEditable || /INPUT|TEXTAREA/.test(a.tagName))) a.blur();
    else close();
  };
  // Toplantı sayfası bir pencere değildir: Esc'i kendisi dinler.
  useEffect(() => {
    if (!inPage) return;
    const key = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !ev.defaultPrevented && !ui.pop && !ui.modals.length && !ui.lightbox) onEsc();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });

  const save = (patch: Record<string, unknown>) => {
    const t0 = D.task!;
    const tid = t0.id;
    const before = clone(t0);
    const keys: string[] = [];
    for (const k of Object.keys(patch)) {
      if (k === 'fields') keys.push(...Object.keys(patch.fields as object).map((f) => 'f' + f));
      else if (k !== 'detail') keys.push(k);
    }
    // İyimser arayüz: değişiklik hemen ekranda, kaydedilene kadar alan soluk; hata olursa geri alınır.
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'fields') {
        t0.fields = { ...t0.fields };
        for (const [f, fv] of Object.entries(v as Record<string, unknown>)) {
          if (fv === null || fv === '') delete t0.fields[f];
          else t0.fields[f] = fv;
        }
      } else if (k === 'list') t0.list = Number(v);
      else (t0 as unknown as Record<string, unknown>)[k] = v;
    }
    for (const k of keys) D.pend[k] = (D.pend[k] ?? 0) + 1;
    const unpend = () => {
      for (const k of keys) {
        D.pend[k] = (D.pend[k] ?? 1) - 1;
        if (D.pend[k]! <= 0) delete D.pend[k];
      }
    };
    D.saving++;
    e.keepTask(tid);
    force();
    return e.api.update(tid, { ...patch, detail: true }).then(
      (r) => {
        D.saving = Math.max(0, D.saving - 1);
        unpend();
        const nt = r.task as Detail;
        if (D.task && D.task.id === tid && nt.comments_list) {
          D.task = nt;
          mergeInflight(nt);
          remember(nt);
        }
        e.upsertTask(clone(nt) as unknown as FlxgTask & Record<string, unknown>);
        e.bump();
        force();
        return nt;
      },
      (er) => {
        D.saving = Math.max(0, D.saving - 1);
        unpend();
        if (D.task && D.task.id === tid) D.task = before;
        force();
        ui.fail(er);
        throw er;
      },
    );
  };

  const uploadTaskFiles: DCtx['uploadTaskFiles'] = async (t0, list, o = {}) => {
    const max = e.S.config.maxUpload;
    list = list.filter((f) => {
      if (f.size > max) {
        ui.toast(tt("{n} is too large (up to {s}).", { n: f.name, s: bytes(max) }), { error: true });
        return false;
      }
      return true;
    });
    if (!list.length) return [];
    const tid = t0.id;
    const ups = (mem.uploads[tid] ??= []);
    const mine = list.map((file, i): Up => ({ key: 'u' + Date.now() + '-' + i, name: file.name || tt("File"), preview: /^image\//.test(file.type) ? URL.createObjectURL(file) : '' }));
    ups.push(...mine);
    if (!o.noReload) force();
    const res = await Promise.all(
      list.map((file, i) =>
        e.api.upload(file, { task: tid, context: 'task', ...(o.cover ? { cover: 1 } : {}) }).then(
          (f) => {
            mem.uploads[tid] = (mem.uploads[tid] ?? []).filter((x) => x !== mine[i]);
            if (D.task?.id === tid && !D.task.attachments.some((x) => x.id === f.id)) D.task.attachments.push(f);
            return f;
          },
          (er) => {
            mem.uploads[tid] = (mem.uploads[tid] ?? []).filter((x) => x !== mine[i]);
            ui.fail(er);
            return null;
          },
        ),
      ),
    );
    if (!o.noReload && D.task?.id === tid) void load(tid);
    return res.filter(Boolean) as FlxgFile[];
  };

  /** Alt görevde değişiklik: tabloda hemen görünür, kaydedilince detay tazelenir. */
  const subPatch = (taskId: number) => (sid: number, patch: Record<string, unknown>) => {
    const objs = D.task ? [...(D.task.children ?? []), ...(D.task.subtree ?? [])] : [];
    for (const o of objs) {
      if (o.id !== sid) continue;
      for (const [k, v] of Object.entries(patch)) {
        if (k === 'fields') o.fields = { ...o.fields, ...(v as object) };
        else if (k === 'position') o.pos = Number(v);
        else (o as unknown as Record<string, unknown>)[k] = v;
      }
    }
    D.subPend[sid] = (D.subPend[sid] ?? 0) + 1;
    const un = () => {
      D.subPend[sid]!--;
      if (D.subPend[sid]! <= 0) delete D.subPend[sid];
    };
    force();
    return e.patchTask(sid, patch, { silent: true }).then(
      (r) => {
        un();
        if (D.task?.id === taskId) void load(taskId);
        return r;
      },
      () => {
        un();
        if (D.task?.id === taskId) void load(taskId);
      },
    );
  };

  const link = (tid: number) => (host.siteUrl ? trimEnd(host.siteUrl) + '/wp-admin/admin.php?page=flx-tasks' : '') + '#/task/' + tid;
  const ctx: DCtx = { c, D, render: force, load, save, close, canEdit, canComment, role, mobile, link, uploadTaskFiles, subPatch };
  const sideOpen = store.get('task-side') !== '0';

  let body: ReactNode;
  if (!task) {
    const known = e.S.tasks[id];
    body = D.error ? (
      <div className="flxg-empty">
        <p>{D.error}</p>
        <Button type="button" variant="outline" onClick={close}>
          {tt("Close")}
        </Button>
      </div>
    ) : (
      <div className="flxg-dr-main">
        <div className="flxg-dr-sticky">
          <div className="flxg-dr-title">{known?.title ?? <Skeleton />}</div>
        </div>
        {['40%', '70%', '55%', '85%', '62%'].map((w, i) => (
          <Skeleton key={i} style={{ width: w }} />
        ))}
      </div>
    );
  } else if (mobile) {
    body = (
      <>
        <Segmented
          full
          className="flxg-dr-tabs"
          aria-label={tt("Task")}
          value={D.tab}
          onValueChange={(tab) => ((D.tab = tab), force())}
          options={[
            { value: 'details', label: tt("Details") },
            {
              value: 'comments',
              label: (
                <>
                  {tt("Comments")}
                  {task.comments_list.length > 0 && <span className="flxg-count">{task.comments_list.length}</span>}
                </>
              ),
            },
          ]}
        />
        {D.tab === 'details' ? <Main task={task} /> : <Side task={task} />}
      </>
    );
  } else {
    body = (
      <>
        <Main task={task} />
        {sideOpen ? <Side task={task} /> : <SideRail task={task} />}
      </>
    );
  }

  const inner = (
    <>
      <header className="flxg-dr-head">{task ? <Head task={task} /> : <CloseTask onClick={close} />}</header>
      <div className="flxg-dr-body">{body}</div>
    </>
  );
  const box = cls('flxg-drawer', mobile && 'is-mobile', !mobile && !sideOpen && 'is-side-closed', D.saving > 0 && 'is-saving');
  if (inPage)
    return (
      <DrCtx.Provider value={ctx}>
        <aside ref={elRef} className={cls(box, 'is-page')} aria-label={task.title}>
          {inner}
        </aside>
      </DrCtx.Provider>
    );
  return (
    <DrCtx.Provider value={ctx}>
      {/* Pencere modal değil: yanındaki yapay zekâ paneli kullanılabilir kalır. Kapatma gölgeye tıklayınca olur ki yazılan alan önce kaydedilsin. */}
      <div className="flxg-drawer-shade" aria-hidden="true" onClick={close} />
      <Dialog open modal={false} onOpenChange={(open) => !open && close()}>
        <DialogContent
          className={box}
          aria-modal={mobile ? undefined : true} // Masaüstünde panel kabuğu da kararır (flx-admin admin.js); telefonda alt çubuk açık kalır.
          showCloseButton={false}
          aria-describedby={undefined}
          onInteractOutside={(ev) => ev.preventDefault()}
          onEscapeKeyDown={(ev) => {
            ev.preventDefault();
            onEsc();
          }}
          onOpenAutoFocus={(ev) => {
            ev.preventDefault();
            (ev.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={onCloseFocus}
        >
          <DialogTitle className="sr-only">{task?.title ?? tt("Task")}</DialogTitle>
          {inner}
        </DialogContent>
      </Dialog>
    </DrCtx.Provider>
  );
}
