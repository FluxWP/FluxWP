import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Button } from '@fluxwp/ui/reui';
import { Note } from '../parts';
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

/** A list or a page could not be read: the reason and another try. */
export function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useMail();
  return (
    <Note
      kind="bad"
      action={
        <Button type="button" variant="outline" size="sm" onClick={retry}>
          {t('Try again')}
        </Button>
      }
    >
      {errorText(error, t('Something went wrong.'))}
    </Note>
  );
}
