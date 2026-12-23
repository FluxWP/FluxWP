// Shared parts of the panel's own settings screens (Admin, Users & Roles, Application, Wiki, Headless, reCAPTCHA,
// Blocks): notice, titled card, dialogs and the unsaved-changes guard. Controls come from @fluxwp/ui/reui.
import { useEffect, type ReactNode, type RefObject } from 'react';
import { CircleCheck, TriangleAlert, X } from 'lucide-react';
import { useOverlay } from '@fluxwp/ui';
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@fluxwp/ui/reui';
import { guardNavigation } from './leaveGuard';
import { useOpener } from './opener';
import './panel-parts.css';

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
/** The module's own translator: it must know "Close" and "Cancel". */
type T = (source: string) => string;

const VARIANT = { success: 'success', warning: 'warning', error: 'destructive' } as const;

export function NoticeBar({ notice, onClose, t }: { notice: PanelNotice | null; onClose: () => void; t: T }) {
  if (!notice) return null;
  const Icon = notice.kind === 'success' ? CircleCheck : TriangleAlert;
  return (
    <Alert variant={VARIANT[notice.kind]} role={notice.kind === 'error' ? 'alert' : 'status'} className="flxpp-notice">
      <Icon aria-hidden="true" />
      <AlertDescription>{notice.text}</AlertDescription>
      <AlertAction>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Close')} onClick={onClose}>
          <X aria-hidden="true" />
        </Button>
      </AlertAction>
    </Alert>
  );
}

/** A standing note of the page: what is missing or needs attention. */
export function Callout({ kind = 'warning', className, children }: { kind?: 'info' | 'warning' | 'error'; className?: string; children: ReactNode }) {
  return (
    <Alert variant={kind === 'error' ? 'destructive' : kind} role={kind === 'error' ? 'alert' : 'note'} className={'flxpp-notice' + (className ? ' ' + className : '')}>
      <TriangleAlert aria-hidden="true" />
      <AlertDescription>
        <div>{children}</div>
      </AlertDescription>
    </Alert>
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
export function ConfirmDialog({ confirm, busy, onClose, t }: { confirm: PanelConfirm; busy?: boolean; onClose: () => void; t: T }) {
  return (
    <PanelDialog title={confirm.title ?? confirm.action} text={confirm.text} onClose={onClose}>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button type="button" variant="destructive" disabled={busy} onClick={confirm.run}>
          {confirm.action}
        </Button>
      </DialogFooter>
    </PanelDialog>
  );
}

/** Asks before the page is left while something typed is not saved yet. `leaving`: the screen itself reloads the page. */
export function useLeaveGuard(dirty: boolean, leaving?: RefObject<boolean>) {
  useEffect(() => (dirty ? guardNavigation(() => !leaving?.current) : undefined), [dirty, leaving]);
}
