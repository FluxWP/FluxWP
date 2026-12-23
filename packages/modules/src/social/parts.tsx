// Building blocks of the Social Media screen on the shared ReUI parts: window, card, message, empty state.
import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import {
  Alert,
  AlertAction,
  AlertDescription,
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
} from '@fluxwp/ui/reui';
import { useOpener } from '../opener';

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
