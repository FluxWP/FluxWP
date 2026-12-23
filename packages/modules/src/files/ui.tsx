// Flux Files on the shared ReUI parts: questions (confirm / prompt / alert), messages, icon button and the context menu.
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { Button, DialogFooter, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Input, useToasts } from '@fluxwp/ui/reui';
import { Window } from '../window';
import { Ic, type IconName } from './icons';
import type { Translate } from './i18n';

/** A button that shows only its icon; the label is its name. */
export function IconBtn({ icon, label, spin, ...rest }: Omit<ComponentProps<typeof Button>, 'children'> & { icon: IconName; label: string; spin?: boolean }) {
  return (
    <Button type="button" variant="ghost" size="icon" title={label} aria-label={label} {...rest}>
      <Ic n={icon} {...(spin ? { cls: 'flxfm-spin' } : {})} />
    </Button>
  );
}

/** A folder in a path. */
export function Crumb({ current, dropOn, className, ...rest }: ComponentProps<typeof Button> & { current?: boolean; dropOn?: boolean }) {
  return <Button type="button" variant="ghost" size="sm" className={'flxfm-crumb' + (className ? ' ' + className : '')} aria-current={current ? 'location' : undefined} data-drop-on={dropOn || undefined} {...rest} />;
}
export const Sep = () => (
  <span className="flxfm-sep">
    <Ic n="right" size={14} />
  </span>
);

export function Blank({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <div className="flxfm-blank">
      <Ic n={icon} size={40} />
      <p>{title}</p>
      {text ? <p className="flxfm-muted">{text}</p> : null}
    </div>
  );
}

/* ---------------------------------------------------------------- dialogs */
interface Ask {
  id: number;
  kind: 'confirm' | 'prompt' | 'alert';
  title: string;
  message?: string;
  value?: string;
  placeholder?: string;
  ok?: string;
  cancel?: string;
  danger?: boolean;
  resolve: (v: unknown) => void;
}
type ConfirmOpts = { title: string; message?: string; ok?: string; cancel?: string; danger?: boolean };
type PromptOpts = { title: string; message?: string; value?: string; placeholder?: string; ok?: string };
export interface Dialogs {
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  prompt: (o: PromptOpts) => Promise<string | null>;
  alert: (o: { title: string; message?: string }) => Promise<void>;
  toast: (text: string, type?: 'ok' | 'bad' | 'info') => void;
}
const DialogCtx = createContext<Dialogs | null>(null);
export const useDialogs = (): Dialogs => {
  const d = useContext(DialogCtx);
  if (!d) throw new Error('DialogProvider missing');
  return d;
};

/** The root of the screen: windows, menus and messages mount inside it. */
export function DialogProvider({ t, children }: { t: Translate; children: ReactNode }) {
  const [asks, setAsks] = useState<Ask[]>([]);
  const { toast, toasts } = useToasts();
  const seq = useRef(0);
  const push = useCallback((a: Omit<Ask, 'resolve' | 'id'>) => new Promise<unknown>((resolve) => setAsks((s) => [...s, { ...a, id: ++seq.current, resolve }])), []);
  const api = useMemo<Dialogs>(
    () => ({
      confirm: (o) => push({ kind: 'confirm', ...o }).then(Boolean),
      prompt: (o) => push({ kind: 'prompt', ...o }).then((v) => (typeof v === 'string' ? v : null)),
      alert: (o) => push({ kind: 'alert', ...o }).then(() => undefined),
      toast: (text, type = 'ok') => toast(text, type === 'bad' ? 'error' : type),
    }),
    [push, toast],
  );
  const top = asks[0];
  const done = (v: unknown) => {
    if (!top) return;
    top.resolve(v);
    setAsks((s) => s.filter((x) => x.id !== top.id));
  };
  return (
    <DialogCtx.Provider value={api}>
      <div className="flxfm-app flx-reui">
        {children}
        {top ? <AskView key={top.id} ask={top} done={done} t={t} /> : null}
        {toasts}
      </div>
    </DialogCtx.Provider>
  );
}

function AskView({ ask, done, t }: { ask: Ask; done: (v: unknown) => void; t: Translate }) {
  const [v, setV] = useState(ask.value ?? '');
  const prompt = ask.kind === 'prompt';
  const cancel = () => done(prompt ? null : false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    done(prompt ? v : true);
  };
  return (
    <Window title={ask.title} text={ask.message ? <span className="flxfm-lines">{ask.message}</span> : undefined} onClose={cancel}>
      <form className="flxfm-form" onSubmit={submit}>
        {prompt ? <NameInput label={ask.title} value={v} placeholder={ask.placeholder} onChange={setV} /> : null}
        <DialogFooter>
          {ask.kind !== 'alert' ? (
            <Button type="button" variant="outline" onClick={cancel}>
              {ask.cancel ?? t('cancel')}
            </Button>
          ) : null}
          <Button type="submit" variant={ask.danger ? 'destructive' : 'default'}>
            {ask.ok ?? (ask.kind === 'alert' ? t('close') : t('save'))}
          </Button>
        </DialogFooter>
      </form>
    </Window>
  );
}

