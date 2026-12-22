// Alt görevler (ve toplantı kararları) tablosu.
import { useRef, useState, type ReactNode } from 'react';
import { Check } from '@fluxwp/ui';
import { Button, Input, Progress } from '@fluxwp/ui/reui';
import { tt } from '../i18n';
import { cls, cv, Ic, type Ctx } from '../ui';
import { builtinCols, Cell, fieldTypeIcon } from '../views';
import { inflight, settle, useDr, type Child, type Detail, type SubCol, type SubOpts } from './state';
import { Sec } from './parts';

const SUB_DEFAULT = ['assignees'];
const subDefault = (): SubOpts => ({ kind: 'task', key: 'sub-cols', title: tt("Subtasks"), head: tt("Task name"), ph: tt("Add subtask…"), def: SUB_DEFAULT });
function subColDefs(c: Ctx, task: Detail, o: SubOpts): SubCol[] {
  const defs: SubCol[] = builtinCols(c.e)
    .filter((x) => !['list', 'comments'].includes(x.key))
    .map((x) => ({ ...x }));
  if (o.kind === 'decision')
    for (const x of defs) {
      if (x.key === 'assignees') x.name = tt("Owner");
      if (x.key === 'due') x.name = tt("Due date");
    }
  for (const f of c.e.fieldsFor(task.list))
    defs.push({ key: 'f' + f.id, name: f.name, w: f.type === 'textarea' ? '200px' : '140px', field: { key: 'f' + f.id, id: f.id, ids: [f.id], name: f.name, type: f.type, options: (f.options ?? {}) as Record<string, unknown> } });
  return defs;
}
export function SubTable({ task, o: oIn }: { task: Detail; o?: SubOpts }) {
  const d = useDr();
  const { c, canEdit: edit, D } = d;
  const { e } = c;
  const o = oIn ?? subDefault();
  const l = e.list(task.list);
  const tableRef = useRef<HTMLDivElement>(null);
  const inRef = useRef<HTMLInputElement>(null);
  const all = [...(task.children ?? []), ...(task.subtree ?? [])] as Child[];
  const kids: Record<number, Child[]> = {};
  for (const ch of all) (kids[ch.parent || task.id] ??= []).push(ch);
  const direct = (task.children ?? []).filter((x) => (x.kind || 'task') === o.kind);
  const defs = subColDefs(c, task, o);
  const want = e.pref<string[]>(o.key) ?? o.def;
  const cols = want.map((k) => defs.find((x) => x.key === k)).filter(Boolean) as SubCol[];
  const limit = task.depthLimit || e.depthLimit(task.list);
  const depth0 = task.depth || 0;
  const canAdd = edit && depth0 < limit;
  const narrow = d.mobile;
  const wkey = o.key.replace('-cols', '-w');
  const widths = useRef<Record<string, number>>({});
  widths.current = { ...(e.pref<Record<string, number>>(wkey) ?? {}), ...widths.current };
  const tplOf = () =>
    (widths.current.title ? widths.current.title + 'px' : 'minmax(' + (narrow ? 150 : 220) + 'px, 1fr)') +
    ' ' +
    cols.map((x) => (widths.current[x.key] || Math.min(parseInt(x.w, 10) || 140, narrow ? 110 : 170)) + 'px').join(' ') +
    ' 36px';
  const done = direct.filter((x) => e.isDone(x)).length;
  const patch = d.subPatch(task.id);

  const colPick = (anchor: HTMLElement) => {
    const Pick = () => {
      const [w, setW] = useState<string[]>((e.pref<string[]>(o.key) ?? o.def).slice());
      return (
        <div className="flxg-fieldspop">
          <div className="flxg-pop-head">{o.kind === 'decision' ? tt("Decision columns") : tt("Subtask columns")}</div>
          {defs.map((x) => {
            const on = w.includes(x.key);
            return (
              <Check
                  key={x.key}
                  checked={on}
                  onChange={() => {
                    const n = on ? w.filter((k) => k !== x.key) : [...w, x.key];
                    setW(n);
                    e.setPref(o.key, n);
                  }}
                >
                {x.field && <span className="flxg-ftype">{fieldTypeIcon(x.field.type)}</span>}
                {x.name}
              </Check>
            );
          })}
        </div>
      );
    };
    c.ui.openPop(anchor, <Pick />, { alignRight: true, inline: true });
  };
  const headCell = (key: string, name: string) => (
    <span key={key} className="flxg-subhead">
      {name}
      {!narrow && (
        <span
          className="flxg-col-resize"
          title={tt("Drag to resize, double-click to reset")}
          aria-hidden="true"
          onPointerDown={(ev) => {
            if (ev.button !== 0) return;
            ev.preventDefault();
            const sx = ev.clientX;
            const sw = (ev.currentTarget.parentElement as HTMLElement).getBoundingClientRect().width;
            document.body.classList.add('flxg-col-resizing');
            const mv = (m: PointerEvent) => {
              widths.current[key] = Math.round(Math.max(key === 'title' ? 140 : 60, Math.min(700, sw + m.clientX - sx)));
              tableRef.current?.style.setProperty('--subcols', tplOf());
            };
            const up = () => {
              document.removeEventListener('pointermove', mv);
              document.removeEventListener('pointerup', up);
              document.body.classList.remove('flxg-col-resizing');
              e.setPref(wkey, { ...widths.current });
            };
            document.addEventListener('pointermove', mv);
            document.addEventListener('pointerup', up);
          }}
          onDoubleClick={() => {
            delete widths.current[key];
            const p = { ...(e.pref<Record<string, number>>(wkey) ?? {}) };
            delete p[key];
            tableRef.current?.style.setProperty('--subcols', tplOf());
            e.setPref(wkey, Object.keys(p).length ? p : null);
          }}
        />
      )}
    </span>
  );

  const rows: ReactNode[] = [];
  const addRow = (x: Child, depth: number) => {
    const cs = e.status(x);
    const cl = e.list(x.list);
    const doneK = cl?.statuses.find((s) => s.type === 'done')?.key;
    const openK = cl?.statuses[0]?.key;
    const ch = kids[x.id] ?? [];
    const isOpen = ch.length > 0 && D.subOpen[x.id] !== false;
    const canEditC = edit && !!x.id;
    rows.push(
      <div key={x.id || x._tmp} className={cls('flxg-subrow', cs.type === 'done' && 'is-done', (x.sending || D.subPend[x.id]) && 'is-sending', depth > 0 && 'is-nested')}>
        <div className="flxg-subcell flxg-subname">
          <span className="flxg-subindent" style={{ ['--depth' as string]: depth }} />
          {ch.length ? (
            <Button type="button" variant="ghost" size="icon-xs" className={cls('flxg-subcaret', isOpen && 'is-open')} aria-expanded={isOpen} aria-label={isOpen ? tt("Hide subtasks") : tt("Show subtasks")} onClick={() => ((D.subOpen[x.id] = !isOpen), d.render())}>
              <Ic n="chevR" s={14} />
            </Button>
          ) : (
            <span className="flxg-subcaret is-empty" />
          )}
          <Button type="button" variant="ghost" size={null} className={cls('flxg-sdot', cs.type === 'done' && 'is-done')} aria-label={tt("Status") + ': ' + cs.label} style={cv(cs.color)} disabled={!canEditC} title={cs.label} onClick={() => void patch(x.id, { status: cs.type === 'done' ? openK : doneK })}>
            {cs.type === 'done' && <Ic n="check" s={11} />}
          </Button>
          <Button type="button" variant="ghost" size={null} className={cls('flxg-title', cs.type === 'done' && 'is-done')} onClick={() => x.id && e.openTask(x.id)}>
            {x.title}
          </Button>
          {x.subtasks > 0 && !ch.length && (
            <span className="flxg-meta" title={tt("Subtask")}>
              <Ic n="subtask" s={13} />
              {x.subtasks}
            </span>
          )}
          {canEditC && depth0 + depth + 1 < limit && (
            <Button type="button" variant="ghost" size="icon-xs" className="flxg-row-actions" title={tt("Add subtask")} onClick={() => ((D.focusSubAdd = true), e.openTask(x.id))}>
              <Ic n="plus" s={14} />
            </Button>
          )}
        </div>
        {cols.map((col) => (
          <div key={col.key} className="flxg-subcell">
            {x.id ? <Cell task={x} col={col} patch={patch} after={() => void d.load(task.id)} /> : null}
          </div>
        ))}
        <span />
      </div>,
    );
    if (isOpen) for (const k of ch) addRow(k, depth + 1);
  };
  for (const x of direct) addRow(x, 0);

  const add = () => {
    const v = inRef.current!.value.trim();
    if (!v) return;
    inRef.current!.value = '';
    const tid = task.id;
    const tmp = { id: 0, _tmp: 's' + Date.now(), kind: o.kind, title: v, list: task.list, status: l?.statuses[0]?.key ?? '', assignees: [], tags: [], fields: {}, priority: 0, due: '', start: '', sending: true, parent: tid } as unknown as Child;
    task.children.push(tmp);
    inflight(tid).children.push(tmp);
    d.render();
    e.createTask({ list: task.list, parent: tid, title: v, kind: o.kind }).then(
      (nt) => {
        settle(D, tid, 'children', tmp, nt as Child);
        const lt = e.S.tasks[tid];
        if (lt && o.kind === 'task') lt.subtasks = (lt.subtasks || 0) + 1;
        if (lt && o.kind === 'decision') lt.decisions = (lt.decisions || 0) + 1;
        e.keepTask(tid);
        e.bump();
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

  const head = (
    <>
      {o.title}
      {direct.length > 0 && <span className="flxg-gcount">{done + '/' + direct.length}</span>}
      {direct.length > 0 && (
        <Progress className="flxg-subprog" value={done} max={direct.length} aria-label={o.title} />
      )}
    </>
  );
  return (
    <Sec k={o.kind === 'decision' ? 'decisions' : 'subtasks'} cls={cls('flxg-subtable-wrap', o.kind !== 'task' && 'is-' + o.kind)} head={head}>
      {(direct.length > 0 || canAdd) && (
        <div className="flxg-subtable-scroll">
          <div ref={tableRef} className="flxg-subtable" style={{ ['--subcols' as string]: tplOf() }}>
            <div className="flxg-subrow is-head">
              {headCell('title', o.head)}
              {cols.map((x) => headCell(x.key, x.name))}
              <span className="flxg-subpick">
                <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Show / hide columns")} title={tt("Show / hide columns")} onClick={(ev) => colPick(ev.currentTarget)}>
                  <Ic n="plus" s={15} />
                </Button>
              </span>
            </div>
            {rows}
            {canAdd && (
              <div className="flxg-subrow flxg-sub-add">
                <div className="flxg-subcell flxg-subname">
                  <Input ref={inRef} type="text" aria-label={o.ph} placeholder={o.ph} onKeyDown={(ev) => ev.key === 'Enter' && add()} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Sec>
  );
}
