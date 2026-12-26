// Çağrı Merkezi'nin sohbetlere özgü ortak davranışları: dil, avatar, menü, pencere, biçim.
import type { FlxcChat } from '@fluxwp/core';
import {
  Button, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
  Popover, PopoverAnchor, PopoverContent,
} from '@fluxwp/ui/reui';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { EN } from './strings';
import { I, type IconName } from './icons';
import { useOpener } from '../opener';

/* ---------- dil: kaynak Türkçe (eski uygulamadaki metinler), diğer dillerde İngilizce ---------- */

export type L = (s: string, vars?: Record<string, string | number>) => string;

export function useL(): { L: L; lang: string } {
  const { i18n } = useTranslation();
  const lang = i18n.language || 'tr';
  const tr = /^tr\b/i.test(lang);
  const L = useCallback<L>(
    (s, vars) => {
      let out = tr ? s : (EN[s] ?? s);
      if (vars) for (const k of Object.keys(vars)) out = out.split('{' + k + '}').join(String(vars[k]));
      return out;
    },
    [tr],
  );
  return { L, lang: tr ? 'tr-TR' : lang };
}

export function store(k: string, v?: string): string | null {
  try {
    if (v === undefined) return localStorage.getItem('flxc_' + k);
    localStorage.setItem('flxc_' + k, v);
  } catch {
    /* depolama kapalı */
  }
  return null;
}

/* ---------- avatar ---------- */

/** White initials stay readable on each of them (4.5:1). */
const AV_COLORS = ['#1f7f70', '#3b6fd6', '#c24a4a', '#a8640f', '#7f4fc4', '#1c7d72', '#c2497a', '#57802b', '#bb5426', '#2a7aa6'];
function hash(s: string) {
  let x = 0;
  for (let i = 0; i < s.length; i++) x = ((x << 5) - x + s.charCodeAt(i)) | 0;
  return x;
}
export function initials(name: string, loc = 'tr-TR') {
  const parts = String(name || '?').replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/);
  const s = (parts[0] || '?').charAt(0) + (parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : '');
  return s.toLocaleUpperCase(loc) || '#';
}

export interface AvChat {
  id?: number | string;
  title?: string;
  avatar?: string;
  unknownName?: boolean;
  pushName?: string;
}

