// ReUI building blocks shared by the Payments, Store and Ads screens: notices, titled cards, dialogs and side panels.
// Texts come in as props; the CSS (parts.css) is layout only. Controls themselves are used from @fluxwp/ui/reui.
import { useEffect, useState, type ReactNode } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Ellipsis, FileSpreadsheet, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { Avatar, DateCalendar, Empty, formatDate, useOverlay } from '@fluxwp/ui';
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
  Popover,
  PopoverContent,
  PopoverTrigger,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@fluxwp/ui/reui';
import { guardNavigation } from './leaveGuard';
import './parts.css';

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'accent';
export interface NoticeText {
  kind: 'ok' | 'warn' | 'bad';
  text: string;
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
export function Note({ kind = 'info', action, className, children }: { kind?: 'ok' | 'warn' | 'bad' | 'info'; action?: ReactNode; className?: string; children: ReactNode }) {
  const Icon = ICONS[kind];
  return (
    <Alert variant={ALERTS[kind]} role={kind === 'bad' ? 'alert' : 'status'} className={className}>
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

/** Asks before the page is left while something typed is not saved yet. */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);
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

/** What had the focus when a dialog opens. A menu item is gone by the time it closes: its menu button stands in. */
function openedFrom(): HTMLElement | null {
  const el = document.activeElement;
  const menu = el?.closest('[role="menu"]')?.getAttribute('aria-labelledby');
  const from = menu ? document.getElementById(menu) : el;
  return from instanceof HTMLElement ? from : null;
}

/** Dialogs open from many rows, without a trigger of their own: the focus goes back to where it was. */
function useDialogFocus() {
  const [opener] = useState(openedFrom);
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (e: Event) => {
    if (!opener?.isConnected) return;
    e.preventDefault();
    opener.focus({ preventScroll: true });
  };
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
  const back = useDialogFocus();
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className={'flxpt-dialog is-' + size + (className ? ' ' + className : '')} onCloseAutoFocus={back} {...(text ? {} : { 'aria-describedby': undefined })}>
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
export function FormSheet({ title, text, busy, size = 'md', className, footer, onClose, children }: PanelProps & { size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const back = useDialogFocus();
  return (
    <Sheet open onOpenChange={(open) => !open && !busy && onClose()}>
      <SheetContent panelSize={size} className={'flxpt-sheet' + (className ? ' ' + className : '')} onCloseAutoFocus={back} {...(text ? {} : { 'aria-describedby': undefined })}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {text && <SheetDescription>{text}</SheetDescription>}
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

/** The date field of a dialog: its calendar is a layer of the dialog, so it keeps the focus and the clicks. */
export function DateField({ id, value, onChange, disabled, required, placeholder, ...aria }: { id?: string; value: string; onChange: (v: string) => void; disabled?: boolean; required?: boolean; placeholder: string; 'aria-describedby'?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" id={id} disabled={disabled} className="flxpt-date" data-empty={value ? undefined : true} {...aria}>
          <CalendarDays aria-hidden="true" />
          {value ? formatDate(value) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flxpt-calendar">
        <DateCalendar
          bare
          value={value}
          {...(required ? { required } : {})}
          onPick={(v) => {
            setOpen(false);
            if (v !== value) onChange(v);
          }}
          onCancel={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}

/** A file from the computer: click, or drop it on the box. */
export function FileDrop({ label, accept, disabled, onFile }: { label: string; accept: string; disabled?: boolean; onFile: (file: File | undefined) => void }) {
  return (
    <label className="flxpt-drop">
      <FileSpreadsheet size={22} aria-hidden="true" />
      <span>{label}</span>
      <Input type="file" accept={accept} disabled={disabled} onChange={(e) => onFile(e.currentTarget.files?.[0])} />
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
