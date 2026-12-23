// Shared parts of the panel's own settings screens (Admin, Users & Roles, Application, Wiki, Headless, reCAPTCHA,
// Blocks), on top of parts.tsx: titled card, dialogs and the searchable select. Controls come from @fluxwp/ui/reui.
import { useEffect, type ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Select, useOverlay, type SelectProps } from '@fluxwp/ui';
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@fluxwp/ui/reui';
import { useOpener } from './opener';
import { Note } from './parts';
import { keepForMessage } from './window';
import './panel-parts.css';

export { useLeaveGuard } from './parts';

export interface PanelNotice {
  kind: 'success' | 'warning' | 'error';
  text: string;
}
export interface PanelConfirm {
  /** Title; the action's name when it is not given. */
  title?: string;
  text: ReactNode;
  action: string;
  run: () => void;
}
const KIND = { success: 'ok', info: 'info', warning: 'warn', error: 'bad' } as const;

export function NoticeBar({ notice, onClose, closeLabel }: { notice: PanelNotice | null; onClose: () => void; closeLabel: string }) {
  if (!notice) return null;
  return (
    <Note
      kind={KIND[notice.kind]}
      className="flxpp-notice"
      action={
        <Button type="button" variant="ghost" size="icon-xs" aria-label={closeLabel} onClick={onClose}>
          <X aria-hidden="true" />
        </Button>
      }
    >
      {notice.text}
    </Note>
  );
}

/** A standing note of the page: what is missing or needs attention. */
export function Callout({ kind = 'warning', className, children }: { kind?: 'info' | 'warning' | 'error'; className?: string; children: ReactNode }) {
  return (
    <Note kind={KIND[kind]} role={kind === 'error' ? 'alert' : 'note'} className={'flxpp-notice' + (className ? ' ' + className : '')}>
      <div>{children}</div>
    </Note>
  );
}

/** One titled block of a page: the title is a heading, buttons sit at its end. */
export function Section({ id, title, icon, actions, className, children }: { id?: string; title?: ReactNode; icon?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <Card id={id} className={'flxpp-card' + (className ? ' ' + className : '')}>
      {title && (
        <CardHeader>
          <CardTitle role="heading" aria-level={2} className="flxpp-title">
            {icon}
            {title}
          </CardTitle>
          {actions && <CardAction className="flxpp-row">{actions}</CardAction>}
        </CardHeader>
      )}
      <CardContent className="flxpp-stack">{children}</CardContent>
    </Card>
  );
}

/** A window that is mounted while it is open; the focus goes back to what opened it. */
export function PanelDialog({ title, text, wide, className, onClose, children }: { title: ReactNode; text?: ReactNode; wide?: boolean; className?: string; onClose: () => void; children: ReactNode }) {
  const opener = useOpener();
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        ref={opener.ref}
        onCloseAutoFocus={opener.restore}
        onInteractOutside={keepForMessage}
        className={'flxpp-dialog' + (wide ? ' is-wide' : '') + (className ? ' ' + className : '')}
        {...(text ? {} : { 'aria-describedby': undefined })}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {text && <DialogDescription>{text}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Asks before something is deleted, revoked or reset. */
export function ConfirmDialog({ confirm, busy, onClose, cancelLabel }: { confirm: PanelConfirm; busy?: boolean; onClose: () => void; cancelLabel: string }) {
  return (
    <PanelDialog title={confirm.title ?? confirm.action} text={confirm.text} onClose={onClose}>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button type="button" variant="destructive" disabled={busy} onClick={confirm.run}>
          {confirm.action}
        </Button>
      </DialogFooter>
    </PanelDialog>
  );
}

/** The searchable select (long lists), drawn and focused like the other fields of the page. */
export function SearchSelect({ className, ...props }: SelectProps) {
  return (
    <span className={'cn-native-select-wrapper flxpp-select' + (className ? ' ' + className : '')}>
      <Select {...props} className="cn-native-select" />
      <ChevronDown aria-hidden="true" className="cn-native-select-icon" />
    </span>
  );
}