/** Opens with the name selected and the extension left out. */
function NameInput({ label, value, placeholder, onChange }: { label: string; value: string; placeholder?: string | undefined; onChange: (v: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // After the window took the focus.
    const timer = window.setTimeout(() => {
      const el = input.current;
      if (!el) return;
      const dot = el.value.lastIndexOf('.');
      el.focus();
      el.setSelectionRange(0, dot > 0 ? dot : el.value.length);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  return <Input ref={input} type="text" aria-label={label} value={value} placeholder={placeholder} autoComplete="off" spellCheck={false} onChange={(e) => onChange(e.target.value)} />;
}

/* ------------------------------------------------------------------- menu */
interface Entry {
  icon?: IconName;
  label: string;
  /** Shortcut shown at the end. */
  key?: string;
  disabled?: boolean;
  danger?: boolean;
  /** One choice out of several: the chosen one has a mark. */
  check?: boolean;
  run?: () => void;
  /** More entries, shown under this one when it is chosen. */
  sub?: MenuItem[];
}
export type MenuItem = '-' | null | Entry;
export interface MenuAt {
  items: MenuItem[];
  x: number;
  y: number;
  /** Opened by a button: under it, with the ends in line. */
  right?: boolean;
  /** Gets the focus back. */
  opener?: HTMLElement | null;
}

/** Without empty entries and without lines at the ends or next to each other. */
function tidy(items: MenuItem[]): Array<'-' | Entry> {
  const out: Array<'-' | Entry> = [];
  for (const it of items) if (it && !(it === '-' && (!out.length || out[out.length - 1] === '-'))) out.push(it);
  if (out[out.length - 1] === '-') out.pop();
  return out;
}

/** A menu at a point. The same one for the right mouse button, a long press, the menu key and the buttons. */
export function Menu({ at, label, onClose }: { at: MenuAt; label: string; onClose: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  // The press that opened the menu can end on top of an entry: it chooses nothing.
  const armed = useRef(false);
  useEffect(() => {
    const arm = () => {
      armed.current = true;
    };
    window.addEventListener('pointerdown', arm, true);
    return () => window.removeEventListener('pointerdown', arm, true);
  }, []);
  const refocus = () => {
    if (at.opener?.isConnected) at.opener.focus({ preventScroll: true });
  };
  const choose = (run?: () => void) => {
    // First back to the opener: a window opened by the entry returns there when it closes.
    refocus();
    onClose();
    run?.();
  };
  const entry = (it: Entry, i: number, nested: boolean) => {
    const expanded = open === i;
    return (
      <DropdownMenuItem
        disabled={it.disabled}
        variant={it.danger ? 'destructive' : 'default'}
        className={nested ? 'flxfm-nested' : undefined}
        {...(it.sub ? { 'aria-expanded': expanded } : {})}
        {...(it.check === undefined ? {} : { role: 'menuitemradio', 'aria-checked': it.check })}
        onKeyDown={(e) => {
          if (it.sub && ((e.key === 'ArrowRight' && !expanded) || (e.key === 'ArrowLeft' && expanded))) {
            e.preventDefault();
            setOpen(expanded ? null : i);
          }
        }}
        onSelect={(e) => {
          if (!it.sub) return choose(it.run);
          e.preventDefault();
          setOpen(expanded ? null : i);
        }}
      >
        {it.icon ? <Ic n={it.icon} /> : null}
        <span className="flxfm-grow">{it.label}</span>
        {it.key ? <kbd>{it.key}</kbd> : null}
        {it.check ? <Ic n="check" /> : null}
        {it.sub ? <Ic n={expanded ? 'up' : 'down'} size={14} /> : null}
      </DropdownMenuItem>
    );
  };
  return (
    <DropdownMenu open modal={false} onOpenChange={(o) => !o && onClose()}>
      <DropdownMenuTrigger asChild>
        <span className="flxfm-anchor" style={{ left: at.x, top: at.y }} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="flxfm-menu"
        aria-label={label}
        aria-labelledby={undefined}
        // On a phone the panel's bottom bar goes behind the menu and the shell stays as light as it is.
        data-flxa-modal=""
        data-flxa-nodim=""
        side={at.right ? 'bottom' : 'right'}
        align={at.right ? 'end' : 'start'}
        sideOffset={at.right ? 4 : 2}
        onPointerUpCapture={(e) => {
          if (!armed.current) e.stopPropagation();
        }}
        onClickCapture={(e) => {
          if (armed.current || e.detail === 0) return;
          e.preventDefault();
          e.stopPropagation();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          const now = document.activeElement;
          if (!now || now === document.body) refocus();
        }}
      >
        {tidy(at.items).map((it, i) =>
          it === '-' ? (
            <DropdownMenuSeparator key={i} />
          ) : (
            <Fragment key={i}>
              {entry(it, i, false)}
              {it.sub && open === i ? tidy(it.sub).map((s, j) => (s === '-' ? <DropdownMenuSeparator key={j} /> : <Fragment key={j}>{entry(s, -1, true)}</Fragment>)) : null}
            </Fragment>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
