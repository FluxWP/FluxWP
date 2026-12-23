// Settings › Admin theme › Menu and bottom bar: each role's own side menu and mobile bottom bar.
// Rows reorder by drag (pointer, also touch) or the up/down buttons; everything saves through GraphQL.
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, GripVertical, Lock, Plus, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAdminMenuLayoutsSave, FlxAdminMenuScreen } from '@fluxwp/graphql/operations';
import type { FlxAdminMenuLayoutInput, FlxAdminMenuScreenQuery } from '@fluxwp/graphql/types';
import { Check, Loading } from '@fluxwp/ui';
import { Badge, Button, Input, SaveBar, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Callout, SearchSelect, Section, type PanelNotice } from '../panelParts';
import type { Translate } from './i18n';
import { MenuSvg } from './MenuIcons';

type Data = FlxAdminMenuScreenQuery['flxAdminMenuEditor'];
/** `uid`: the row keeps its identity (and the focus in it) while it moves. */
type Entry = Data['layouts'][number]['entries'][number] & { uid: number };
interface Cfg {
  entries: Entry[];
  bottom: string[];
  custom: boolean;
}
export interface PanelProps {
  t: Translate;
  active: boolean;
  onDirty: (dirty: boolean) => void;
  onNotice: (n: PanelNotice) => void;
  /** Opens Users › Roles (the role × permission table). */
  onOpenCaps: () => void;
}

let lastUid = 0;
const withUid = (e: Data['layouts'][number]['entries'][number]): Entry => ({ ...e, uid: ++lastUid });
const newGroup = (label: string): Entry => withUid({ type: 'GROUP', label, collapsed: false, slug: null, hidden: false, blocked: false, subHidden: [], platformsOff: [] });
const cfgOf = (d: Data): Record<string, Cfg> => Object.fromEntries(d.layouts.map((l) => [l.role, { entries: l.entries.map(withUid), bottom: [...l.bottom], custom: l.custom }]));
const toInput = (e: Entry) =>
  e.type === 'GROUP'
    ? { type: e.type, label: e.label, collapsed: e.collapsed }
    : { type: e.type, slug: e.slug ?? '', label: e.label, hidden: e.hidden, blocked: e.blocked, subHidden: e.subHidden, platformsOff: e.platformsOff };

export function MenuEditor(p: PanelProps) {
  const q = useFlxQuery(FlxAdminMenuScreen, {});
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Callout kind="error">{q.error?.message || p.t('The action could not be completed.')}</Callout>;
  return <Editor {...p} data={q.data.flxAdminMenuEditor} />;
}

