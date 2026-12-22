// Flux Tasks yapı yönetimi (WP assets/js/pages.js karşılığı): proje / klasör / liste menüleri, yeni proje ve
// liste pencereleri, liste ayarları (genel, durumlar, özel alanlar, yetkiler), listeyi taşıma, sol ağaçta sürükle-bırak.
import { useEffect, useRef, useState } from 'react';
import type { FlxgField, FlxgList, FlxgListMembers, FlxgMember, FlxgMoveCheck, FlxgRole, FlxgSpace, FlxgStatus } from '@fluxwp/core';
import { between, norm, rank, store } from './engine';
import { tt } from './i18n';
import { Check } from '@fluxwp/ui';
import { Button, ColorField, Field, Input, Segmented, SelectGroup, SelectLabel, SelectOption, Skeleton } from '@fluxwp/ui/reui';
import { Choice, Swatch, Toggle } from './fields';
import { Avatar, cls, Ic, pickPeople, type Ctx } from './ui';
import { fieldTypeIcon } from './views';

export const COLORS = ['#2e7d32', '#16a34a', '#0d9488', '#0284c7', '#2563eb', '#7c3aed', '#c026d3', '#db2777', '#dc2626', '#ea580c', '#ca8a04', '#64748b'];
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/* ---------------- Sol ağaç: açık projeler ve klasörler (cihazda saklanır) ---------------- */
type Listener = () => void;
const treeSubs = new Set<Listener>();
function readMap(k: string): Record<string, 1> {
  return store.json<Record<string, 1>>(k) ?? {};
}
export const tree = {
  subscribe(f: Listener) {
    treeSubs.add(f);
    return () => void treeSubs.delete(f);
  },
  get(k: 'sp-open' | 'collapsed') {
    return readMap(k);
  },
  set(k: 'sp-open' | 'collapsed', key: string | number, v: boolean) {
    const m = readMap(k);
    if (v) m[key] = 1;
    else delete m[key];
    store.set(k, JSON.stringify(m));
    treeSubs.forEach((f) => f());
  },
};

export function Skel({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flxg-skel">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} style={{ width: ['70%', '86%', '60%', '78%'][i % 4] }} />
      ))}
    </div>
  );
}

