import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useOverlay } from '@fluxwp/ui';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '@fluxwp/ui/reui';
import type { Translate } from './i18n';

export type Page = 'templates' | 'send' | 'queue' | 'logs' | 'blocklist' | 'connections' | 'settings' | 'system';

export interface MailCtx {
  t: Translate;
  page: Page;
  go: (page: Page, query?: Record<string, string>) => void;
  toast: (text: string, kind?: 'ok' | 'error') => void;
  adminUrl: string | undefined;
  /** Language tag for numbers and dates. */
  lang: string;
}

/** Is the browser tab visible? Polling stops while it is not. */
export function useVisible(): boolean {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible;
}

/** Offset cursor of flx_gql_paginate. */
export const cursorAt = (offset: number): string | undefined => (offset > 0 ? btoa('flxo:' + (offset - 1)) : undefined);

/** Address of a wp-admin page. */
export const adminHref = (adminUrl: string | undefined, page: string): string => (adminUrl ?? '/wp-admin/') + 'admin.php?page=' + page;

export const MailContext = createContext<MailCtx | null>(null);

export function useMail(): MailCtx {
  const c = useContext(MailContext);
  if (!c) throw new Error('mail context');
  return c;
}

/** A link to another tab: opens in place, and in a new browser tab when asked. */
export function PageLink({ page, slug, query, children }: { page: Page; slug: string; query?: Record<string, string>; children: ReactNode }) {
  const { go, adminUrl } = useMail();
  const qs = new URLSearchParams(query ?? {}).toString();
  return (
    <a
      href={adminHref(adminUrl, slug) + (qs ? '&' + qs : '')}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        go(page, query);
      }}
    >
      {children}
    </a>
  );
}

export function errorText(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return fallback;
}

export function payloadError(errors: ReadonlyArray<{ message: string }> | undefined | null): string | null {
  if (!errors?.length) return null;
  return errors.map((e) => e.message).join(' ');
}

/** Connection, preview and confirmation dialogs open from different controls,
 * so restore focus explicitly when there is no Radix trigger. */
export function MailDialog({ title, className = '', onClose, children }: { title: string; className?: string; onClose: () => void; children: ReactNode }) {
  const trigger = useRef<HTMLElement | null>(null);
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        className={'flxi-wrap flxi-dialog ' + className}
        aria-describedby={undefined}
        onOpenAutoFocus={() => {
          trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(e) => {
          if (trigger.current?.isConnected) {
            e.preventDefault();
            trigger.current.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader className="flxi-dialog__head">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Asks before an action that cannot be taken back quietly. */
export function ConfirmDialog({ title, text, yes, danger = false, busy = false, onYes, onClose }: { title: string; text: string; yes: string; danger?: boolean; busy?: boolean; onYes: () => void; onClose: () => void }) {
  const { t } = useMail();
  return (
    <MailDialog className="flxi-confirm-dialog" title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="flxi-actions">
        <Button variant="outline" type="button" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant={danger ? 'destructive' : 'default'} type="button" disabled={busy} onClick={onYes}>
          {yes}
        </Button>
      </div>
    </MailDialog>
  );
}
