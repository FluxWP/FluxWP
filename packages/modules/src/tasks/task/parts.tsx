// Görev penceresinin ortak parçaları: özellik satırı, kişiler ve katlanan bölüm.
import type { ReactNode } from 'react';
import { Button } from '@fluxwp/ui/reui';
import { tt } from '../i18n';
import { Avatar, cls, Ic } from '../ui';
import { fieldTypeIcon } from '../views';
import { useDr } from './state';

/* ---------------- Özellik satırı ---------------- */
export function Attr({ icon, ftype, label, k, onEdit, title, linked, children }: { icon?: string; ftype?: string; label: string; k?: string; onEdit?: ((a: HTMLElement) => void) | null; title?: string; linked?: boolean; children: ReactNode }) {
  const { D } = useDr();
  const pending = !!k && k.split(' ').some((x) => D.pend[x]);
  return (
    <div className="flxg-attr" title={title}>
      <div className="flxg-attr-label">
        {ftype ? <span className="flxg-ftype">{fieldTypeIcon(ftype)}</span> : <Ic n={icon!} s={15} />}
        <span>{label}</span>
      </div>
      {onEdit && !linked ? (
        <Button type="button" variant="ghost" size={null} className={cls('flxg-attr-val is-edit', pending && 'is-pending')} data-k={k} onClick={(ev) => onEdit(ev.currentTarget)}>
          <span className="sr-only">{label}: </span>
          {children}
        </Button>
      ) : (
        <div className={cls('flxg-attr-val', pending && 'is-pending')} data-k={k}>
          {children}
          {onEdit && (
            <Button type="button" variant="ghost" size="icon-xs" aria-label={tt("Edit") + ': ' + label} title={tt("Edit")} onClick={(ev) => onEdit(ev.currentTarget)}>
              <Ic n="edit" s={13} />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
const ATTR_MIN = 4;
export function LimitAttrs({ rows, cls: extra }: { rows: ReactNode[]; cls?: string }) {
  const { c, render } = useDr();
  const all = !!c.e.pref('attrs-all');
  const over = rows.length > ATTR_MIN;
  return (
    <div className={cls('flxg-attrs', extra)}>
      {over && !all ? rows.slice(0, ATTR_MIN) : rows}
      {over && (
        <Button type="button" variant="ghost" size="sm" className="flxg-attrs-more" onClick={() => (c.e.setPref('attrs-all', all ? null : 1), render())}>
          <Ic n={all ? 'chevU' : 'chevD'} s={14} />
          {all ? tt("Show less") : tt("{n} more fields", { n: rows.length - ATTR_MIN })}
        </Button>
      )}
    </div>
  );
}
export function People({ ids, empty }: { ids: number[]; empty: string }) {
  const { c } = useDr();
  if (!ids.length) return <span className="flxg-muted">{empty}</span>;
  return (
    <span className="flxg-people">
      {ids.map((id) => {
        const u = c.e.S.users[id];
        return (
          <span key={id} className="flxg-person">
            <Avatar u={u} size={22} />
            <span>{u ? u.name : '?'}</span>
          </span>
        );
      })}
    </span>
  );
}

/* ---------------- Katlanan bölüm ---------------- */
export function Sec({ k, cls: boxCls, head, tools, children }: { k: string; cls: string; head: ReactNode; tools?: ReactNode; children?: ReactNode }) {
  const { c, render } = useDr();
  const map = c.e.pref<Record<string, number>>('sec-col') ?? {};
  const open = !map[k];
  const toggle = () => {
    const m = { ...map };
    if (open) m[k] = 1;
    else delete m[k];
    c.e.setPref('sec-col', m);
    render();
  };
  return (
    <div className={cls(boxCls, 'flxg-sec', !open && 'is-collapsed')}>
      <div className="flxg-dr-h">
        <h3>
          <Button type="button" variant="ghost" size="sm" aria-expanded={open} onClick={toggle}>
            <Ic n="chevD" s={15} />
            {head}
          </Button>
        </h3>
        {tools}
      </div>
      {children}
    </div>
  );
}