/* ---------------- Ortak parçalar ---------------- */
export function ColorPicker({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  const [cur, setCur] = useState(value);
  const pick = (c: string) => (setCur(c), onPick(c));
  return (
    <div className="flxg-colors">
      {COLORS.map((c) => (
        <Button key={c} type="button" variant="ghost" size={null} aria-pressed={c === cur} className="flxg-color" style={{ background: c }} aria-label={c} onClick={() => pick(c)} />
      ))}
      <ColorField swatchOnly value={cur} aria-label={tt("Custom color")} onValueChange={pick} />
    </div>
  );
}

function RoleSelect({ c, value, onChange, ...rest }: { c: Ctx; value: string; onChange: (v: FlxgRole) => void; id?: string; 'aria-label'?: string }) {
  const roles = (c.e.S.config as { roles?: Record<string, string> }).roles ?? {};
  return <Choice {...rest} initial={value} options={Object.entries(roles)} onPick={(v) => onChange(v as FlxgRole)} />;
}

function MembersEditor({ c, members, empty, defRole = 'edit' }: { c: Ctx; members: FlxgMember[]; empty?: string; defRole?: FlxgRole }) {
  const [, force] = useState(0);
  const redraw = () => force((n) => n + 1);
  return (
    <div className="flxg-members">
      {members.map((m, i) => {
        const u = c.e.S.users[m.user];
        return (
          <div key={m.user} className="flxg-member">
            <Avatar u={u} size={28} />
            <span className="flxg-grow">{u ? u.name : '#' + m.user}</span>
            <RoleSelect c={c} aria-label={tt("Permissions") + ': ' + (u ? u.name : '#' + m.user)} value={m.role} onChange={(v) => (m.role = v)} />
            <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Remove")} onClick={() => (members.splice(i, 1), redraw())}>
              <Ic n="x" s={15} />
            </Button>
          </div>
        );
      })}
      {!members.length && <div className="flxg-empty-sm">{empty ?? tt("No members added yet.")}</div>}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={(ev) =>
          pickPeople(
            c,
            ev.currentTarget,
            members.map((m) => m.user),
            (ids) => {
              for (const id of ids) if (!members.some((m) => m.user === id)) members.push({ user: id, role: defRole });
              for (let j = members.length - 1; j >= 0; j--) if (!ids.includes(members[j]!.user)) members.splice(j, 1);
              redraw();
            },
          )
        }
      >
        <Ic n="plus" s={14} />
        {tt("Add person")}
      </Button>
    </div>
  );
}

function Radios<K extends string>({ name, value, opts, onChange }: { name: string; value: K; opts: [K, string, string][]; onChange: (k: K) => void }) {
  return (
    <>
      {opts.map(([k, label, help]) => (
        <Check key={k} radio name={name} checked={value === k} onChange={() => onChange(k)} note={help}>
          {label}
        </Check>
      ))}
    </>
  );
}

/* ---------------- Proje penceresi ---------------- */
type SpaceDraft = { name: string; color: string; access: string; default_role: string; subtask_depth: number; list?: string };
function SpaceForm({ c, sp, d, st }: { c: Ctx; sp: FlxgSpace | null; d: SpaceDraft; st: { members: FlxgMember[]; loaded: boolean; name: HTMLInputElement | null } }) {
  const [access, setAccess] = useState(d.access);
  const [loaded, setLoaded] = useState(st.loaded);
  useEffect(() => {
    if (!sp) return;
    c.e.api.spaceMembers(sp.id).then((r) => {
      st.members = r.members;
      st.loaded = true;
      setLoaded(true);
    }, c.ui.fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="flxg-form">
      <Field label={tt("Name")}>
        <Input ref={(el) => void (st.name = el)} type="text" defaultValue={d.name} placeholder={tt("Project name")} autoFocus onChange={(ev) => (d.name = ev.target.value)} />
      </Field>
      <Field group label={tt("Color")}>
        <ColorPicker value={d.color} onPick={(v) => (d.color = v)} />
      </Field>
      <Field group label={tt("Access")}>
        <div className="flxg-radios">
          <Radios
            name="flxg-acc"
            value={access}
            onChange={(k) => ((d.access = k), setAccess(k))}
            opts={[
              ['everyone', tt("Everyone"), tt("Everyone who can use Tasks can enter this project.")],
              ['members', tt("Members only"), tt("Only the people added below can see it.")],
            ]}
          />
        </div>
      </Field>
      {access === 'everyone' && (
        <Field label={tt("Default role for everyone")}>
          <RoleSelect c={c} value={d.default_role} onChange={(v) => (d.default_role = v)} />
        </Field>
      )}
      <Field group label={tt("Members and their roles")}>
        {loaded ? <MembersEditor c={c} members={st.members} empty={sp ? undefined : tt("You will be added as a manager.")} /> : <Skel />}
      </Field>
      <Field label={tt("Subtask nesting limit")} help={tt("How many levels of subtasks can be nested under a task (1–10). Default is 3.")}>
        <Input type="number" min={1} max={10} step={1} defaultValue={d.subtask_depth} onChange={(ev) => (d.subtask_depth = Math.max(1, Math.min(10, parseInt(ev.target.value, 10) || 3)))} />
      </Field>
      {!sp && (
        <Field label={tt("First list")}>
          <Input type="text" defaultValue={d.list} onChange={(ev) => (d.list = ev.target.value)} />
        </Field>
      )}
    </div>
  );
}

export function spaceModal(c: Ctx, sp: FlxgSpace | null = null) {
  const { e, ui } = c;
  const d: SpaceDraft = sp
    ? { name: sp.name, color: sp.color, access: sp.access, default_role: sp.default_role ?? 'edit', subtask_depth: sp.subtask_depth || 3 }
    : { name: '', color: COLORS[0]!, access: 'everyone', default_role: 'edit', subtask_depth: 3, list: tt("Tasks") };
  const st = { members: [] as FlxgMember[], loaded: !sp, name: null as HTMLInputElement | null };
  ui.modal({
    title: sp ? tt("Project settings") : tt("New project"),
    body: <SpaceForm c={c} sp={sp} d={d} st={st} />,
    actions: [
      { label: tt("Cancel") },
      {
        label: sp ? tt("Save") : tt("Create"),
        primary: true,
        onClick: async () => {
          d.name = d.name.trim();
          if (!d.name) {
            st.name?.focus();
            return false;
          }
          if (sp) {
            const r = await e.api.updateSpace(sp.id, { name: d.name, color: d.color, subtask_depth: d.subtask_depth });
            if (r?.spaces) e.applyStructure(r);
            if (st.loaded) e.applyStructure(await e.api.saveSpaceMembers(sp.id, { members: st.members, access: d.access, default_role: d.default_role }));
            ui.toast(tt("Project saved"));
            return true;
          }
          const r = await e.api.createSpace({ ...d });
          e.applyStructure(r);
          if (st.members.length && r.id) e.applyStructure(await e.api.saveSpaceMembers(r.id, { members: st.members }));
          if (r.id) {
            tree.set('sp-open', r.id, true);
            void e.go({ page: 'space', id: r.id });
          }
          return true;
        },
      },
    ],
  });
}

/* ---------------- Yeni liste ---------------- */
type ListDraft = { name: string; color: string; access: string; folder: number; kind: 'task' | 'meeting' };
function ListForm({ c, spaceId, d, st }: { c: Ctx; spaceId: number; d: ListDraft; st: { name: HTMLInputElement | null } }) {
  const [kind, setKind] = useState(d.kind);
  const folders = c.e.S.folders.filter((f) => f.space_id === spaceId);
  return (
    <div className="flxg-form">
      <Field group label={tt("Template")}>
        <div className="flxg-tpl-pick">
          {(
            [
              ['task', 'list', tt("Task list"), tt("Tasks, subtasks, statuses")],
              ['meeting', 'meeting', tt("Meeting list"), tt("Meetings, agenda, decisions, PDF report")],
            ] as const
          ).map(([k, ic, label, help]) => (
            <Button key={k} type="button" variant="outline" size={null} aria-pressed={kind === k} className="flxg-tpl" onClick={() => ((d.kind = k), setKind(k))}>
              <Ic n={ic} s={18} />
              <span className="flxg-tpl-txt">
                <b>{label}</b>
                <small>{help}</small>
              </span>
            </Button>
          ))}
        </div>
      </Field>
      <Field label={tt("Name")}>
        <Input
          ref={(el) => void (st.name = el)}
          type="text"
          autoFocus
          placeholder={kind === 'meeting' ? tt("e.g. Board meetings") : tt("List name")}
          onChange={(ev) => (d.name = ev.target.value)}
        />
      </Field>
      <Field group label={tt("Color")}>
        <ColorPicker value={d.color} onPick={(v) => (d.color = v)} />
      </Field>
      {folders.length > 0 && (
        <Field label={tt("Folder")}>
          <Choice initial={d.folder} options={[[0, tt("No folder (under the project)")], ...folders.map((f) => [f.id, f.name] as const)]} onPick={(v) => (d.folder = +v)} />
        </Field>
      )}
      <Toggle initial={false} onPick={(on) => (d.access = on ? 'members' : 'inherit')} note={tt("Only the people you add can see it. When off, project members can see it.")}>
        {tt("Private list")}
      </Toggle>
    </div>
  );
}

export function listModal(c: Ctx, spaceId: number, folderId = 0, kind: 'task' | 'meeting' = 'task') {
  const { e, ui } = c;
  const d: ListDraft = { name: '', color: COLORS[4]!, access: 'inherit', folder: folderId, kind };
  const st = { name: null as HTMLInputElement | null };
  ui.modal({
    title: tt("New list"),
    body: <ListForm c={c} spaceId={spaceId} d={d} st={st} />,
    actions: [
      { label: tt("Cancel") },
      {
        label: tt("Create"),
        primary: true,
        onClick: async () => {
          d.name = d.name.trim();
          if (!d.name) {
            st.name?.focus();
            return false;
          }
          const r = await e.api.createList({ space: spaceId, folder: d.folder, name: d.name, color: d.color, access: d.access, kind: d.kind });
          e.applyStructure(r);
          if (r.id) void e.go({ page: 'list', id: r.id });
          return true;
        },
      },
    ],
  });
}

/* ---------------- Liste ayarları ---------------- */
type LTab = 'general' | 'statuses' | 'fields' | 'access';
function ListSettings({ c, listId, tab }: { c: Ctx; listId: number; tab: LTab }) {
  const { e } = c;
  const [cur, setCur] = useState<LTab>(tab);
  const [fields, setFields] = useState<FlxgField[] | null>(null);
  const [members, setMembers] = useState<FlxgListMembers | null>(null);
  const l = e.list(listId);
  useEffect(() => {
    if (cur === 'fields' && !fields) e.api.list(listId).then((r) => setFields(r.fields ?? []), c.ui.fail);
    if (cur === 'access' && !members) e.api.listMembers(listId).then(setMembers, c.ui.fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, fields, members]);
  if (!l) return null;
  return (
    <div className="flxg-lset">
      <Segmented
        full
        className="flxg-lset-tabs"
        aria-label={tt("List settings")}
        value={cur}
        onValueChange={setCur}
        options={[
          { value: 'general', label: tt("General") },
          { value: 'statuses', label: tt("Statuses") },
          { value: 'fields', label: tt("Custom fields") },
          { value: 'access', label: tt("Permissions") },
        ]}
      />
      <div className="flxg-lset-pane">
        {cur === 'general' && <ListGeneral c={c} l={l} />}
        {cur === 'statuses' && <ListStatuses c={c} l={l} />}
        {cur === 'fields' && (fields ? <ListFields c={c} l={l} fields={fields} setFields={setFields} /> : <Skel rows={2} />)}
        {cur === 'access' && (members ? <ListAccess c={c} l={l} m={members} reload={() => setMembers(null)} /> : <Skel rows={2} />)}
      </div>
    </div>
  );
}

function ListGeneral({ c, l }: { c: Ctx; l: FlxgList }) {
  const { e, ui } = c;
  const d = useRef<{ name: string; color: string; folder_id: number; kind: string; space_id?: number }>({ name: l.name, color: l.color, folder_id: l.folder_id, kind: l.kind ?? 'task' }).current;
  const [space, setSpace] = useState(l.space_id);
  const folders = e.S.folders.filter((f) => f.space_id === space);
  return (
    <div className="flxg-form">
      <Field label={tt("Name")}>
        <Input type="text" defaultValue={l.name} onChange={(ev) => (d.name = ev.target.value)} />
      </Field>
      <Field label={tt("List type")}>
        <Choice
          initial={d.kind}
          options={[
            ['task', tt("Task list")],
            ['meeting', tt("Meeting list")],
          ]}
          onPick={(v) => (d.kind = v)}
        />
      </Field>
      <Field group label={tt("Color")}>
        <ColorPicker value={l.color} onPick={(v) => (d.color = v)} />
      </Field>
      <Field label={tt("Folder")}>
        <Choice key={space} initial={space === l.space_id ? l.folder_id : 0} options={[[0, tt("No folder (under the project)")], ...folders.map((f) => [f.id, f.name] as const)]} onPick={(v) => (d.folder_id = +v)} />
      </Field>
      {e.S.spaces.length > 1 && (
        <Field label={tt("Project")}>
          <Choice
            initial={l.space_id}
            options={e.S.spaces.filter((sp) => rank(sp.role) >= 3).map((sp) => [sp.id, sp.name] as const)}
            onPick={(v) => {
              d.space_id = +v;
              d.folder_id = 0;
              setSpace(d.space_id);
            }}
          />
        </Field>
      )}
      <div className="flxg-row-btns">
        <Button
          type="button"
          onClick={() => {
            const body = { ...d, name: d.name.trim() || l.name };
            e.api.updateList(l.id, body).then((r) => (e.applyStructure(r), ui.toast(tt("Saved"))), ui.fail);
          }}
        >
          {tt("Save")}
        </Button>
      </div>
    </div>
  );
}

function ListStatuses({ c, l }: { c: Ctx; l: FlxgList }) {
  const { e, ui } = c;
  const [arr, setArr] = useState<FlxgStatus[]>(() => clone(l.statuses));
  const set = (a: FlxgStatus[]) => setArr([...a]);
  const move = (i: number, to: number) => {
    const a = [...arr];
    a.splice(to, 0, a.splice(i, 1)[0]!);
    set(a);
  };
  return (
    <>
      <p className="flxg-muted">{tt("Tasks in a deleted status move to the first status. Statuses of the \"Done\" type count the task as finished.")}</p>
      <div className="flxg-statuses">
        {arr.map((s, i) => (
          <div key={(s.key || 'new') + i} className="flxg-status-edit">
            <div className="flxg-updown">
              <Button type="button" variant="ghost" size="icon-xs" disabled={i === 0} aria-label={tt("Move up") + ': ' + s.label} onClick={() => move(i, i - 1)}>
                <Ic n="chevU" s={12} />
              </Button>
              <Button type="button" variant="ghost" size="icon-xs" disabled={i === arr.length - 1} aria-label={tt("Move down") + ': ' + s.label} onClick={() => move(i, i + 1)}>
                <Ic n="chevD" s={12} />
              </Button>
            </div>
            <Swatch initial={s.color} label={tt("Color") + ': ' + s.label} onPick={(v) => (s.color = v)} />
            <Input type="text" aria-label={tt("Status")} defaultValue={s.label} onChange={(ev) => (s.label = ev.target.value)} />
            <Choice
              initial={s.type}
              aria-label={tt("Type") + ': ' + s.label}
              options={[
                ['open', tt("Not finished")],
                ['done', tt("Done")],
              ]}
              onPick={(v) => (s.type = v as FlxgStatus['type'])}
            />
            <Button type="button" variant="ghost" size="icon-sm" disabled={arr.length < 2} aria-label={tt("Delete")} onClick={() => set(arr.filter((_, j) => j !== i))}>
              <Ic n="trash" s={15} />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const a = [...arr];
            a.splice(Math.max(0, a.length - 1), 0, { key: '', label: tt("New status"), color: '#f59e0b', type: 'open' });
            set(a);
          }}
        >
          <Ic n="plus" s={14} />
          {tt("Add status")}
        </Button>
      </div>
      <div className="flxg-row-btns">
        <Button
          type="button"
          onClick={() =>
            e.api.updateList(l.id, { statuses: arr }).then((r) => {
              e.applyStructure(r);
              ui.toast(tt("Statuses saved"));
              if (e.S.scope) void e.reloadTasks();
              const nl = e.list(l.id);
              if (nl) setArr(clone(nl.statuses));
            }, ui.fail)
          }
        >
          {tt("Save")}
        </Button>
      </div>
    </>
  );
}

function ListFields({ c, l, fields, setFields }: { c: Ctx; l: FlxgList; fields: FlxgField[]; setFields: (f: FlxgField[]) => void }) {
  const { e, ui } = c;
  const [edit, setEdit] = useState<FlxgField | 'new' | null>(null);
  const types = e.S.config.fieldTypes;
  const after = (list: FlxgField[]) => {
    const S = e.S;
    if (S.scope && S.scope.type === 'list' && S.scope.id === l.id) S.fields = list.slice();
    else if (S.scope) S.fields = S.fields.filter((f) => f.list_id !== l.id).concat(list);
    setFields(list);
    setEdit(null);
    e.emit('view');
    e.bump();
  };
  if (edit) return <FieldForm c={c} l={l} f={edit === 'new' ? null : edit} cancel={() => setEdit(null)} done={after} />;
  return (
    <>
      <div className="flxg-fieldlist">
        {fields.map((f) => (
          <div key={f.id} className="flxg-fielditem">
            <span className="flxg-ftype">{fieldTypeIcon(f.type)}</span>
            <span className="flxg-grow">
              <b>{f.name}</b>
              <small className="flxg-muted">{' · ' + (types[f.type] ?? f.type)}</small>
            </span>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Edit")} onClick={() => setEdit(f)}>
              <Ic n="edit" s={15} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={tt("Delete")}
              onClick={() =>
                void ui.confirm(tt("Delete field"), tt("The field \"{n}\" and its values on all tasks will be deleted.", { n: f.name }), tt("Delete"), true).then((ok) => {
                  if (ok) e.api.deleteField(f.id).then((r) => after(r.fields ?? []), ui.fail);
                })
              }
            >
              <Ic n="trash" s={15} />
            </Button>
          </div>
        ))}
        {!fields.length && <div className="flxg-empty-sm">{tt("This list has no custom fields. You can add fields such as text, number, date, dropdown, star rating or file.")}</div>}
      </div>
      <div className="flxg-row-btns is-left">
        <Button type="button" variant="outline" onClick={() => setEdit('new')}>
          <Ic n="plus" s={14} />
          {tt("Add field")}
        </Button>
      </div>
    </>
  );
}

function FieldForm({ c, l, f, cancel, done }: { c: Ctx; l: FlxgList; f: FlxgField | null; cancel: () => void; done: (list: FlxgField[]) => void }) {
  const { e, ui } = c;
  const d = useRef<{ name: string; type: string; options: FlxgField['options'] }>(f ? clone({ name: f.name, type: f.type, options: f.options ?? {} }) : { name: '', type: 'text', options: {} }).current;
  const [type, setType] = useState(d.type);
  const [choices, setChoices] = useState(() => d.options.choices ?? [{ id: '', label: '', color: COLORS[1]! }]);
  const nameRef = useRef<HTMLInputElement>(null);
  const types = e.S.config.fieldTypes;
  const hasChoices = type === 'dropdown' || type === 'labels';
  const save = () => {
    d.name = d.name.trim();
    if (!d.name) return nameRef.current?.focus();
    if (hasChoices) d.options.choices = choices;
    const p = f ? e.api.updateField(f.id, { name: d.name, options: d.options }) : e.api.createField(l.id, d);
    p.then((r) => {
      const S = e.S;
      // Yeni alan görünümlerde varsayılan olarak görünür olsun.
      if (!f && r.field && S.draft && S.scope?.type === 'list' && S.scope.id === l.id) {
        S.draft.fields = (S.draft.fields ?? []).concat(['f' + r.field.id]);
        S.dirty = true;
      }
      done(r.fields ?? []);
    }, ui.fail);
  };
  return (
    <div className="flxg-form">
      <Field label={tt("Name")}>
        <Input ref={nameRef} type="text" autoFocus defaultValue={d.name} placeholder={tt("Field name")} onChange={(ev) => (d.name = ev.target.value)} />
      </Field>
      <Field label={tt("Type")} help={f ? tt("The type cannot be changed later.") : undefined}>
        <Choice disabled={!!f} initial={d.type} options={Object.entries(types)} onPick={(v) => ((d.type = v), setType(v))} />
      </Field>
      {hasChoices && (
        <Field group label={tt("Options")}>
          <div className="flxg-choices">
            {choices.map((ch, i) => (
              <div key={i} className="flxg-choice-edit">
                <Swatch initial={ch.color || '#94a3b8'} label={tt("Color") + ': ' + ch.label} onPick={(v) => (ch.color = v)} />
                <Input type="text" defaultValue={ch.label} aria-label={tt("Option")} placeholder={tt("Option")} autoFocus={i > 0 && i === choices.length - 1 && !ch.label} onChange={(ev) => (ch.label = ev.target.value)} />
                <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Remove") + ': ' + ch.label} onClick={() => setChoices(choices.filter((_, j) => j !== i))}>
                  <Ic n="x" s={14} />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setChoices([...choices, { id: '', label: '', color: COLORS[(choices.length * 3) % COLORS.length]! }])}>
              <Ic n="plus" s={14} />
              {tt("Add option")}
            </Button>
          </div>
        </Field>
      )}
      {type === 'rating' && (
        <Field label={tt("Max stars")}>
          <Input type="number" min={3} max={10} defaultValue={d.options.max ?? 5} onChange={(ev) => (d.options.max = +ev.target.value)} />
        </Field>
      )}
      {type === 'money' && (
        <Field label={tt("Currency")}>
          <Input type="text" maxLength={3} defaultValue={d.options.currency ?? 'TRY'} onChange={(ev) => (d.options.currency = ev.target.value.toUpperCase())} />
        </Field>
      )}
      {type === 'number' && (
        <Field label={tt("Decimal places")}>
          <Input type="number" min={0} max={4} defaultValue={d.options.decimals ?? 0} onChange={(ev) => (d.options.decimals = +ev.target.value)} />
        </Field>
      )}
      <Field label={tt("Description (optional)")}>
        <Input type="text" defaultValue={d.options.hint ?? ''} onChange={(ev) => (d.options.hint = ev.target.value)} />
      </Field>
      <div className="flxg-row-btns">
        <Button type="button" variant="outline" onClick={cancel}>
          {tt("Cancel")}
        </Button>
        <Button type="button" onClick={save}>
          {f ? tt("Save") : tt("Add the field")}
        </Button>
      </div>
    </div>
  );
}

function ListAccess({ c, l, m, reload }: { c: Ctx; l: FlxgList; m: FlxgListMembers; reload: () => void }) {
  const { e, ui } = c;
  const [acc, setAcc] = useState(m.access);
  const members = useRef(m.members.slice()).current;
  const roles = (e.S.config as { roles?: Record<string, string> }).roles ?? {};
  return (
    <div className="flxg-form">
      <Field group label={tt("Who can see it")}>
        <div className="flxg-radios">
          <Radios
            name="flxg-lacc"
            value={acc}
            onChange={setAcc}
            opts={[
              ['inherit', tt("Project members"), m.spaceAccess === 'everyone' ? tt("Everyone who can use Tasks ({r}).", { r: roles[m.spaceDefault] ?? m.spaceDefault }) : tt("The project's members, with their project roles.")],
              ['members', tt("Selected people only"), tt("Private list: only the people below and project managers can see it.")],
            ]}
          />
        </div>
      </Field>
      <Field group label={tt("Per-person roles")} help={tt("Can view: read only. Can comment: read and comment. Can edit: add and change tasks. Can manage: list settings, fields and permissions.")}>
        <MembersEditor c={c} members={members} />
      </Field>
      <div className="flxg-row-btns">
        <Button
          type="button"
          onClick={() =>
            e.api.saveListMembers(l.id, { members, access: acc }).then((r) => {
              e.applyStructure(r);
              ui.toast(tt("Permissions saved"));
              reload();
            }, ui.fail)
          }
        >
          {tt("Save")}
        </Button>
      </div>
    </div>
  );
}

export function listSettings(c: Ctx, listId: number, tab: LTab = 'general') {
  const l = c.e.list(listId);
  if (!l) return;
  c.ui.modal({ title: tt("List settings: {n}", { n: l.name }), body: <ListSettings c={c} listId={listId} tab={tab} />, wide: true });
}

/* ---------------- Listeyi taşı ---------------- */
function MoveForm({ c, l, st }: { c: Ctx; l: FlxgList; st: MoveState }) {
  const { e, ui } = c;
  const [, force] = useState(0);
  const redraw = () => force((n) => n + 1);
  const seq = useRef(0);
  const check = () => {
    st.check = null;
    st.tmpl = 0;
    redraw();
    if (st.space === l.space_id) return;
    const my = ++seq.current;
    e.api.moveCheck(l.id, st.space).then((d) => {
      if (my !== seq.current) return;
      st.check = d;
      redraw();
    }, ui.fail);
  };
  useEffect(check, []); // eslint-disable-line react-hooks/exhaustive-deps
  const autoMap = (tl: FlxgList) => {
    st.map = {};
    // Önce aynı ad; yoksa aynı türdeki durumlar arasında sıradaki yerine en yakın olan.
    for (const s of l.statuses) {
      const same = tl.statuses.find((x) => norm(x.label) === norm(s.label));
      const src = l.statuses.filter((x) => x.type === s.type);
      const dst = tl.statuses.filter((x) => x.type === s.type);
      const byType = dst.length ? dst[src.length > 1 ? Math.round((src.indexOf(s) * (dst.length - 1)) / (src.length - 1)) : 0] : null;
      st.map[s.key] = (same ?? byType ?? tl.statuses[0]!).key;
    }
  };
  const tls = e.S.lists.filter((x) => x.space_id === st.space && x.id !== l.id);
  const tl = st.tmpl ? e.list(st.tmpl) : null;
  return (
    <div className="flxg-move">
      <Field label={tt("Target project or folder")}>
        <Choice
          initial={st.space + ':' + st.folder}
          onPick={(v) => {
            const [sp, f] = v.split(':');
            st.space = +sp!;
            st.folder = +f!;
            check();
          }}
        >
          {e.S.spaces
            .filter((sp) => rank(sp.role) >= 3)
            .map((sp) => (
              <SelectGroup key={sp.id}>
                <SelectLabel>{sp.name}</SelectLabel>
                <SelectOption value={sp.id + ':0'}>{sp.name}</SelectOption>
                {e.S.folders
                  .filter((f) => f.space_id === sp.id)
                  .map((f) => (
                    <SelectOption key={f.id} value={sp.id + ':' + f.id}>
                      {sp.name + ' › ' + f.name}
                    </SelectOption>
                  ))}
              </SelectGroup>
            ))}
        </Choice>
      </Field>
      <div className="flxg-move-extra">
        {st.space === l.space_id ? (
          <p className="flxg-muted">{tt("Moves within the same project; statuses, fields and tags stay the same.")}</p>
        ) : !st.check ? (
          <Skel rows={1} />
        ) : (
          <>
            <div className="flxg-move-sec">
              <h4>{tt("Statuses")}</h4>
              <Choice
                aria-label={tt("Statuses")}
                initial={st.tmpl}
                options={[[0, tt("Keep the list's own statuses")], ...tls.map((x) => [x.id, tt("Use the statuses of \"{n}\"", { n: x.name })] as const)]}
                onPick={(v) => {
                  st.tmpl = +v;
                  const t2 = st.tmpl ? e.list(st.tmpl) : null;
                  if (t2) autoMap(t2);
                  redraw();
                }}
              />
              {tl ? (
                <>
                  <p className="flxg-muted">{tt("Pick a match for each status; tasks move to that status.")}</p>
                  <div className="flxg-move-map">
                    {l.statuses.map((s) => (
                      <div key={s.key} className="flxg-move-row">
                        <span className="flxg-move-src">
                          <span className="flxg-dot" style={{ background: s.color }} />
                          {s.label}
                        </span>
                        <Ic n="chevR" s={14} />
                        <Choice key={st.tmpl} aria-label={s.label} initial={st.map[s.key] ?? ''} options={tl.statuses.map((x) => [x.key, x.label] as const)} onPick={(v) => (st.map[s.key] = v)} />
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="flxg-muted">{tt("Statuses and custom fields move with the list; tasks keep their status.")}</p>
              )}
            </div>
            {st.check.tags.length > 0 && (
              <div className="flxg-move-sec">
                <h4>{tt("Tags")}</h4>
                <p className="flxg-muted">
                  {tt("{n} tags are linked by name in the target project: {e} already exist, {c} will be created.", {
                    n: st.check.tags.length,
                    e: st.check.tags.filter((x) => x.exists).length,
                    c: st.check.tags.filter((x) => !x.exists).length,
                  })}
                </p>
                <div className="flxg-move-tags">
                  {st.check.tags.map((x) => (
                    <span key={x.id} className="flxg-tag" style={{ ['--c' as string]: x.color }}>
                      {x.name + (x.exists ? '' : ' +')}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {st.check.people.length > 0 && (
              <div className="flxg-move-sec">
                <h4>{tt("People who will lose access")}</h4>
                <p className="flxg-muted">{tt("These people are not members of the target project; checked ones are added as members.")}</p>
                {st.check.people.map((u) => (
                  <div key={u.id} className="flxg-move-person">
                    <Toggle initial={st.add[u.id] !== false} aria-label={u.name} onPick={(on) => (st.add[u.id] = on)} />
                    <Avatar u={e.S.users[u.id] ?? { id: u.id, name: u.name, initials: u.name.slice(0, 2), avatar: '', color: 'var(--flux-text-muted)' }} size={20} />
                    <span>{u.name}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
type MoveState = { space: number; folder: number; check: FlxgMoveCheck | null; tmpl: number; map: Record<string, string>; add: Record<number, boolean> };

export function moveListDialog(c: Ctx, l: FlxgList, toSpace = 0, toFolder = 0) {
  const { e, ui } = c;
  const st: MoveState = { space: toSpace || l.space_id, folder: toSpace ? toFolder : l.folder_id || 0, check: null, tmpl: 0, map: {}, add: {} };
  ui.modal({
    title: tt("Move \"{n}\"", { n: l.name }),
    body: <MoveForm c={c} l={l} st={st} />,
    actions: [
      { label: tt("Cancel") },
      {
        label: tt("Move"),
        primary: true,
        onClick: async () => {
          if (st.space === l.space_id && st.folder === (l.folder_id || 0)) return true;
          const cross = st.space !== l.space_id;
          if (cross && !st.check) return false;
          const b: Record<string, unknown> = { space: st.space, folder: st.folder };
          if (cross && st.tmpl) {
            b.statuses_from = st.tmpl;
            b.status_map = st.map;
          }
          if (cross && st.check) b.add_members = st.check.people.filter((u) => st.add[u.id] !== false).map((u) => u.id);
          e.applyStructure(await e.api.moveList(l.id, b));
          tree.set('sp-open', st.space, true);
          if (st.folder) tree.set('collapsed', 'f' + st.folder, false);
          ui.toast(tt("\"{n}\" moved.", { n: l.name }));
          e.emit('list-moved', l.id);
          return true;
        },
      },
    ],
  });
}

/* ---------------- Menüler ---------------- */
function home(c: Ctx) {
  const { e } = c;
  const last = store.get('last');
  const m = last ? /^(list|space):(\d+)$/.exec(last) : null;
  if (m && ((m[1] === 'list' && e.list(+m[2]!)) || (m[1] === 'space' && e.space(+m[2]!)))) return void e.go({ page: m[1] as 'list' | 'space', id: +m[2]! });
  const first = e.S.lists[0];
  void e.go(first ? { page: 'list', id: first.id } : { page: 'home' });
}

export function addMenu(c: Ctx, anchor: HTMLElement, spaceId: number, folderId: number, newDoc: (space: number, folder: number) => void) {
  c.ui.menu(anchor, [
    { label: tt("Task list"), icon: 'list', onClick: () => listModal(c, spaceId, folderId, 'task') },
    { label: tt("Meeting list"), icon: 'meeting', onClick: () => listModal(c, spaceId, folderId, 'meeting') },
    { label: tt("Document"), icon: 'doc', onClick: () => newDoc(spaceId, folderId) },
  ]);
}

export function spaceMenu(c: Ctx, anchor: HTMLElement, sp: FlxgSpace, newDoc: (space: number, folder: number) => void) {
  const { e, ui } = c;
  const make = !!e.S.me?.can.create && rank(sp.role) >= 3;
  const admin = rank(sp.role) >= 4;
  ui.menu(anchor, [
    make && { label: tt("New list"), icon: 'list', onClick: () => listModal(c, sp.id, 0) },
    make && { label: tt("New meeting list"), icon: 'meeting', onClick: () => listModal(c, sp.id, 0, 'meeting') },
    make && { label: tt("New document"), icon: 'doc', onClick: () => newDoc(sp.id, 0) },
    make && {
      label: tt("New folder"),
      icon: 'folder',
      onClick: () =>
        void ui.prompt(tt("Folder name"), '', tt("Create")).then((n) => {
          if (n) e.api.createFolder(sp.id, n).then((r) => e.applyStructure(r), ui.fail);
        }),
    },
    admin && { sep: true },
    admin && { label: tt("Project settings and members"), icon: 'settings', onClick: () => spaceModal(c, sp) },
    admin && {
      label: tt("Delete project"),
      icon: 'trash',
      danger: true,
      onClick: () =>
        void ui.confirm(tt("Delete project"), tt("All lists, tasks, comments and files in the project \"{n}\" will be permanently deleted.", { n: sp.name }), tt("Delete"), true).then((ok) => {
          if (ok)
            e.api.deleteSpace(sp.id).then((r) => {
              e.applyStructure(r);
              home(c);
            }, ui.fail);
        }),
    },
  ]);
}

export function folderMenu(c: Ctx, anchor: HTMLElement, f: { id: number; name: string }, sp: FlxgSpace, newDoc: (space: number, folder: number) => void) {
  const { e, ui } = c;
  ui.menu(anchor, [
    { label: tt("Add a list to this folder"), icon: 'plus', onClick: () => listModal(c, sp.id, f.id) },
    { label: tt("Add a meeting list to this folder"), icon: 'meeting', onClick: () => listModal(c, sp.id, f.id, 'meeting') },
    { label: tt("Add a document to this folder"), icon: 'doc', onClick: () => newDoc(sp.id, f.id) },
    {
      label: tt("Rename"),
      icon: 'edit',
      onClick: () =>
        void ui.prompt(tt("Folder name"), f.name).then((n) => {
          if (n) e.api.updateFolder(f.id, { name: n }).then((r) => e.applyStructure(r), ui.fail);
        }),
    },
    rank(sp.role) >= 4 && {
      label: tt("Delete folder"),
      icon: 'trash',
      danger: true,
      onClick: () =>
        void ui.confirm(tt("Delete folder"), tt("The folder will be deleted; its lists will move to the project root."), tt("Delete"), true).then((ok) => {
          if (ok) e.api.deleteFolder(f.id).then((r) => e.applyStructure(r), ui.fail);
        }),
    },
  ]);
}

export function listMenu(c: Ctx, anchor: HTMLElement, l: FlxgList) {
  const { e, ui } = c;
  ui.menu(anchor, [
    { label: tt("List settings"), icon: 'settings', onClick: () => listSettings(c, l.id, 'general') },
    { label: tt("Statuses"), icon: 'check', onClick: () => listSettings(c, l.id, 'statuses') },
    { label: tt("Custom fields"), icon: 'columns', onClick: () => listSettings(c, l.id, 'fields') },
    { label: tt("Permissions"), icon: 'lock', onClick: () => listSettings(c, l.id, 'access') },
    { label: tt("Move…"), icon: 'move', onClick: () => moveListDialog(c, l) },
    { sep: true },
    {
      label: tt("Delete list"),
      icon: 'trash',
      danger: true,
      onClick: () =>
        void ui.confirm(tt("Delete list"), tt("All tasks, comments and files in the list \"{n}\" will be permanently deleted.", { n: l.name }), tt("Delete"), true).then((ok) => {
          if (ok)
            e.api.deleteList(l.id).then((r) => {
              e.applyStructure(r);
              if (e.S.scope?.type === 'list' && e.S.scope.id === l.id) home(c);
            }, ui.fail);
        }),
    },
  ]);
}

/* ---------------- Sol ağaçta sürükle-bırak: proje sırası, listeyi projeye/klasöre taşı ---------------- */
type Drag = { list?: FlxgList; space?: FlxgSpace } | null;
let DRAG: Drag = null;
export function treeDragProps(info: NonNullable<Drag>, setTreeDrag: (v: boolean) => void) {
  return {
    draggable: true,
    onDragStart: (ev: React.DragEvent<HTMLElement>) => {
      DRAG = info;
      ev.dataTransfer.effectAllowed = 'move';
      try {
        ev.dataTransfer.setData('text/plain', info.list ? 'list:' + info.list.id : 'space:' + info.space!.id);
      } catch {
        /* yok */
      }
      ev.currentTarget.classList.add('is-dragging');
      setTreeDrag(true);
    },
    onDragEnd: (ev: React.DragEvent<HTMLElement>) => {
      DRAG = null;
      ev.currentTarget.classList.remove('is-dragging');
      setTreeDrag(false);
      document.querySelectorAll('.is-drop-in,.is-drop-before,.is-drop-after').forEach((x) => x.classList.remove('is-drop-in', 'is-drop-before', 'is-drop-after'));
    },
  };
}
/** Proje satırı: proje sürükleniyorsa üstüne/altına (sıra), liste sürükleniyorsa içine (taşı). Klasör satırı: liste içine. */
export function treeDropProps(c: Ctx, target: { space: FlxgSpace; folder: number }) {
  const where = (ev: React.DragEvent<HTMLElement>) => {
    if (!DRAG) return '';
    if (DRAG.list) {
      const l = DRAG.list;
      if (l.space_id === target.space.id && (l.folder_id || 0) === target.folder) return '';
      return rank(target.space.role) >= 3 ? 'in' : '';
    }
    if (!target.folder && DRAG.space && DRAG.space.id !== target.space.id) {
      const r = ev.currentTarget.getBoundingClientRect();
      return ev.clientY < r.top + r.height / 2 ? 'before' : 'after';
    }
    return '';
  };
  const clear = (el: HTMLElement) => el.classList.remove('is-drop-in', 'is-drop-before', 'is-drop-after');
  return {
    onDragOver: (ev: React.DragEvent<HTMLElement>) => {
      const w = where(ev);
      const el = ev.currentTarget;
      el.classList.toggle('is-drop-in', w === 'in');
      el.classList.toggle('is-drop-before', w === 'before');
      el.classList.toggle('is-drop-after', w === 'after');
      if (w) {
        ev.preventDefault();
        ev.dataTransfer.dropEffect = 'move';
      }
    },
    onDragLeave: (ev: React.DragEvent<HTMLElement>) => clear(ev.currentTarget),
    onDrop: (ev: React.DragEvent<HTMLElement>) => {
      const w = where(ev);
      const d = DRAG;
      clear(ev.currentTarget);
      if (!w || !d) return;
      ev.preventDefault();
      if (d.list) return moveListDialog(c, d.list, target.space.id, target.folder);
      const { e, ui } = c;
      const sp = d.space!;
      const others = e.S.spaces.filter((x) => x.id !== sp.id);
      const i = others.indexOf(target.space) + (w === 'after' ? 1 : 0);
      const pos = between(i > 0 ? others[i - 1]!.position : null, i < others.length ? others[i]!.position : null);
      sp.position = pos;
      e.S.spaces = [...others.slice(0, i), sp, ...others.slice(i)];
      e.bump();
      e.api.updateSpace(sp.id, { position: pos }).then(
        (r) => e.applyStructure(r),
        (er) => {
          ui.fail(er);
          e.api.boot().then((b) => e.applyStructure(b), () => {});
        },
      );
    },
  };
}
