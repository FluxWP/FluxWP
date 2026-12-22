// Görev penceresinin ana sütunu: kapak, ad, durum, özellikler, açıklama, alt görevler, ekler.
import { useEffect, useLayoutEffect, useRef, useState, type DragEvent as RDragEvent } from 'react';
import { Button, Textarea } from '@fluxwp/ui/reui';
import { rank } from '../engine';
import { tt } from '../i18n';
import { ago, cls, cv, debounce, dueState, FileButton, FileImg, fmtDue, Ic, pickDate, pickPeople, pickPriority, pickStatus, pickTags, PrioFlag, TagChips } from '../ui';
import { autosize, hasFiles, openLightbox, useDr, type Detail } from './state';
import { Attr, LimitAttrs, People, Sec } from './parts';
import { FieldRow } from './FieldRow';
import { DescEditor } from './DescEditor';
import { SubTable } from './SubTable';
import { FilesSection } from './Files';
import { MeetingBody } from './Meeting';
import { meetingReport } from './report';
import { TaskAi } from './TaskAi';

export function Main({ task }: { task: Detail }) {
  const d = useDr();
  const { c, canEdit: edit, save, D } = d;
  const { e } = c;
  const l = e.list(task.list);
  const mtg = e.isMeetingList(task.list) && (task.kind || 'task') === 'task' && !task.parent;
  const mainRef = useRef<HTMLDivElement>(null);
  const dd = useRef(0);
  const [dropping, setDropping] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const st = e.status(task);
  const doneKey = l?.statuses.find((s) => s.type === 'done')?.key;

  useLayoutEffect(() => {
    const t = titleRef.current;
    if (t && document.activeElement !== t) t.value = task.title;
    autosize(t);
  });
  useEffect(() => {
    if (!D.focusSubAdd) return;
    D.focusSubAdd = false;
    setTimeout(() => {
      const i = mainRef.current?.querySelector<HTMLInputElement>('.flxg-subtable-wrap:not(.is-decision) .flxg-sub-add input');
      i?.scrollIntoView({ block: 'center' });
      i?.focus();
    }, 30);
  });
  // Liste dışı kapsamda alanlar yüklenmemiş olabilir.
  const fieldsAsked = useRef(0);
  useEffect(() => {
    if (e.fieldsFor(task.list).length || fieldsAsked.current === task.list) return;
    fieldsAsked.current = task.list;
    e.api.list(task.list).then((r) => {
      const known = new Set(e.S.fields.map((f) => f.id));
      const add = (r.fields ?? []).filter((f) => !known.has(f.id));
      if (add.length) {
        e.S.fields = [...e.S.fields, ...add];
        e.bump();
      }
    }, () => {});
  }, [task.list, e]);

  const dropProps = edit
    ? {
        onDragEnter: (ev: RDragEvent) => {
          if (!hasFiles(ev)) return;
          ev.preventDefault();
          dd.current++;
          setDropping(true);
        },
        onDragOver: (ev: RDragEvent) => hasFiles(ev) && ev.preventDefault(),
        onDragLeave: () => {
          dd.current = Math.max(0, dd.current - 1);
          if (!dd.current) setDropping(false);
        },
        onDrop: (ev: RDragEvent) => {
          dd.current = 0;
          setDropping(false);
          if (!hasFiles(ev)) return;
          ev.preventDefault();
          void d.uploadTaskFiles(task, Array.from(ev.dataTransfer.files || []));
        },
      }
    : {};

  const coverPick = (anchor: HTMLElement) => {
    const imgs = task.attachments.filter((f) => f.image);
    c.ui.openPop(
      anchor,
      <div className="flxg-pick">
        <div className="flxg-pop-head">{tt("Cover image")}</div>
        {imgs.length ? (
          <div className="flxg-cover-grid">
            {imgs.map((f) => (
              <Button key={f.id} type="button" variant="ghost" size={null} aria-pressed={task.cover === f.id} className="flxg-cover-opt" aria-label={f.name} onClick={() => (c.ui.closePop(), void save({ cover: f.id }))}>
                <FileImg id={f.id} size="thumb" alt={f.name} />
              </Button>
            ))}
          </div>
        ) : (
          <div className="flxg-empty-sm">{tt("No images on this task yet.")}</div>
        )}
        <div className="flxg-row-btns">
          <FileButton
            icon="upload"
            label={tt("Upload new image")}
            accept="image/*"
            onFiles={(list) => {
              c.ui.closePop();
              void d.uploadTaskFiles(task, list.slice(0, 1), { cover: true });
            }}
          />
        </div>
      </div>,
    );
  };

  const statusbar = (
    <div className="flxg-dr-statusbar">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cls('flxg-status', D.pend.status && 'is-pending')}
        aria-label={tt("Status") + ': ' + st.label}
        style={cv(st.color)}
        data-k="status"
        disabled={!edit}
        onClick={(ev) => pickStatus(c, ev.currentTarget, task.list, task.status, (k) => void save({ status: k }))}
      >
        {st.label}
        {edit && <Ic n="chevD" s={14} />}
      </Button>
      {edit && doneKey && st.type !== 'done' && (
        <Button type="button" variant="outline" size="sm" onClick={() => void save({ status: doneKey })}>
          <Ic n="check" s={14} />
          {mtg ? tt("Held") : tt("Complete")}
        </Button>
      )}
      {st.type === 'done' && task.completed && !mtg && <span className="flxg-muted">{tt("Completed: {d}", { d: ago(task.completed) })}</span>}
      {!edit && (
        <span className="flxg-readonly">
          <Ic n="lock" s={13} />
          {rank(d.role) >= 2 ? tt("You can only comment") : tt("View only")}
        </span>
      )}
      {mtg && <span className="flxg-grow" />}
      {mtg && (
        <Button type="button" variant="ghost" size="sm" aria-label={tt("PDF report")} title={tt("Print the meeting report or save it as PDF")} onClick={() => meetingReport(c, task)}>
          <Ic n="printer" s={14} />
          <span className="flxg-tb-label">{tt("PDF report")}</span>
        </Button>
      )}
      {mtg && (
        <Button type="button" variant="ghost" size="icon-sm" aria-pressed={!!D.mtgCustom} aria-label={D.mtgCustom ? tt("Hide customization") : tt("Customize this screen")} title={D.mtgCustom ? tt("Hide customization") : tt("Customize this screen")} onClick={() => ((D.mtgCustom = !D.mtgCustom), d.render())}>
          <Ic n="dots" s={16} />
        </Button>
      )}
    </div>
  );

  const due = dueState(task.due, st.type === 'done');
  const dates = (
    <span className="flxg-dates">
      <Button type="button" variant="ghost" size="sm" disabled={!edit} onClick={(ev) => (ev.stopPropagation(), pickDate(c, ev.currentTarget, task.start, (v) => void save({ start: v }), { label: tt("Start") }))}>
        {task.start ? fmtDue(task.start) : tt("Start")}
      </Button>
      <Ic n="chevR" s={13} />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={due && 'is-' + due}
        disabled={!edit}
        onClick={(ev) => (ev.stopPropagation(), pickDate(c, ev.currentTarget, task.due, (v) => void save({ due: v }), { label: tt("Due") }))}
      >
        {task.due ? fmtDue(task.due) : tt("Due")}
      </Button>
    </span>
  );
  const peopleEdit = edit ? (a: HTMLElement) => pickPeople(c, a, task.assignees, debounce((ids: number[]) => void save({ assignees: ids }), 700)) : null;
  const tagsEdit = edit ? (a: HTMLElement) => pickTags(c, a, l ? l.space_id : 0, task.tags, debounce((ids: number[]) => void save({ tags: ids }), 700)) : null;
  const prioEdit = edit ? (a: HTMLElement) => pickPriority(c, a, task.priority, (n) => void save({ priority: n })) : null;

  return (
    <div ref={mainRef} className={cls('flxg-dr-main', mtg && 'is-meeting', dropping && 'is-dropping')} {...dropProps}>
      {task.cover > 0 && (
        <div className="flxg-dr-cover">
          <Button
            type="button"
            variant="ghost"
            size={null}
            className="flxg-img-btn"
            aria-label={tt("Cover image")}
            onClick={() => {
              const imgs = task.attachments.filter((f) => f.image);
              openLightbox(c, imgs, imgs.findIndex((f) => f.id === task.cover));
            }}
          >
            <FileImg id={task.cover} size="thumb" />
          </Button>
          {edit && (
            <div className="flxg-dr-cover-btns">
              <Button type="button" variant="outline" size="sm" onClick={(ev) => coverPick(ev.currentTarget)}>
                <Ic n="image" s={14} />
                {tt("Change cover")}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => void save({ cover: 0 })}>
                {tt("Remove")}
              </Button>
            </div>
          )}
        </div>
      )}
      <div className="flxg-dr-sticky">
        <Textarea
          ref={titleRef}
          className={'flxg-dr-title' + (D.pend.title ? ' is-pending' : '')}
          rows={1}
          readOnly={!edit}
          aria-label={tt("Task name")}
          defaultValue={task.title}
          onInput={(ev) => autosize(ev.currentTarget)}
          onFocus={() => (D.editing = true)}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter') {
              ev.preventDefault();
              ev.currentTarget.blur();
            }
          }}
          onBlur={(ev) => {
            D.editing = false;
            const v = ev.currentTarget.value.replace(/\s+/g, ' ').trim();
            if (v && v !== task.title) void save({ title: v });
            else ev.currentTarget.value = task.title;
          }}
        />
        {statusbar}
      </div>
      {mtg ? (
        <MeetingBody task={task} />
      ) : (
        <>
          <LimitAttrs
            rows={[
              <Attr key="a" icon="users" label={tt("Assignees")} k="assignees" onEdit={peopleEdit}>
                <People ids={task.assignees} empty={tt("Empty")} />
              </Attr>,
              <Attr key="d" icon="calendar" label={tt("Dates")} k="start due">
                {dates}
              </Attr>,
              <Attr key="p" icon="flag" label={tt("Priority")} k="priority" onEdit={prioEdit}>
                {task.priority ? <PrioFlag n={task.priority} label /> : <span className="flxg-muted">{tt("Empty")}</span>}
              </Attr>,
              <Attr key="t" icon="tag" label={tt("Tags")} k="tags" onEdit={tagsEdit}>
                {task.tags.length ? <TagChips ids={task.tags} /> : <span className="flxg-muted">{tt("Empty")}</span>}
              </Attr>,
              ...e.fieldsFor(task.list).map((f) => <FieldRow key={'f' + f.id} task={task} f={f} />),
            ]}
          />
          <Sec
            k="desc"
            cls="flxg-sec-box"
            head={tt("Description")}
            tools={
              e.S.me?.can.ai &&
              d.canComment && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="is-ai"
                  aria-expanded={D.ai?.task === task.id}
                  onClick={() => {
                    D.ai = D.ai?.task === task.id ? null : { task: task.id, state: 'menu' };
                    d.render();
                  }}
                >
                  <Ic n="sparkle" s={14} />
                  {tt("AI")}
                </Button>
              )
            }
          >
            {D.ai?.task === task.id && <TaskAi task={task} />}
            <DescEditor task={task} />
          </Sec>
          <SubTable task={task} />
          <FilesSection task={task} />
        </>
      )}
    </div>
  );
}
