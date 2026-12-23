// Building blocks of the Studio screen on the shared ReUI parts: icon button, menu, window, confirm / prompt, select,
// empty state. The screen keeps its own light / dark choice, see useStudioTheme.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactElement, type ReactNode, type RefObject } from 'react';
import { brand } from '@fluxwp/core';
import { useSiteTheme } from '@fluxwp/runtime';
import { Check, Loader2, X, type LucideIcon } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  SelectField,
  SelectOption,
  useToasts,
} from '@fluxwp/ui/reui';
import { useOpener } from '../opener';
import type { Translate } from './i18n';
import { loadPref, savePref } from './lib';

const TCtx = createContext<Translate>((s) => s);
export const TProvider = TCtx.Provider;
export const useT = (): Translate => useContext(TCtx);

type ButtonProps = ComponentProps<typeof Button>;

/** A button that shows only its icon; the title is its name. */
export function IconBtn({ icon: Icon, title, ...rest }: Omit<ButtonProps, 'children' | 'title'> & { icon: LucideIcon; title: string }) {
  return (
    <Button type="button" variant="ghost" size="icon" title={title} aria-label={title} {...rest}>
      <Icon />
    </Button>
  );
}

/** The icon of a button; it turns while the button works. */
export const Busy = ({ on, icon: Icon }: { on: boolean; icon: LucideIcon }) => (on ? <Loader2 className="spin" /> : <Icon />);

export interface MenuItem {
  icon?: LucideIcon;
  label?: string;
  hint?: string;
  /** Level in a tree of folders. */
  depth?: number;
  danger?: boolean;
  /** One choice out of several: the chosen one has a mark. */
  checked?: boolean;
  disabled?: boolean;
  sep?: boolean;
  head?: string;
  onClick?: () => void;
}

function MenuItems({ items }: { items: () => MenuItem[] }) {
  return items().map((it, i) =>
    it.sep ? (
      <DropdownMenuSeparator key={i} />
    ) : it.head ? (
      <DropdownMenuLabel key={i}>{it.head}</DropdownMenuLabel>
    ) : (
      <DropdownMenuItem
        key={i}
        disabled={it.disabled}
        variant={it.danger ? 'destructive' : 'default'}
        onSelect={() => it.onClick?.()}
        {...(it.checked === undefined ? {} : { role: 'menuitemradio', 'aria-checked': it.checked })}
      >
        {it.icon && <it.icon style={it.depth ? { marginInlineStart: it.depth * 16 } : undefined} />}
        <span className="flxst-grow">{it.label}</span>
        {it.hint && <small className="flxst-muted">{it.hint}</small>}
        {it.checked && <Check />}
      </DropdownMenuItem>
    ),
  );
}

