// Toplantı: görev altyapısı, sade ekran (tarih, katılımcılar, gündem, kararlar, rapor).
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { FlxgFile } from '@fluxwp/core';
import { Button, Input, Textarea } from '@fluxwp/ui/reui';
import { between } from '../engine';
import { tt } from '../i18n';
import { cls, debounce, downloadFile, FileButton, FileImg, fmtDue, Ic, pickDate, pickPeople, pickPriority, pickTags, PrioFlag, TagChips, type Ctx } from '../ui';
import { DndArea, useDragItem, useDropZone } from '../dnd';
import { autosize, inflight, openLightbox, plain, settle, useDr, type Child, type Detail } from './state';
import { Attr, LimitAttrs, People, Sec } from './parts';
import { FieldRow } from './FieldRow';
import { DescEditor } from './DescEditor';
import { SubTable } from './SubTable';
import { FilesSection } from './Files';

const mtgSections = () => [
  ['date', tt("Date")], ['people', tt("Participants")], ['tags', tt("Tags")], ['fields', tt("Custom fields")], ['priority', tt("Priority")],
  ['desc', tt("Description")], ['agenda', tt("Agenda")], ['decisions', tt("Decisions")], ['subtasks', tt("Subtasks")], ['files', tt("Attachments")],
] as const;
const mtgHidden = (c: Ctx) => c.e.pref<Record<string, number>>('mtg-hide') ?? { priority: 1, subtasks: 1 };
export function MeetingBody({ task }: { task: Detail }) {
  const d = useDr();
  const { c, canEdit: edit, save, D } = d;
  const { e } = c;
  const l = e.list(task.list);
  const hid = mtgHidden(c);
  const on = (k: string) => !hid[k];
  const meta: ReactNode[] = [];
  if (on('date'))
    meta.push(
      <Attr key="date" icon="calendar" label={tt("Date")} k="due">
        <Button type="button" variant="ghost" size="sm" disabled={!edit} onClick={(ev) => (ev.stopPropagation(), pickDate(c, ev.currentTarget, task.due, (v) => void save({ due: v }), { label: tt("Date") }))}>
          {task.due ? fmtDue(task.due, { full: true }) : tt("Pick a date")}
        </Button>
      </Attr>,
    );
  if (on('people'))
    meta.push(
      <Attr key="people" icon="users" label={tt("Participants")} k="assignees" onEdit={edit ? (a) => pickPeople(c, a, task.assignees, debounce((ids: number[]) => void save({ assignees: ids }), 700)) : null}>
        <People ids={task.assignees} empty={tt("Add people")} />
      </Attr>,
    );
  if (on('tags'))
    meta.push(
      <Attr key="tags" icon="tag" label={tt("Tags")} k="tags" onEdit={edit ? (a) => pickTags(c, a, l ? l.space_id : 0, task.tags, debounce((ids: number[]) => void save({ tags: ids }), 700)) : null}>
        {task.tags.length ? <TagChips ids={task.tags} /> : <span className="flxg-muted">{tt("Empty")}</span>}
      </Attr>,
    );
  if (on('priority'))
    meta.push(
      <Attr key="prio" icon="flag" label={tt("Priority")} k="priority" onEdit={edit ? (a) => pickPriority(c, a, task.priority, (n) => void save({ priority: n })) : null}>
        {task.priority ? <PrioFlag n={task.priority} label /> : <span className="flxg-muted">{tt("Empty")}</span>}
      </Attr>,
    );
  if (on('fields')) for (const f of e.fieldsFor(task.list)) meta.push(<FieldRow key={'f' + f.id} task={task} f={f} />);
  return (
    <>
      {D.mtgCustom && (
        <div className="flxg-mtg-custom">
          <div className="flxg-mtg-custom-head">
            <b>{tt("Shown on screen")}</b>
            <span className="flxg-muted">{tt("Saved in this browser.")}</span>
            <span className="flxg-grow" />
            <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Close")} title={tt("Close")} onClick={() => ((D.mtgCustom = false), d.render())}>
              <Ic n="x" s={15} />
            </Button>
          </div>
          <div className="flxg-mtg-chips">
            {mtgSections().map(([k, label]) => (
              <Button
                key={k}
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={on(k)}
                className="flxg-fchip"
                onClick={() => {
                  const m = { ...mtgHidden(c) };
                  if (m[k]) delete m[k];
                  else m[k] = 1;
                  e.setPref('mtg-hide', m);
                }}
              >
                <Ic n={on(k) ? 'eye' : 'eyeOff'} s={13} />
                {label}
              </Button>
            ))}
          </div>
        </div>
      )}
      {meta.length > 0 && <LimitAttrs rows={meta} cls="flxg-mtg-meta" />}
      {on('desc') && (
        <Sec k="desc" cls="flxg-sec-box" head={tt("Description")}>
          <DescEditor task={task} />
        </Sec>
      )}
      {on('agenda') && <Agenda task={task} />}
      {on('decisions') && <SubTable task={task} o={{ kind: 'decision', key: 'dec-cols', title: tt("Decisions"), head: tt("Decision"), ph: tt("Add decision… (assignable like a task, with date and tags)"), def: ['assignees', 'due', 'tags'] }} />}
      {on('subtasks') && <SubTable task={task} />}
      {on('files') && <FilesSection task={task} />}
    </>
  );
}

