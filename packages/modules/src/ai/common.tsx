// Shared bits of the Flux AI screens: formatters, notices, titled cards and dialogs (parts: @fluxwp/ui/reui).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, Ellipsis, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOverlay, usePageHead } from '@fluxwp/ui';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  Input,
} from '@fluxwp/ui/reui';
import { guardNavigation } from '../leaveGuard';
import { translator } from './i18n';

export interface Notice {
  kind: 'success' | 'error';
  text: string;
}

export function useAi() {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const { t, tn } = useMemo(() => translator(lang), [lang]);
  const num = (v: number, dec = 0) => new Intl.NumberFormat(lang, { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v);
  /** "$0.0123"; 4 decimals, 2 from $100. */
  const usd = (v: number, dec = 4) => '$' + num(v, v >= 100 ? 2 : dec);
  const ms = (v: number) => (v < 1000 ? t('%s ms', num(v)) : t('%s s', num(v / 1000, 1)));
  return { t, tn, lang, num, usd, ms };
}

export type AiT = ReturnType<typeof useAi>;

export function errText(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

/** First error of a mutation payload, or null when it went through. */
export function firstError(errors: ReadonlyArray<{ message: string; field?: string | null }> | undefined | null): { text: string; field?: string } | null {
  return errors?.length ? { text: errors.map((e) => e.message).join(' '), field: errors[0]?.field ?? undefined } : null;
}

export function NoticeBar({ notice, onClose, t }: { notice: Notice | null; onClose: () => void; t: AiT['t'] }) {
  if (!notice) return null;
  return (
    <Alert variant={notice.kind === 'error' ? 'destructive' : 'success'} role={notice.kind === 'error' ? 'alert' : 'status'} className="flxai-notice">
      <AlertDescription>{notice.text}</AlertDescription>
      <AlertAction>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Close')} onClick={onClose}>
          <X aria-hidden="true" />
        </Button>
      </AlertAction>
    </Alert>
  );
}

/** What a page shows instead of its content when the server did not answer. */
export function Failed({ error }: { error: { message?: string } | null | undefined }) {
  const { t } = useAi();
  return (
    <Alert variant="destructive" className="flxai-notice">
      <AlertDescription>{error?.message || t('The action could not be completed.')}</AlertDescription>
    </Alert>
  );
}

/** One titled block of a page: the title is a heading, buttons sit at its right end. */
export function Section({ title, actions, wide, className, children }: { title?: ReactNode; actions?: ReactNode; wide?: boolean; className?: string; children: ReactNode }) {
  return (
    <Card className={'flxai-card' + (wide ? ' is-wide' : '') + (className ? ' ' + className : '')}>
      {title && (
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {title}
          </CardTitle>
          {actions && <CardAction className="flxai-row">{actions}</CardAction>}
        </CardHeader>
      )}
      <CardContent className="flxai-stack">{children}</CardContent>
    </Card>
  );
}

/** Asks before the page is left while something typed is not saved yet. */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);
}

/** Way back from a sub page: a link when it has an address, otherwise a step inside the screen. */
export function BackLink({ label, href, onClick }: { label: string; href?: string; onClick?: () => void }) {
  const inner = (
    <>
      <ArrowLeft aria-hidden="true" className="flxai-flip" /> {label}
    </>
  );
  return (
    <div className="flxai-back">
      {href ? (
        <Button asChild variant="ghost" size="sm">
          <a href={href}>{inner}</a>
        </Button>
      ) : (
        <Button type="button" variant="ghost" size="sm" onClick={onClick}>
          {inner}
        </Button>
      )}
    </div>
  );
}

/** The less used actions of a row; the menu is built when it opens. */
export function RowMenu({ name, disabled, children }: { name: string; disabled?: boolean; children: ReactNode }) {
  const { t } = useAi();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} title={t('Actions')} aria-label={t('Actions') + ' · ' + name}>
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

/** Dialogs and panels open from many rows, without a trigger of their own: the focus goes back to where it was. */
export function useFocusReturn() {
  const [opener] = useState(openedFrom);
  return (e: Event) => {
    if (!opener?.isConnected) return;
    e.preventDefault();
    opener.focus({ preventScroll: true });
  };
}

export function AiDialog({ title, text, className, onClose, children }: { title: string; text?: ReactNode; className?: string; onClose: () => void; children: ReactNode }) {
  const back = useFocusReturn();
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={className}
        {...(text ? {} : { 'aria-describedby': undefined })}
        onCloseAutoFocus={back}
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

/** Asks before something is deleted, revoked or rewritten. */
export function ConfirmDialog({ title, text, action, busy, onConfirm, onClose }: { title: string; text: ReactNode; action: string; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  const { t } = useAi();
  return (
    <AiDialog title={title} text={text} onClose={onClose}>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button type="button" variant="destructive" disabled={busy} onClick={onConfirm}>
          {action}
        </Button>
      </DialogFooter>
    </AiDialog>
  );
}

/** New title of a chat (chat list and chat history). */
export function RenameDialog({ title: current, busy, onSave, onClose }: { title: string; busy: boolean; onSave: (title: string) => void; onClose: () => void }) {
  const { t } = useAi();
  const [title, setTitle] = useState(current);
  return (
    <AiDialog title={t('Rename')} onClose={onClose}>
      <form
        className="flxai-stack"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(title);
        }}
      >
        <Input autoFocus value={title} maxLength={190} aria-label={t('Title')} onChange={(e) => setTitle(e.target.value)} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {t('Save')}
          </Button>
        </DialogFooter>
      </form>
    </AiDialog>
  );
}

/** Short day label for chart axes and tooltips: "2026-11-24" → "24 Kas" (page locale). */
export function dayLabel(d: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  if (!m) return d;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  try {
    return dt.toLocaleDateString(document.documentElement.lang || undefined, { day: 'numeric', month: 'short' });
  } catch {
    return d.slice(5);
  }
}

/** Page lead text: shown as the screen subtitle (under the title), as the classic page head did. */
export function Lead({ text }: { text: string }) {
  usePageHead(undefined, text);
  return null;
}
