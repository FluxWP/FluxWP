// ReUI building blocks shared by the screens: notices, titled cards, dialogs and side panels.
// Texts come in as props; the CSS (parts.css) is layout only. Controls themselves are used from @fluxwp/ui/reui.
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Ellipsis, FileSpreadsheet, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { Avatar, Empty, useOverlay } from '@fluxwp/ui';
import {
  Alert,
  AlertAction,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  Input,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@fluxwp/ui/reui';
import { guardNavigation } from './leaveGuard';
import { useOpener } from './opener';
import { keepForMessage } from './window';
import './parts.css';

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'accent';
export interface NoticeText {
  kind: 'ok' | 'warn' | 'bad' | 'info';
  text: ReactNode;
}

const BADGES = { ok: 'success-light', warn: 'warning-light', bad: 'destructive-light', info: 'info-light', accent: 'primary-light' } as const;
const ALERTS = { ok: 'success', warn: 'warning', bad: 'destructive', info: 'info' } as const;
const ICONS = { ok: CircleCheck, warn: TriangleAlert, bad: CircleAlert, info: Info };

/** State of a record; without a tone it only names something. */
export function StatusBadge({ tone, title, children }: { tone?: Tone | undefined; title?: string | undefined; children: ReactNode }) {
  return (
    <Badge variant={tone ? BADGES[tone] : 'secondary'} title={title} className="flxpt-badge">
      {children}
    </Badge>
  );
}

/** A message inside a page or a dialog. */
export function Note({ kind = 'info', role, action, className, children }: { kind?: 'ok' | 'warn' | 'bad' | 'info'; role?: 'alert' | 'status' | 'note'; action?: ReactNode; className?: string; children: ReactNode }) {
  const Icon = ICONS[kind];
  return (
    <Alert variant={ALERTS[kind]} role={role ?? (kind === 'bad' ? 'alert' : 'status')} className={className}>
      <Icon aria-hidden="true" />
      <AlertDescription className="flxpt-note">{children}</AlertDescription>
      {action && <AlertAction>{action}</AlertAction>}
    </Alert>
  );
}

/** Result of the last action, above the page. */
export function NoticeBar({ notice, close, onClose }: { notice: NoticeText | null; close: string; onClose: () => void }) {
  if (!notice) return null;
  return (
    <Note
      kind={notice.kind}
      className="flxpt-notice"
      action={
        <Button type="button" variant="ghost" size="icon-xs" aria-label={close} onClick={onClose}>
          <X aria-hidden="true" />
        </Button>
      }
    >
      {notice.text}
    </Note>
  );
}

/** One titled block of a page: the title is a heading, buttons sit at its right end. */
export function Section({ icon: Icon, title, description, actions, id, className, children }: { icon?: LucideIcon; title?: ReactNode; description?: ReactNode; actions?: ReactNode; id?: string; className?: string; children: ReactNode }) {
  return (
    <Card id={id} className={'flxpt-card' + (className ? ' ' + className : '')}>
      {title && (
        <CardHeader>
          <CardTitle role="heading" aria-level={2} className="flxpt-title">
            {Icon && <Icon size={16} aria-hidden="true" />}
            {title}
          </CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
          {actions && <CardAction className="flxpt-row">{actions}</CardAction>}
        </CardHeader>
      )}
      <CardContent className="flxpt-stack">{children}</CardContent>
    </Card>
  );
}

/** Fields of a long form that belong together. */
export function FieldGroup({ icon: Icon, title, children }: { icon?: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="flxpt-group">
      <h3>
        {Icon && <Icon size={16} aria-hidden="true" />}
        {title}
      </h3>
      {children}
    </section>
  );
}

export function EmptyBox({ icon: Icon, title, body }: { icon?: LucideIcon; title: string; body?: string }) {
  return (
    <div className="flxpt-empty">
      <Empty {...(Icon ? { icon: <Icon size={22} aria-hidden="true" /> } : {})} title={title} {...(body ? { body } : {})} />
    </div>
  );
}

/** Asks before the page is left while something typed is not saved yet. `leaving`: the screen itself reloads the page. */
export function useLeaveGuard(dirty: boolean, leaving?: RefObject<boolean>) {
  useEffect(() => (dirty ? guardNavigation(() => !leaving?.current) : undefined), [dirty, leaving]);
}

/** A search box that asks the server once the typing stops: [typed, setTyped, search, now]. */
export function useTyped(initial: string, onSearch: () => void): [string, (v: string) => void, string, (v?: string) => void] {
  const [typed, setTyped] = useState(initial);
  const [search, setSearch] = useState(initial.trim());
  const apply = (v: string) => {
    const next = v.trim();
    if (next === search) return;
    setSearch(next);
    onSearch();
  };
  useEffect(() => {
    if (typed.trim() === search) return;
    const id = setTimeout(() => apply(typed), 350);
    return () => clearTimeout(id);
  }, [typed, search]);
  return [
    typed,
    setTyped,
    search,
    (v = typed) => {
      setTyped(v);
      apply(v);
    },
  ];
}

/** Pages of a list the server reads with a cursor: only the neighbours are known. */
export function CursorPages({ prev, next, note, onPrev, onNext }: { prev: string; next: string; note?: ReactNode; onPrev?: (() => void) | undefined; onNext?: (() => void) | undefined }) {
  if (!onPrev && !onNext) return null;
  return (
    <div className="flxpt-row is-end">
      {note && <span className="flxpt-muted flxpt-tabular">{note}</span>}
      <Button type="button" variant="outline" size="sm" disabled={!onPrev} onClick={onPrev}>
        <ChevronLeft aria-hidden="true" className="flxpt-flip" />
        {prev}
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={!onNext} onClick={onNext}>
        {next}
        <ChevronRight aria-hidden="true" className="flxpt-flip" />
      </Button>
    </div>
  );
}

/** Person or thing of a row: picture letters, a name line and smaller lines. */
export function PersonCell({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flxpt-person">
      <Avatar name={name} size={34} />
      <div className="flxpt-cell">{children}</div>
    </div>
  );
}

/** The less used actions of a row; the menu is built when it opens. */
export function RowMenu({ label, name, disabled, children }: { label: string; name: string; disabled?: boolean; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} title={label} aria-label={label + ' · ' + name}>
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Dialogs open from many rows, without a trigger of their own; the page behind counts them as open windows. */
function useWindow() {
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return useOpener();
}

interface PanelProps {
  title: ReactNode;
  text?: ReactNode;
  /** The answer is on its way: the window stays open. */
  busy?: boolean;
  className?: string;
  footer?: ReactNode;
  onClose: () => void;
  children?: ReactNode;
}

export function FormDialog({ title, text, busy, size = 'sm', className, footer, onClose, children }: PanelProps & { size?: 'sm' | 'md' | 'lg' }) {
  const opener = useWindow();
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent ref={opener.ref} className={'flxpt-dialog is-' + size + (className ? ' ' + className : '')} onCloseAutoFocus={opener.restore} onInteractOutside={keepForMessage} {...(text ? {} : { 'aria-describedby': undefined })}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {text && <DialogDescription>{text}</DialogDescription>}
        </DialogHeader>
        {children && <div className="flxpt-stack">{children}</div>}
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

/** Side panel for a longer form or the details of a record; the buttons stay in view. */
export function FormSheet({ title, text, busy, size = 'md', className, actions, footer, onClose, children }: PanelProps & { size?: 'sm' | 'md' | 'lg' | 'xl'; /** Icon buttons next to the close button. */ actions?: ReactNode }) {
  const opener = useWindow();
  return (
    <Sheet open onOpenChange={(open) => !open && !busy && onClose()}>
      <SheetContent ref={opener.ref} panelSize={size} className={'flxpt-sheet' + (className ? ' ' + className : '')} onCloseAutoFocus={opener.restore} onInteractOutside={keepForMessage} {...(text ? {} : { 'aria-describedby': undefined })}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {text && <SheetDescription>{text}</SheetDescription>}
          {actions && <div className="flxpt-sheet__acts">{actions}</div>}
        </SheetHeader>
        <div className="flxpt-sheet__body flxpt-stack">{children}</div>
        {footer && <SheetFooter className="flxpt-sheet__foot">{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}

/** Asks before something is deleted, refunded, voided or ended; `safe` for a step that takes nothing away. */
export function ConfirmDialog({ title, text, cancel, action, icon: Icon, safe, busy, disabled, error, onConfirm, onClose, children }: {
  title: string;
  text?: ReactNode;
  cancel: string;
  action: string;
  icon?: LucideIcon;
  safe?: boolean;
  busy?: boolean;
  disabled?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <FormDialog
      title={title}
      text={text}
      busy={!!busy}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            {cancel}
          </Button>
          <Button type="button" variant={safe ? 'default' : 'destructive'} disabled={busy || disabled} onClick={onConfirm}>
            {Icon && <Icon aria-hidden="true" />}
            {action}
          </Button>
        </>
      }
    >
      {(children || error) && (
        <>
          {children}
          {error && <Note kind="bad">{error}</Note>}
        </>
      )}
    </FormDialog>
  );
}

/** A file from the computer: click, or drop it on the box. With `onFiles`, several at once. */
export function FileDrop({ label, hint, accept, disabled, icon: Icon = FileSpreadsheet, onFile, onFiles }: { label: string; hint?: string; accept: string; disabled?: boolean; icon?: LucideIcon; onFile?: (file: File | undefined) => void; onFiles?: (files: File[]) => void }) {
  return (
    <label className="flxpt-drop">
      <Icon size={22} aria-hidden="true" />
      <span className="flxpt-cell">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <Input
        type="file"
        accept={accept}
        multiple={!!onFiles}
        disabled={disabled}
        onChange={(e) => {
          const input = e.currentTarget;
          onFile?.(input.files?.[0]);
          if (!onFiles || !input.files?.length) return;
          onFiles(Array.from(input.files));
          input.value = '';
        }}
      />
    </label>
  );
}

/** Where a window with steps is: "1 Choose a file → 2 Check". */
export function Steps({ items, current }: { items: string[]; current: number }) {
  return (
    <ol className="flxpt-steps">
      {items.map((label, i) => (
        <li key={label} aria-current={i === current ? 'step' : undefined}>
          <span aria-hidden="true">{i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}