/* ---------------- Gündem ---------------- */
function Agenda({ task }: { task: Detail }) {
  const d = useDr();
  const { c, canEdit: edit, D } = d;
  const { e } = c;
  const l = e.list(task.list);
  const inRef = useRef<HTMLInputElement>(null);
  const items = (task.children ?? []).filter((x) => x.kind === 'agenda').sort((a, b) => (a.pos || 0) - (b.pos || 0) || a.id - b.id);
  const done = items.filter((x) => e.isDone(x)).length;
  const doneK = l?.statuses.find((s) => s.type === 'done')?.key;
  const openK = l?.statuses[0]?.key;
  const patch = d.subPatch(task.id);
  const add = () => {
    const v = inRef.current!.value.trim();
    if (!v) return;
    inRef.current!.value = '';
    const tid = task.id;
    const tmp = { id: 0, _tmp: 'a' + Date.now(), kind: 'agenda', title: v, list: task.list, status: openK ?? '', assignees: [], tags: [], fields: {}, priority: 0, due: '', start: '', pos: 1e12, sending: true, parent: tid } as unknown as Child;
    task.children.push(tmp);
    inflight(tid).children.push(tmp);
    d.render();
    e.createTask({ list: task.list, parent: tid, title: v, kind: 'agenda' }).then(
      (nt) => {
        settle(D, tid, 'children', tmp, nt as Child);
        e.keepTask(tid);
        d.render();
        setTimeout(() => inRef.current?.focus(), 0);
      },
      (er) => {
        settle(D, tid, 'children', tmp, null);
        d.render();
        c.ui.fail(er);
      },
    );
  };
  const byId = new Map(items.map((x) => [x.id, x]));
  return (
    <Sec k="agenda" cls="flxg-agenda-wrap" head={<>{tt("Agenda")}{items.length > 0 && <span className="flxg-gcount">{done + '/' + items.length}</span>}</>}>
      <DndArea
        canStart={(id) => edit && !!id && !D.agOpen[id]}
        overlay={(id) => <div className="flxg-ag-item"><div className="flxg-ag-line"><span className="flxg-ag-t">{byId.get(id)?.title}</span></div></div>}
        onDrop={(info) => {
          const a = info.after ? byId.get(info.after) : null;
          const b = info.before ? byId.get(info.before) : null;
          const x = byId.get(info.id);
          if (!x) return;
          const pos = between(a ? a.pos || 0 : null, b ? b.pos || 0 : null);
          x.pos = pos;
          void patch(x.id, { position: pos });
        }}
      >
        <AgendaList task={task} items={items} doneK={doneK} openK={openK} />
      </DndArea>
      {!items.length && !edit && <div className="flxg-muted flxg-ag-empty">{tt("No agenda items.")}</div>}
      {edit && (
        <div className="flxg-ag-add">
          <Input ref={inRef} type="text" aria-label={tt("Add agenda item…")} placeholder={tt("Add agenda item…")} onKeyDown={(ev) => ev.key === 'Enter' && add()} />
        </div>
      )}
    </Sec>
  );
}
function AgendaList({ task, items, doneK, openK }: { task: Detail; items: Child[]; doneK?: string; openK?: string }) {
  const zone = useDropZone('agenda-' + task.id);
  return (
    <div className="flxg-mtg-agenda" ref={zone.ref} {...zone.props}>
      {items.map((x, i) => (
        <AgendaItem key={x.id || x._tmp} task={task} x={x} i={i} doneK={doneK} openK={openK} />
      ))}
    </div>
  );
}
function AgendaItem({ task, x, i, doneK, openK }: { task: Detail; x: Child; i: number; doneK?: string; openK?: string }) {
  const d = useDr();
  const { c, canEdit: edit, D } = d;
  const { e } = c;
  const drag = useDragItem(x.id);
  const files = task.childFiles?.[x.id] ?? [];
  const imgs = files.filter((f) => f.image);
  const isDone = e.isDone(x);
  const exp = !!D.agOpen[x.id] && !!x.id;
  const note = plain(x.description);
  const toggle = () => {
    if (!x.id) return;
    D.agOpen[x.id] = !exp;
    d.render();
  };
  const patch = d.subPatch(task.id);
  return (
    <div ref={drag.ref} className={cls('flxg-ag-item', isDone && 'is-done', exp && 'is-open', (x.sending || D.subPend[x.id]) && 'is-sending', drag.dragging && 'is-drag-hidden')} data-id={x.id || ''} {...drag.props}>
      <div className="flxg-ag-line">
        <span className="flxg-ag-num">{i + 1}.</span>
        <Button type="button" variant="ghost" size={null} className={cls('flxg-sdot', isDone && 'is-done')} disabled={!edit || !x.id} aria-label={isDone ? tt("Mark as not discussed") : tt("Mark as discussed")} title={isDone ? tt("Mark as not discussed") : tt("Mark as discussed")} onClick={() => void patch(x.id, { status: isDone ? openK : doneK })}>
          {isDone && <Ic n="check" s={12} />}
        </Button>
        <Button type="button" variant="ghost" size={null} className="flxg-ag-title" aria-expanded={exp} onClick={toggle}>
          <span className="flxg-ag-t">{x.title}</span>
          {note && !exp && <span className="flxg-ag-note1">{note}</span>}
        </Button>
        {imgs.length > 0 && !exp && (
          <span className="flxg-ag-thumbs">
            {imgs.slice(0, 3).map((f) => (
              <Button key={f.id} type="button" variant="ghost" size={null} className="flxg-img-btn" aria-label={f.name} onClick={() => openLightbox(c, imgs, imgs.indexOf(f))}>
                <FileImg id={f.id} size="thumb" />
              </Button>
            ))}
            {imgs.length > 3 && <span className="flxg-ag-more">+{imgs.length - 3}</span>}
          </span>
        )}
        {files.length > imgs.length && !exp && (
          <span className="flxg-meta">
            <Ic n="clip" s={13} />
            {files.length - imgs.length}
          </span>
        )}
        {x.comments > 0 && (
          <span className="flxg-meta">
            <Ic n="msg" s={13} />
            {x.comments}
          </span>
        )}
        <Button type="button" variant="ghost" size="icon-xs" aria-label={exp ? tt("Collapse") : tt("Open")} onClick={toggle}>
          <Ic n={exp ? 'chevD' : 'chevR'} s={14} />
        </Button>
      </div>
      {exp && <AgendaDetail task={task} x={x} files={files} />}
    </div>
  );
}
function AgendaDetail({ task, x, files }: { task: Detail; x: Child; files: FlxgFile[] }) {
  const d = useDr();
  const { c, canEdit: edit, D } = d;
  const ta = useRef<HTMLTextAreaElement>(null);
  const imgs = files.filter((f) => f.image);
  useLayoutEffect(() => autosize(ta.current));
  const initial = plain(x.description);
  return (
    <div className="flxg-ag-detail" onPointerDown={(ev) => ev.stopPropagation()}>
      {(edit || initial) && (
        <Textarea
          ref={ta}
          className="flxg-ag-notein"
          rows={2}
          aria-label={tt("Add a note…")}
          placeholder={edit ? tt("Add a note…") : ''}
          readOnly={!edit}
          defaultValue={initial}
          onInput={(ev) => autosize(ev.currentTarget)}
          onFocus={() => (D.editing = true)}
          onBlur={(ev) => {
            D.editing = false;
            const v = ev.currentTarget.value.trim();
            if (v === plain(x.description)) return;
            x.description = v ? '<p>' + v.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]!).replace(/\n/g, '<br>') + '</p>' : '';
            void d.subPatch(task.id)(x.id, { description: x.description });
          }}
        />
      )}
      {files.length > 0 && (
        <div className="flxg-ag-files">
          {files.map((f) =>
            f.image ? (
              <Button key={f.id} type="button" variant="ghost" size={null} className="flxg-ag-img" title={f.name} onClick={() => openLightbox(c, imgs, imgs.indexOf(f))}>
                <FileImg id={f.id} size="thumb" alt={f.name} />
              </Button>
            ) : (
              <a key={f.id} className="flxg-ag-file" href="#" onClick={(ev) => (ev.preventDefault(), void downloadFile(c.e, f).catch(c.ui.fail))}>
                <Ic n="file" s={14} />
                <span>{f.name}</span>
              </a>
            ),
          )}
        </div>
      )}
      <div className="flxg-ag-actions">
        {edit && (
          <FileButton
            icon="upload"
            label={tt("Add image / file")}
            multiple
            onFiles={(list) =>
              void Promise.all(list.map((file) => c.e.api.upload(file, { task: x.id, context: 'task' }))).then(
                () => void d.load(task.id),
                (er) => (c.ui.fail(er), void d.load(task.id)),
              )
            }
          />
        )}
        <Button type="button" variant="outline" size="sm" onClick={() => c.e.openTask(x.id)}>
          <Ic n="eye" s={14} />
          {tt("Details and comments")}
        </Button>
        {edit && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() =>
              void c.ui.confirm(tt("Delete agenda item"), tt("\"{n}\" will be deleted.", { n: x.title }), tt("Delete"), true).then((ok) => {
                if (ok) c.e.deleteTask(x.id).then(() => void d.load(task.id), c.ui.fail);
              })
            }
          >
            <Ic n="trash" s={14} />
            {tt("Delete")}
          </Button>
        )}
      </div>
    </div>
  );
}