/** Menu of a button (`children`). The items are asked for only while it is open. */
export function ActionMenu({ items, align = 'start', children }: { items: () => MenuItem[]; align?: 'start' | 'end'; children: ReactElement }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent className="flxst-menu" align={align} data-flxa-modal="" data-flxa-nodim="">
        <MenuItems items={items} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type Option = [value: string | number, label: string];
type ChoiceProps = Omit<ComponentProps<typeof SelectField>, 'children' | 'onValueChange'> & { options: Option[]; onChange: (v: string) => void };

export function Choice({ options, onChange, ...rest }: ChoiceProps) {
  return (
    <SelectField {...rest} onValueChange={onChange}>
      {options.map(([v, l]) => (
        <SelectOption key={v} value={v}>
          {l}
        </SelectOption>
      ))}
    </SelectField>
  );
}

export function Blank({ icon: Icon, title, text, children }: { icon: LucideIcon; title?: string; text?: string; children?: ReactNode }) {
  return (
    <div className="flxst-empty">
      <Icon size={30} aria-hidden="true" />
      {title && <h3>{title}</h3>}
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export const Spinner = ({ text }: { text?: string }) => (
  <div className="flxst-boot" role="status">
    <Loader2 className="spin" size={22} aria-hidden="true" />
    {text && <span>{text}</span>}
  </div>
);

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons under the content, always in view. */
  foot?: ReactNode;
  size?: 'default' | 'wide' | 'edit';
  /** A click outside does not close it. */
  sticky?: boolean;
  /** The first control does not take the focus: the window does. */
  noFocus?: boolean;
}

/** A message lies above the window: closing it is not a click outside. */
const onMessage = (ev: Event) => !!(ev.target as HTMLElement | null)?.closest?.('[data-slot=toasts]');

export function focusWindow(ev: Event) {
  ev.preventDefault();
  (ev.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
}

/** A window. It closes with Esc, the button and a click outside; the focus goes back to what opened it. */
export function Modal({ title, onClose, children, foot, size = 'default', sticky, noFocus }: ModalProps) {
  const opener = useOpener();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        ref={opener.ref}
        className={'flxst-win is-' + size}
        aria-modal="true"
        aria-describedby={undefined}
        onOpenAutoFocus={noFocus ? focusWindow : undefined}
        onCloseAutoFocus={opener.restore}
        onInteractOutside={(ev) => (sticky || onMessage(ev)) && ev.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="flxst-win-body">{children}</div>
        {foot && <DialogFooter className="flxst-win-foot">{foot}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

/** A window over the whole screen, for the viewer. It brings its own close button. */
export function FullWindow({ title, onClose, children, onKey }: { title: string; onClose: () => void; children: ReactNode; onKey: (e: KeyboardEvent) => void }) {
  const opener = useOpener();
  const box = useRef<HTMLDivElement | null>(null);
  const key = useRef(onKey);
  key.current = onKey;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      // Only while nothing (a menu, a question, the area editor) lies above it.
      const top = [...document.querySelectorAll('.flxst :is([role=dialog], [role=menu])')].pop();
      if (top === box.current && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '')) key.current(e);
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, []);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        ref={(el) => {
          box.current = el;
          opener.ref(el);
        }}
        className="flxst-full"
        showCloseButton={false}
        aria-modal="true"
        aria-describedby={undefined}
        onOpenAutoFocus={focusWindow}
        onCloseAutoFocus={opener.restore}
        onInteractOutside={(ev) => onMessage(ev) && ev.preventDefault()}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

interface Question {
  kind: 'confirm' | 'prompt';
  title: string;
  text: string;
  value: string;
  ok: string;
  danger: boolean;
  done: (v: string | null) => void;
}

export interface UiApi {
  toast: (msg: string, kind?: 'error') => void;
  confirm: (title: string, text: string, ok?: string, danger?: boolean) => Promise<boolean>;
  prompt: (title: string, value?: string, ok?: string) => Promise<string | null>;
  fail: (e: unknown) => void;
}

const UiCtx = createContext<UiApi | null>(null);
export const useUi = (): UiApi => {
  const u = useContext(UiCtx);
  if (!u) throw new Error('UiProvider missing');
  return u;
};

export function UiProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const { toast, toasts } = useToasts();
  const [question, setQuestion] = useState<Question | null>(null);
  const api = useMemo<UiApi>(
    () => ({
      toast: (msg, kind) => toast(msg, kind ?? 'ok'),
      confirm: (title, text, ok, danger) => new Promise((res) => setQuestion({ kind: 'confirm', title, text, value: '', ok: ok ?? t('OK'), danger: !!danger, done: (v) => res(v !== null) })),
      prompt: (title, value, ok) => new Promise((res) => setQuestion({ kind: 'prompt', title, text: '', value: value ?? '', ok: ok ?? t('Save'), danger: false, done: (v) => res(v || null) })),
      fail: (e) => toast(e instanceof Error && e.message ? e.message : t('Something went wrong.'), 'error'),
    }),
    [toast, t],
  );
  return (
    <UiCtx.Provider value={api}>
      {children}
      {question && <Ask q={question} onDone={() => setQuestion(null)} />}
      {toasts}
    </UiCtx.Provider>
  );
}

function Ask({ q, onDone }: { q: Question; onDone: () => void }) {
  const t = useT();
  const [val, setVal] = useState(q.value);
  const finish = (v: string | null) => {
    onDone();
    q.done(v);
  };
  const ok = () => finish(val.trim());
  return (
    <Modal
      title={q.title}
      onClose={() => finish(null)}
      foot={
        <>
          <Button type="button" variant="outline" onClick={() => finish(null)}>
            {t('Cancel')}
          </Button>
          <Button type="button" variant={q.danger ? 'destructive' : 'default'} onClick={ok}>
            {q.ok}
          </Button>
        </>
      }
    >
      {q.kind === 'confirm' ? (
        <p>{q.text}</p>
      ) : (
        <Input
          type="text"
          aria-label={q.title}
          value={val}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            ok();
          }}
        />
      )}
    </Modal>
  );
}

/** The small round button on the corner of a photo that takes it away. */
export const RemoveBtn = ({ title, onClick }: { title: string; onClick: () => void }) => <IconBtn icon={X} title={title} variant="default" size={null} className="flxst-x" onClick={onClick} />;

/* ---------------- Light / dark ---------------- */
type ThemePref = 'auto' | 'light' | 'dark';
type Mode = 'light' | 'dark';
const systemMode = (): Mode => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

/**
 * The screen's own light / dark switch. In wp-admin the choice goes to the host element: the embed sets the `--flux-*`
 * values of that mode there, so the windows and menus follow too. FluxApp has no such host, see `AppTheme`.
 */
export function useStudioTheme(root: RefObject<HTMLElement | null>) {
  const [pref, setPref] = useState<ThemePref>(() => loadPref<ThemePref>('theme') ?? 'auto');
  const [hostMode, setHostMode] = useState<Mode>('light');
  const chosen = useRef(false);
  useLayoutEffect(() => {
    const above = root.current?.parentElement;
    const el = above?.closest<HTMLElement>('[data-theme]');
    const host = above?.closest<HTMLElement>('.flux-root');
    const sync = () => {
      // The embed puts the panel's mode here when it starts and when the panel changes: the own choice wins again.
      if (host && pref !== 'auto' && host.dataset.theme !== pref) host.dataset.theme = pref;
      const mode = (host ?? el)?.dataset.theme;
      if (mode) setHostMode(mode === 'dark' ? 'dark' : 'light');
    };
    if (pref !== 'auto') chosen.current = true;
    else if (host && chosen.current) {
      // Back to "System": the panel's mode, without the panel theme the device's.
      chosen.current = false;
      const page = document.documentElement.classList;
      host.dataset.theme = page.contains('flxa-html') ? (page.contains('flxa-dark') ? 'dark' : 'light') : systemMode();
    }
    sync();
    const from = host ?? el;
    if (!from) return;
    const mo = new MutationObserver(sync);
    mo.observe(from, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [pref, root]);
  const cycle = useCallback(() => {
    setPref((p) => {
      const next: ThemePref = p === 'auto' ? 'light' : p === 'light' ? 'dark' : 'auto';
      savePref('theme', next);
      return next;
    });
  }, []);
  return { pref, theme: pref === 'auto' ? hostMode : pref, cycle };
}

/** FluxApp: puts the site theme of the screen's mode on the screen, which may differ from the app's. */
export function AppTheme({ root, theme }: { root: RefObject<HTMLElement | null>; theme: Mode }) {
  const { colors } = useSiteTheme(theme, brand.colors);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const vars = Object.entries({ ...colors, primaryContrast: colors.onPrimary }).map(([k, v]) => ['--flux-' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()), v] as const);
    vars.forEach(([k, v]) => el.style.setProperty(k, v));
    return () => vars.forEach(([k]) => el.style.removeProperty(k));
  }, [root, theme, colors]);
  return null;
}
