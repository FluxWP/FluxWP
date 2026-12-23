import { createContext, useContext, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Button } from '@fluxwp/ui/reui';
import { Note, type Tone } from '../parts';
import type { Translate } from './i18n';

export type Page = 'dashboard' | 'forms' | 'responses' | 'settings' | 'create' | 'payments' | 'automations' | 'system' | 'addons';

/** React pages. "create" (the builder) also needs the block editor, which only its wp-admin page loads. */
export const REACT_PAGES: Page[] = ['dashboard', 'forms', 'responses', 'settings', 'create', 'payments', 'automations', 'system', 'addons'];

/** The builder's wp-admin page (Forms › New form; &form=N edits). */
export const BUILDER_SLUG = 'Emsfb_create';

/** Pages only some users or setups have: shown when PHP lists them (mount option data.tabs). */
export const MENU_PAGES: Page[] = ['create', 'payments', 'automations', 'system', 'addons'];

export interface RouteOpts {
  form?: number;
  entry?: number;
  /** Automation: id, -1 for a new one. */
  flow?: number;
  /** Automations: "runs" for the run log. */
  tab?: string;
}

export interface Route {
  page: Page;
  form: number;
  entry: number;
  flow: number;
  tab: string;
}

export interface FormsCtx {
  t: Translate;
  wp: boolean;
  go: (page: Page, opts?: RouteOpts) => void;
  toast: (text: string, kind?: 'ok' | 'error') => void;
  num: (n: number) => string;
}

export const FormsContext = createContext<FormsCtx | null>(null);

export function useForms(): FormsCtx {
  const c = useContext(FormsContext);
  if (!c) throw new Error('forms context');
  return c;
}

export function errorText(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return fallback;
}

export function payloadError(errors: ReadonlyArray<{ message: string }> | undefined | null): string | null {
  if (!errors?.length) return null;
  return errors.map((e) => e.message).join(' ');
}

export function typeLabel(type: string, t: Translate): string {
  const map: Record<string, string> = {
    form: t('Form'),
    survey: t('Survey'),
    subscribe: t('Subscribe'),
    payment: t('Payment'),
    register: t('Register'),
    login: t('Login'),
    smart: t('Smart form'),
  };
  return map[type] ?? type;
}

/** Copies text and says so; without clipboard access it shows the text. */
export async function copyText(text: string, toast: FormsCtx['toast'], t: Translate): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(t('Copied.'));
  } catch {
    toast(text);
  }
}

/** The page could not be read. */
export function FormsError({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = useForms();
  return (
    <Note
      kind="bad"
      action={
        retry ? (
          <Button type="button" variant="outline" size="sm" onClick={retry}>
            {t('Try again')}
          </Button>
        ) : undefined
      }
    >
      {errorText(error, t('Something went wrong.'))}
    </Note>
  );
}

/** Tone of a state the server names (is-ok, pending, failed…). */
export function toneOf(tone?: string | null): Tone | undefined {
  switch (tone?.replace(/^is-/, '')) {
    case 'ok': return 'ok';
    case 'warning':
    case 'pending': return 'warn';
    case 'failed':
    case 'error': return 'bad';
    case 'info': return 'info';
    default: return undefined;
  }
}

/** A plain click on a link of this screen; a new tab still gets the address. */
export function follow(open: () => void) {
  return (e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; preventDefault: () => void }) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    open();
  };
}

/** Rows of a list that grows with "Load more": the first page replaces them, a later one is added. */
export function useGrowing<R extends { databaseId: number }>(nodes: readonly R[] | undefined, readAt: number, more: boolean): [R[], Dispatch<SetStateAction<R[]>>] {
  const [rows, setRows] = useState<R[]>([]);
  useEffect(() => {
    if (!nodes) return;
    setRows((shown) => {
      const seen = new Set<number>();
      return (more ? [...shown, ...nodes] : [...nodes]).filter((r) => (seen.has(r.databaseId) ? false : (seen.add(r.databaseId), true)));
    });
  }, [readAt]); // eslint-disable-line react-hooks/exhaustive-deps
  return [rows, setRows];
}
