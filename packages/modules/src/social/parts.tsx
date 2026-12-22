// Building blocks of the Social Media screen on the shared ReUI parts: window, card, message, empty state, date field.
import { useState, type ReactNode } from 'react';
import { CalendarDays, CircleAlert, CircleCheck, Info } from 'lucide-react';
import {
  Alert,
  AlertAction,
  AlertDescription,
  Button,
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@fluxwp/ui/reui';
import { DateCalendar, formatDate } from '@fluxwp/ui';
import { useOpener } from '../opener';
import { useSocial } from './common';

interface WinProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons under the content, always in view. */
  footer?: ReactNode;
  size?: 'default' | 'md' | 'lg' | 'xl';
}

/** A window. It closes with Esc, the button and a click outside; the focus goes back to what opened it. */
export function Win({ title, onClose, children, footer, size = 'default' }: WinProps) {
  const opener = useOpener();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        ref={opener.ref}
        className={'flxsm-win is-' + size}
        aria-modal="true"
        aria-describedby={undefined}
        onCloseAutoFocus={opener.restore}
        // A message lies above the window: closing it is not a click outside.
        onInteractOutside={(ev) => (ev.target as HTMLElement | null)?.closest?.('[data-slot=toasts]') && ev.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="flxsm-win-body">{children}</div>
        {footer && <DialogFooter className="flxsm-win-foot">{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

export function Box({ title, extra, children, className }: { title: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card size="sm" className={'flxsm-box' + (className ? ' ' + className : '')}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        {extra && <CardAction>{extra}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const NOTE_ICONS = { error: CircleAlert, ok: CircleCheck, info: Info };
const NOTE_TONES = { error: 'destructive', ok: 'success', info: 'info' } as const;

export function Note({ kind = 'info', children, action }: { kind?: 'ok' | 'error' | 'info'; children: ReactNode; action?: ReactNode }) {
  const Mark = NOTE_ICONS[kind];
  return (
    <Alert variant={NOTE_TONES[kind]} role={kind === 'error' ? 'alert' : 'status'} className="flxsm-note">
      <Mark aria-hidden="true" />
      <AlertDescription>{children}</AlertDescription>
      {action && <AlertAction>{action}</AlertAction>}
    </Alert>
  );
}

export function Blank({ icon, title, text, children }: { icon?: ReactNode; title?: string; text?: string; children?: ReactNode }) {
  return (
    <div className="flxsm-empty">
      {icon}
      {title && <h3>{title}</h3>}
      {text && <p>{text}</p>}
      {children && <div className="flxsm-row">{children}</div>}
    </div>
  );
}

interface DateFieldProps {
  value: string;
  onChange: (v: string) => void;
  label: string;
  time?: boolean;
  min?: string;
  id?: string;
}

/** Date field for a window: the shared calendar in a Popover, which belongs to the window it is opened from. */
export function DateField({ value, onChange, label, time, min, id }: DateFieldProps) {
  const { t, locale } = useSocial();
  const [open, setOpen] = useState(false);
  const text = value ? formatDate(value, locale) : t('Pick a date');
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" className="flxsm-date" aria-label={label + ': ' + text}>
          <CalendarDays />
          {text}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flxsm-datepop" align="start" aria-label={label} data-flxa-modal="" data-flxa-nodim="">
        <DateCalendar
          bare
          sheet={window.innerWidth <= 600}
          time={time}
          min={min}
          locale={locale}
          label={label}
          value={value}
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
