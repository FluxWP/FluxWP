// Yorumlar ve etkinlik sütunu.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { FlxgActivity, FlxgComment } from '@fluxwp/core';
import { Check, openSanitizedLink, sanitizeHtml } from '@fluxwp/ui';
import { Button, Textarea } from '@fluxwp/ui/reui';
import { rank, store } from '../engine';
import { tt } from '../i18n';
import { ago, Avatar, bytes, cls, cv, FileImg, fmtDue, fullTime, Ic, richText, TagChips } from '../ui';
import { autosize, bumpCount, hasFiles, openLightbox, useDr, type Detail } from './state';
import { Composer } from './Composer';

export function SideRail({ task }: { task: Detail }) {
  const d = useDr();
  const n = task.comments_list.length;
  return (
    <Button type="button" variant="ghost" size={null} className="flxg-dr-rail" aria-label={tt("Show comments and activity")} title={tt("Show comments and activity")} onClick={() => (store.set('task-side', null), d.render())}>
      <Ic n="chevL" s={16} />
      <Ic n="msg" s={17} />
      {n > 0 && <span className="flxg-count">{n}</span>}
      <span className="flxg-dr-rail-label">{tt("Comments and activity")}</span>
    </Button>
  );
}
function ActivityText({ a, task }: { a: FlxgActivity; task: Detail }) {
  const { c } = useDr();
  const { e } = c;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dt = a.data as Record<string, any>;
  const who = <b>{e.S.users[a.user]?.name ?? (a.user ? tt("Deleted user") : tt("System"))}</b>;
  const l = e.list(task.list);
  const stNode = (k: string) => {
    const s = l?.statuses.find((x) => x.key === k);
    return (
      <span className="flxg-status is-sm" style={cv(s ? s.color : 'var(--flux-text-muted)')}>
        {s ? s.label : k}
      </span>
    );
  };
  const uName = (id: number) => e.S.users[id]?.name ?? tt("Deleted user");
  const r = (...rest: ReactNode[]) => (
    <>
      {who} {rest}
    </>
  );
  switch (a.action) {
    case 'created': return r(tt("created the task"));
    case 'status': return r(tt("changed the status:"), ' ', stNode(dt.from), ' → ', stNode(dt.to));
    case 'title': return r(tt("renamed it:"), ' ', <i key="i">{dt.to}</i>);
    case 'description': return r(tt("updated the description"));
    case 'priority': return r(dt.to ? tt("set the priority to \"{p}\"", { p: e.priority(dt.to)?.label ?? '' }) : tt("removed the priority"));
    case 'due': return r(dt.to ? tt("set the due date to {d}", { d: fmtDue(dt.to, { full: true }) }) : tt("removed the due date"));
    case 'start': return r(dt.to ? tt("set the start date to {d}", { d: fmtDue(dt.to, { full: true }) }) : tt("removed the start date"));
    case 'assign': return r(dt.user === a.user ? tt("took the task") : tt("assigned {n}", { n: uName(dt.user) }));
    case 'unassign': return r(tt("unassigned {n}", { n: uName(dt.user) }));
    case 'tag': return r(tt("added a tag:"), ' ', <TagChips key="t" ids={[dt.tag]} />);
    case 'untag': return r(tt("removed the tag:"), ' ', <TagChips key="t" ids={[dt.tag]} />);
    case 'field': return r(tt("updated the field \"{f}\"", { f: dt.name || '' }));
    case 'moved': return r(tt("moved the task:"), ' ', e.list(dt.from)?.name ?? '…', ' → ', e.list(dt.to)?.name ?? '…');
    case 'cover': return r(dt.to ? tt("changed the cover image") : tt("removed the cover image"));
    case 'attach': return r(tt("attached a file:"), ' ', <i key="i">{dt.name || ''}</i>);
    case 'detach': return r(tt("deleted a file:"), ' ', <i key="i">{dt.name || ''}</i>);
    case 'archived': return r(tt("archived the task"));
    case 'unarchived': return r(tt("unarchived the task"));
    case 'dep': return r(tt("added a dependency: waits for"), ' ', <i key="i">{e.S.tasks[dt.task]?.title ?? '#' + dt.task}</i>);
    case 'undep': return r(tt("removed the dependency on"), ' ', <i key="i">{e.S.tasks[dt.task]?.title ?? '#' + dt.task}</i>);
  }
  return r(a.action);
}
function CommentNode({ cm, task }: { cm: FlxgComment; task: Detail }) {
  const d = useDr();
  const { c } = d;
  const { e } = c;
  const u = e.S.users[cm.user];
  const mine = cm.user === e.S.me?.id;
  const [editing, setEditing] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (editing) {
      autosize(ta.current);
      ta.current?.focus();
    }
  }, [editing]);
  return (
    <div className={cls('flxg-cmt', mine && 'is-mine', cm.sending && 'is-sending')} id={'flxg-c' + cm.id}>
      <Avatar u={u} size={30} />
      <div className="flxg-cmt-main">
        <div className="flxg-cmt-head">
          <b>{u ? u.name : tt("Deleted user")}</b>
          <span className="flxg-muted" title={fullTime(cm.created)}>
            {cm.sending ? tt("Sending…") : ago(cm.created)}
          </span>
          {cm.edited && <span className="flxg-muted">· {tt("edited")}</span>}
          <span className="flxg-grow" />
          {!cm.sending && (mine || rank(d.role) >= 4) && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={tt("More")}
              onClick={(ev) =>
                c.ui.menu(ev.currentTarget, [
                  mine && { label: tt("Edit"), icon: 'edit', onClick: () => setEditing(true) },
                  {
                    label: tt("Delete"),
                    icon: 'trash',
                    danger: true,
                    onClick: () =>
                      void c.ui.confirm(tt("Delete comment"), tt("The comment and its attachments will be deleted."), tt("Delete"), true).then((ok) => {
                        if (ok)
                          e.api.deleteComment(Number(cm.id)).then(() => {
                            void d.load(task.id);
                            bumpCount(c, task.id, -1);
                          }, c.ui.fail);
                      }),
                  },
                ])
              }
            >
              <Ic n="dots" s={15} />
            </Button>
          )}
        </div>
        {editing ? (
          <div className="flxg-cmt-edit">
            <Textarea ref={ta} rows={3} aria-label={tt("Edit")} defaultValue={cm.body} onInput={(ev) => autosize(ev.currentTarget)} />
            <div className="flxg-row-btns">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>
                {tt("Cancel")}
              </Button>
              <Button type="button" size="sm" onClick={() => e.api.editComment(Number(cm.id), ta.current!.value).then(() => (setEditing(false), void d.load(task.id)), c.ui.fail)}>
                {tt("Save")}
              </Button>
            </div>
          </div>
        ) : (
          cm.body && <div className="flxg-cmt-body flxg-prose" onClick={openSanitizedLink} dangerouslySetInnerHTML={{ __html: sanitizeHtml(richText(cm.body, e.S.users, e.S.me?.id ?? 0)) }} />
        )}
        {cm.files?.length > 0 && (
          <div className="flxg-cmt-files">
            {cm.files.map((f) =>
              f.image ? (
                <Button
                  key={f.id}
                  type="button"
                  variant="ghost"
                  size={null}
                  className="flxg-cmt-img"
                  aria-label={f.name}
                  onClick={() => {
                    const imgs = cm.files.filter((x) => x.image);
                    openLightbox(c, imgs, imgs.indexOf(f));
                  }}
                >
                  <FileImg id={f.id} size="thumb" alt={f.name} />
                </Button>
              ) : (
                <a key={f.id} className="flxg-cmt-file" href="#" onClick={(ev) => (ev.preventDefault(), openLightbox(c, cm.files, cm.files.indexOf(f)))}>
                  <Ic n="file" s={16} />
                  <span>{f.name}</span>
                  <span className="flxg-muted">{bytes(f.size)}</span>
                </a>
              ),
            )}
          </div>
        )}
      </div>
    </div>
  );
}
export function Side({ task }: { task: Detail }) {
  const d = useDr();
  const { c } = d;
  const [showAct, setShowAct] = useState(() => store.get('task-act') !== '0');
  const stream = useRef<HTMLDivElement>(null);
  const [dropping, setDropping] = useState(false);
  const depth = useRef(0);
  const addFiles = useRef<(f: File[]) => void>(() => {});
  type It = { time: string; c?: FlxgComment; a?: FlxgActivity };
  let items: It[] = task.comments_list.map((x) => ({ time: x.created, c: x }));
  if (showAct) items = items.concat(task.activity.map((a) => ({ time: a.created, a })));
  items.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
  const n = items.length;
  useLayoutEffect(() => {
    const s = stream.current;
    if (s) s.scrollTop = s.scrollHeight;
  }, [n, task.id]);
  return (
    <div
      className={cls('flxg-dr-side', dropping && 'is-dropping')}
      onDragEnter={(ev) => {
        if (!hasFiles(ev)) return;
        ev.preventDefault();
        depth.current++;
        setDropping(true);
      }}
      onDragOver={(ev) => hasFiles(ev) && ev.preventDefault()}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (!depth.current) setDropping(false);
      }}
      onDrop={(ev) => {
        if (!hasFiles(ev)) return;
        ev.preventDefault();
        depth.current = 0;
        setDropping(false);
        if (d.canComment) addFiles.current(Array.from(ev.dataTransfer.files || []));
      }}
    >
      <div className="flxg-side-head">
        <h3>{tt("Comments and activity")}</h3>
        <Check
          switch
          checked={showAct}
          onChange={(on) => {
            setShowAct(on);
            store.set('task-act', on ? null : '0');
          }}
        >
          {tt("Show activity")}
        </Check>
        {!d.mobile && (
          <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Hide comments and activity")} title={tt("Hide comments and activity")} onClick={() => (store.set('task-side', '0'), d.render())}>
            <Ic n="chevR" s={16} />
          </Button>
        )}
      </div>
      <div ref={stream} className="flxg-stream">
        {!items.length && <div className="flxg-empty-sm">{tt("No comments yet. Be the first to comment.")}</div>}
        {items.map((it) =>
          it.c ? (
            <CommentNode key={'c' + (it.c._tmp ?? it.c.id)} cm={it.c} task={task} />
          ) : (
            <div key={'a' + it.a!.id} className="flxg-act">
              <span className="flxg-act-dot" />
              <span className="flxg-act-text">
                <ActivityText a={it.a!} task={task} />
              </span>
              <span className="flxg-muted" title={fullTime(it.a!.created)}>
                {ago(it.a!.created)}
              </span>
            </div>
          ),
        )}
      </div>
      {d.canComment ? (
        <Composer task={task} addFilesRef={addFiles} onSent={() => setTimeout(() => stream.current && (stream.current.scrollTop = stream.current.scrollHeight), 0)} />
      ) : (
        <div className="flxg-readonly is-block">
          <Ic n="lock" s={14} />
          {tt("You don't have permission to comment in this list.")}
        </div>
      )}
      <div className="flxg-drop-over">
        <Ic n="upload" s={28} />
        <span>{tt("Drop to add to the comment")}</span>
      </div>
    </div>
  );
}