function Editor({ t, data, onDirty, onNotice, onOpenCaps }: PanelProps & { data: Data }) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const cat = useMemo(() => new Map(data.catalog.map((c) => [c.slug, c])), [data.catalog]);
  const roleName = useMemo(() => new Map(data.roles.map((r) => [r.key, r.label])), [data.roles]);
  const [role, setRole] = useState(() => data.roles.find((r) => r.key !== '_default')?.key ?? '_default');
  const [cfg, setCfg] = useState(() => cfgOf(data));
  const [dirty, setDirty] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dragRef = useRef<{ from: number; over: number } | null>(null);

  useEffect(() => {
    if (dirty.size === 0) setCfg(cfgOf(data));
  }, [data, dirty]);
  useEffect(() => onDirty(dirty.size > 0), [dirty, onDirty]);

  const cur = cfg[role] ?? { entries: [], bottom: [], custom: false };
  const access = useMemo(() => new Set(data.layouts.find((l) => l.role === role)?.access ?? []), [data.layouts, role]);
  const can = (slug: string) => role === '_default' || access.has(slug);
  const canBlock = (slug: string) => role !== 'administrator' && !data.unblockable.includes(slug);
  const platforms = data.platforms;

  const change = (fn: (c: Cfg) => Cfg, keepCustom = false) => {
    setCfg((old) => {
      const c = old[role];
      return c ? { ...old, [role]: { ...fn(c), custom: keepCustom ? c.custom : true } } : old;
    });
    setDirty((d) => new Set(d).add(role));
  };
  const patch = (i: number, part: Partial<Entry>) => change((c) => ({ ...c, entries: c.entries.map((e, j) => (j === i ? { ...e, ...part } : e)) }));
  const move = (from: number, to: number) =>
    change((c) => {
      const list = [...c.entries];
      const [it] = list.splice(from, 1);
      if (it) list.splice(to, 0, it);
      return { ...c, entries: list };
    });
  // The button that moved a row keeps the focus; at either end the other one takes it.
  const moved = useRef<{ uid: number; dir: 'up' | 'down' } | null>(null);
  const step = (i: number, uid: number, dir: 'up' | 'down') => {
    moved.current = { uid, dir };
    move(i, dir === 'up' ? i - 1 : i + 1);
  };
  useEffect(() => {
    const m = moved.current;
    if (!m) return;
    moved.current = null;
    const row = listRef.current?.querySelector(`[data-uid="${m.uid}"]`);
    const to = row?.querySelector<HTMLButtonElement>(`[data-move="${m.dir}"]:not(:disabled)`) ?? row?.querySelector<HTMLButtonElement>('[data-move]:not(:disabled)');
    to?.focus();
  }, [cfg]);

  // Drag by the handle: the row under the pointer is the drop target.
  const rowAt = (x: number, y: number) => {
    const row = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-i]');
    return row && row.parentElement === listRef.current ? Number(row.dataset.i) : -1;
  };
  const startDrag = (e: ReactPointerEvent, i: number) => {
    e.preventDefault();
    dragRef.current = { from: i, over: i };
    setDrag({ from: i, over: i });
    const onMove = (ev: PointerEvent) => {
      const d = dragRef.current;
      const at = rowAt(ev.clientX, ev.clientY);
      if (!d || at < 0 || at === d.over) return;
      dragRef.current = { ...d, over: at };
      setDrag(dragRef.current);
    };
    const onUp = () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      const d = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (d && d.from !== d.over) move(d.from, d.over);
    };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
  };

  const save = useFlxMutation(FlxAdminMenuLayoutsSave, {
    onSuccess: (r) => {
      const res = r.flxAdminMenuLayoutsSave;
      if (!res) return onNotice({ kind: 'error', text: t('The action could not be completed.') });
      if (res.errors.length) return onNotice({ kind: 'error', text: res.errors.map((e) => e.message).join(' ') });
      qc.setQueryData<FlxAdminMenuScreenQuery>(flxQueryKey(scope, FlxAdminMenuScreen, {}), (old) => old && { flxAdminMenuEditor: { ...old.flxAdminMenuEditor, layouts: res.layouts } });
      setDirty(new Set());
      onNotice({ kind: 'success', text: t('Saved.') });
    },
    onError: (e) => onNotice({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });
  const submit = () => {
    if (!dirty.size) return onNotice({ kind: 'success', text: t('Saved.') });
    const layouts: FlxAdminMenuLayoutInput[] = [];
    const reset: string[] = [];
    for (const r of dirty) {
      const c = cfg[r];
      if (!c) continue;
      if (c.custom) layouts.push({ role: r, entries: c.entries.map(toInput), bottom: c.bottom.filter(Boolean) });
      else reset.push(r);
    }
    save.mutate({ input: { layouts, reset } });
  };

  // Preview: what this role sees in the web menu.
  const preview: { g: boolean; text: string }[] = [];
  let pending: string | null = null;
  for (const e of cur.entries) {
    if (e.type === 'GROUP') {
      pending = e.label;
      continue;
    }
    const it = cat.get(e.slug ?? '');
    if (!it || e.hidden || e.blocked || !can(it.slug) || e.platformsOff.includes('web')) continue;
    if (pending !== null) preview.push({ g: true, text: pending });
    pending = null;
    preview.push({ g: false, text: e.label || it.label });
  }

  return (
    <>
      <div className="flxpp-row" role="group" aria-label={t('Role')}>
        {data.roles.map((r) => (
          <Button key={r.key} type="button" variant={r.key === role ? 'default' : 'outline'} aria-pressed={r.key === role} onClick={() => setRole(r.key)}>
            {cfg[r.key]?.custom && <i className="flxad-dot" title={t('Custom layout')} />}
            {r.label}
            {r.userCount > 0 && (
              <small>
                · {r.userCount} {t('users')}
              </small>
            )}
          </Button>
        ))}
      </div>

      <div className="flxad-me">
        <Section
          title={cur.custom ? t('Custom layout') : t('Default layout')}
          actions={
            cur.custom && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCfg((o) => ({ ...o, [role]: { entries: data.defaults.entries.map(withUid), bottom: [...data.defaults.bottom], custom: false } }));
                  setDirty((d) => new Set(d).add(role));
                }}
              >
                {t('Reset this role to default')}
              </Button>
            )
          }
        >
          <div className="flxpp-row">
            <Button type="button" variant="outline" onClick={() => change((c) => ({ ...c, entries: [newGroup(t('New group')), ...c.entries] }))}>
              <Plus aria-hidden="true" />
              {t('Add group')}
            </Button>
            <SelectField
              className="flxad-me-copy"
              aria-label={t('Copy from another role…')}
              value=""
              onValueChange={(v) => {
                const from = cfg[v];
                if (from) change((c) => ({ ...c, entries: from.entries.map(withUid), bottom: [...from.bottom] }));
              }}
            >
              <SelectOption value="">{t('Copy from another role…')}</SelectOption>
              {data.roles
                .filter((r) => r.key !== role)
                .map((r) => (
                  <SelectOption key={r.key} value={r.key}>
                    {r.label}
                  </SelectOption>
                ))}
            </SelectField>
          </div>

          <ul className="flxad-me-list" ref={listRef}>
            {cur.entries.map((e, i) => {
              const it = e.type === 'GROUP' ? null : cat.get(e.slug ?? '');
              if (it === undefined) return null;
              const name = e.label || it?.label || t('Group name');
              const cls = 'flxad-me-row' + (it ? '' : ' is-group') + (drag?.from === i ? ' is-drag' : '') + (drag && drag.over === i && drag.from !== i ? ' is-over' : '');
              const start = (
                <>
                  <span className="flxad-me-handle" aria-hidden="true" onPointerDown={(ev) => startDrag(ev, i)}>
                    <GripVertical size={16} />
                  </span>
                  <span className="flxad-me-move">
                    <Button type="button" variant="ghost" size="icon-xs" data-move="up" aria-label={t('Move up') + ': ' + name} title={t('Move up')} disabled={i === 0} onClick={() => step(i, e.uid, 'up')}>
                      <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-xs" data-move="down" aria-label={t('Move down') + ': ' + name} title={t('Move down')} disabled={i === cur.entries.length - 1} onClick={() => step(i, e.uid, 'down')}>
                      <ArrowDown aria-hidden="true" />
                    </Button>
                  </span>
                </>
              );
              if (!it) {
                return (
                  <li key={e.uid} className={cls} data-i={i} data-uid={e.uid}>
                    {start}
                    <Input className="flxad-me-name" value={e.label} maxLength={40} aria-label={t('Group name')} onChange={(ev) => patch(i, { label: ev.currentTarget.value })} />
                    <Check checked={e.collapsed} onChange={(v) => patch(i, { collapsed: v })}>
                      {t('Start collapsed')}
                    </Check>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Remove group') + ': ' + name} title={t('Remove group')} onClick={() => change((c) => ({ ...c, entries: c.entries.filter((_, j) => j !== i) }))}>
                      <X aria-hidden="true" />
                    </Button>
                  </li>
                );
              }
              const subs = it.submenu.filter((s) => s.slug !== it.slug || it.submenu.length > 1);
              const allowed = can(it.slug);
              const expanded = !!open[it.slug] && subs.length > 1;
              return (
                <li key={e.uid} className={cls} data-i={i} data-uid={e.uid} data-off={e.hidden || undefined}>
                  {start}
                  <span className="flxad-me-ico">
                    <MenuSvg markup={it.iconSvg} />
                  </span>
                  <Input
                    className="flxad-me-name"
                    value={e.label}
                    maxLength={40}
                    placeholder={it.label}
                    aria-label={it.label + ' · ' + t('Menu name (empty = original name)')}
                    title={t('Menu name (empty = original name)')}
                    onChange={(ev) => patch(i, { label: ev.currentTarget.value })}
                  />
                  <span className="flxad-me-tools">
                    {e.label && e.label !== it.label && <span className="flxpp-note">{it.label}</span>}
                    {!allowed && <Badge variant="warning-light">{t('This role has no access')}</Badge>}
                    {e.blocked && (
                      <Badge variant="destructive-light" title={t('Access blocked: not in the menu, opening by URL shows "no permission"')}>
                        {t('Block access')}
                      </Badge>
                    )}
                    {subs.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" aria-expanded={expanded} onClick={() => setOpen((o) => ({ ...o, [it.slug]: !o[it.slug] }))}>
                        {t('Submenus')} ({subs.length})
                        <ChevronDown aria-hidden="true" className="flxad-me-chev" />
                      </Button>
                    )}
                    <Button type="button" variant={e.hidden ? 'outline' : 'secondary'} size="sm" aria-pressed={!e.hidden} onClick={() => patch(i, { hidden: !e.hidden })}>
                      {e.hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                      {e.hidden ? t('Hidden') : t('Visible')}
                    </Button>
                    {platforms.length > 0 && !e.hidden && !e.blocked && (
                      <span className="flxad-me-pf" role="group" aria-label={t('Where to show')} title={t('Where to show')}>
                        {platforms.map((pf) => {
                          const on = !e.platformsOff.includes(pf.key);
                          return (
                            <Button
                              key={pf.key}
                              type="button"
                              variant={on ? 'secondary' : 'outline'}
                              size="sm"
                              aria-pressed={on}
                              title={on ? pf.label : t('%s: hidden', pf.label)}
                              onClick={() => patch(i, { platformsOff: on ? [...e.platformsOff, pf.key] : e.platformsOff.filter((x) => x !== pf.key) })}
                            >
                              {pf.label}
                            </Button>
                          );
                        })}
                      </span>
                    )}
                    {allowed && canBlock(it.slug) && (
                      <Button
                        type="button"
                        variant={e.blocked ? 'destructive' : 'ghost'}
                        size="icon-sm"
                        aria-pressed={e.blocked}
                        aria-label={t('Block access')}
                        title={e.blocked ? t('Access blocked: not in the menu, opening by URL shows "no permission"') : t('Block access')}
                        onClick={() => patch(i, { blocked: !e.blocked })}
                      >
                        <Lock aria-hidden="true" />
                      </Button>
                    )}
                  </span>
                  {expanded && (
                    <span className="flxad-me-subs" role="group" aria-label={t('Submenus')}>
                      {subs.map((s) => (
                        <Check key={s.slug} checked={!e.subHidden.includes(s.slug)} onChange={(v) => patch(i, { subHidden: v ? e.subHidden.filter((x) => x !== s.slug) : [...e.subHidden, s.slug] })}>
                          {s.label}
                        </Check>
                      ))}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="flxpp-note">
            {t('Menus of newly installed plugins automatically land in the "Other" group.')}
            {role === 'administrator' && ' ' + t("Access can't be blocked for the Administrator role.")}
          </p>
          <p className="flxpp-note">
            <a
              href="#caps"
              onClick={(e) => {
                e.preventDefault();
                onOpenCaps();
              }}
            >
              {t('All permissions: Users › Roles')}
            </a>
          </p>
        </Section>

        <div className="flxpp-stack">
          <Section title={t('Mobile bottom bar')}>
            <p className="flxpp-note">{t('Up to 4 shortcuts; the fifth button "More" opens the side panel.')}</p>
            {[0, 1, 2, 3].map((k) => (
              <SearchSelect
                key={k}
                aria-label={t('Mobile bottom bar') + ' ' + (k + 1)}
                value={cur.bottom[k] ?? ''}
                onChange={(v) =>
                  change((c) => {
                    const next = [...c.bottom];
                    next[k] = v;
                    return { ...c, bottom: next.filter((x, j) => x && next.indexOf(x) === j) };
                  })
                }
                options={[{ value: '', label: t('— empty —') }, ...data.catalog.filter((it) => can(it.slug)).map((it) => ({ value: it.slug, label: it.label }))]}
              />
            ))}
          </Section>
          <Section title={t('Preview') + ' · ' + (roleName.get(role) ?? '')}>
            <ul className="flxad-me-prev">
              {preview.map((x, i) => (
                <li key={i} className={x.g ? 'flxpp-note' : undefined}>
                  {x.text}
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>

      <SaveBar label={t('Save')} busy={save.isPending} dirty={dirty.size > 0} dirtyLabel={t('You have unsaved changes.')} onSave={submit} />
    </>
  );
}