export function Av({ c, size }: { c: AvChat; size?: 'sm' | 'xl' }) {
  const [broken, setBroken] = useState(false);
  const name = c.title || '';
  const col = AV_COLORS[Math.abs(hash(String(c.id || name))) % AV_COLORS.length];
  const img = c.avatar && !broken;
  return (
    <span className={'flxc-av' + (size ? ' flxc-av-' + size : '')} style={img ? undefined : { background: col }}>
      {img ? (
        <img src={c.avatar} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : c.unknownName && !c.pushName ? (
        <I n="person" />
      ) : (
        <span>{initials(name)}</span>
      )}
    </span>
  );
}

/* ---------- açılır menü ve kutucuk (dokunulan yere ya da düğmeye bağlı) ---------- */

export interface MenuItem {
  icon?: IconName;
  label?: string;
  fn?: () => void;
  danger?: boolean;
  /** A choice: the chosen one has a tick. */
  on?: boolean;
  sep?: boolean;
  node?: ReactNode;
}
export interface MenuOpts {
  at?: { x: number; y: number } | null;
  alignLeft?: boolean;
}
interface MenuState {
  id: number;
  anchor: HTMLElement;
  items?: (MenuItem | null | false | undefined)[];
  /** A free box instead of items (emoji picker). */
  box?: ReactNode;
  opts: MenuOpts;
}

interface Ui {
  root: HTMLDivElement | null;
  menu: (anchor: HTMLElement, items: NonNullable<MenuState['items']>, opts?: MenuOpts) => void;
  popover: (anchor: HTMLElement, box: ReactNode) => void;
  closeMenu: () => void;
  toast: (msg: string, kind?: 'err') => void;
  /** The rest of a chat's ⋮ menu (ChatTools). */
  chatTools: (c: FlxcChat) => (MenuItem | null)[];
}
export const UiCtx = createContext<Ui>({ root: null, menu: () => undefined, popover: () => undefined, closeMenu: () => undefined, toast: () => undefined, chatTools: () => [] });
export const useUi = () => useContext(UiCtx);

/** One menu for the whole chat: a row, a bubble and a button all open it; no closed menu per row. */
export function useMenuHost() {
  const [m, setM] = useState<MenuState | null>(null);
  const seq = useRef(0);
  const menu = useCallback<Ui['menu']>((anchor, items, opts = {}) => setM({ id: ++seq.current, anchor, items, opts }), []);
  const popover = useCallback<Ui['popover']>((anchor, box) => setM({ id: ++seq.current, anchor, box, opts: {} }), []);
  const closeMenu = useCallback(() => setM(null), []);
  const node = !m ? null : m.items ? <MenuBox key={m.id} st={m} close={closeMenu} /> : <FreeBox key={m.id} st={m} close={closeMenu} />;
  return { menu, popover, closeMenu, node };
}

/** The invisible box the menu hangs on: the pointer, or the button that opened it. */
function useSpot(st: MenuState) {
  const [style] = useState(() => {
    if (st.opts.at) return { left: st.opts.at.x, top: st.opts.at.y, width: 0, height: 0 };
    const r = st.anchor.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  });
  return <span className="flxc-spot" style={style} />;
}

function MenuBox({ st, close }: { st: MenuState; close: () => void }) {
  const spot = useSpot(st);
  // The action runs after the menu has given the focus back: it may move the focus itself or open another menu.
  const next = useRef<(() => void) | undefined>(undefined);
  return (
    <DropdownMenu open onOpenChange={(open) => !open && close()}>
      <DropdownMenuTrigger asChild>{spot}</DropdownMenuTrigger>
      <DropdownMenuContent
        className="flxc-menu"
        aria-label={st.anchor.getAttribute('aria-label') ?? undefined}
        aria-labelledby={undefined}
        align={st.opts.at || st.opts.alignLeft ? 'start' : 'end'}
        sideOffset={st.opts.at ? 2 : 4}
        onPointerUpCapture={(e) => {
          // The release of the right click that opened the menu is not a choice.
          if (e.button === 2) e.stopPropagation();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (st.anchor.isConnected) st.anchor.focus({ preventScroll: true });
          next.current?.();
        }}
      >
        {(st.items ?? []).map((it, i) => {
          if (!it) return null;
          if (it.sep) return <DropdownMenuSeparator key={i} />;
          if (it.node) return <MenuNext.Provider key={i} value={(fn) => (next.current = fn)}>{it.node}</MenuNext.Provider>;
          return (
            <DropdownMenuItem
              key={i}
              variant={it.danger ? 'destructive' : 'default'}
              {...(it.on === undefined ? {} : { role: 'menuitemcheckbox', 'aria-checked': it.on })}
              onSelect={() => (next.current = it.fn)}
            >
              {it.icon && <I n={it.icon} />}
              <span>{it.label}</span>
              {it.on && <I n="check" cls="flxc-menu-check" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
/** For a menu row drawn by hand: what to do once the menu is closed. */
const MenuNext = createContext<(fn: () => void) => void>(() => undefined);
export const useMenuNext = () => useContext(MenuNext);

function FreeBox({ st, close }: { st: MenuState; close: () => void }) {
  const spot = useSpot(st);
  return (
    <Popover open onOpenChange={(open) => !open && close()}>
      <PopoverAnchor asChild>{spot}</PopoverAnchor>
      <PopoverContent
        align="end"
        className="flxc-free"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (st.anchor.isConnected) st.anchor.focus({ preventScroll: true });
        }}
      >
        {st.box}
      </PopoverContent>
    </Popover>
  );
}

/* ---------- düğme ---------- */

export function Ib({ n, title, onClick, cls, menu }: { n: IconName; title: string; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; cls?: string; menu?: boolean }) {
  return (
    <Button variant="ghost" size="icon" type="button" className={'flxc-ib' + (cls ? ' ' + cls : '')} title={title} aria-label={title} aria-haspopup={menu ? 'menu' : undefined} onClick={onClick}>
      <I n={n} />
    </Button>
  );
}

/* ---------- pencere ---------- */

export function Modal({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  const { root } = useUi();
  const opener = useOpener();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent ref={opener.ref} onCloseAutoFocus={opener.restore} container={root} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="flxc-form">{children}</div>
        {foot && <DialogFooter>{foot}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

/* ---------- WhatsApp biçimi (eski waFormat ile aynı kurallar) ---------- */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function waFormat(text: string): string {
  let s = esc(text);
  const codes: string[] = [];
  s = s.replace(/```([\s\S]+?)```/g, (_m, c: string) => (codes.push(c), '\u0000' + (codes.length - 1) + '\u0000'));
  s = s.replace(/(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?*_~])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
  s = s.replace(/(^|[\s(>])\*(?!\s)([^*\n]+?)\*(?=$|[\s).,!?:;<])/g, '$1<strong>$2</strong>');
  s = s.replace(/(^|[\s(>])_(?!\s)([^_\n]+?)_(?=$|[\s).,!?:;<])/g, '$1<em>$2</em>');
  s = s.replace(/(^|[\s(>])~(?!\s)([^~\n]+?)~(?=$|[\s).,!?:;<])/g, '$1<del>$2</del>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => '<code>' + codes[+i] + '</code>');
  return s.replace(/\n/g, '<br>');
}

/* ---------- tarih ---------- */

const dayStart = (ts: number) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
export const daysAgo = (ts: number) => Math.round((dayStart(Date.now()) - dayStart(ts)) / 86400000);
export const sameDayTs = (a: number, b: number) => dayStart(a) === dayStart(b);
export function fmt(loc: string) {
  return {
    time: (ts: number) => new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit' }).format(ts),
    date: (ts: number) => new Intl.DateTimeFormat(loc, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(ts),
    long: (ts: number) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' }).format(ts),
    weekday: (ts: number) => new Intl.DateTimeFormat(loc, { weekday: 'long' }).format(ts),
  };
}
export function listTimeL(ts: number, L: L, loc: string) {
  if (!ts) return '';
  const f = fmt(loc);
  const d = daysAgo(ts);
  if (d === 0) return f.time(ts);
  if (d === 1) return L('Dün');
  if (d < 7) return f.weekday(ts);
  return f.date(ts);
}
export function dayLabelL(ts: number, L: L, loc: string) {
  const f = fmt(loc);
  const d = daysAgo(ts);
  if (d === 0) return L('Bugün');
  if (d === 1) return L('Dün');
  if (d < 7) return f.weekday(ts);
  return f.long(ts);
}
export function fmtSize(n: number, loc: string) {
  if (!n) return '';
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < 3) {
    n /= 1024;
    i++;
  }
  return (i ? n.toLocaleString(loc, { maximumFractionDigits: 1 }) : n) + ' ' + u[i];
}
export function fmtSecs(s: number) {
  s = Math.max(0, Math.round(s || 0));
  return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
}
