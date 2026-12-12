import { cloneElement, createContext, isValidElement, useContext, useId, useState, type ReactNode } from 'react';
import { Alert, AlertDescription, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label, NativeSelect, Textarea } from '@fluxwp/ui/reui';
import type { Translate } from './i18n';

export type Page = 'dashboard' | 'forms' | 'responses' | 'settings' | 'create' | 'payments' | 'automations' | 'system' | 'addons';

/** React pages. "create" (the builder) also needs the block editor, which only its wp-admin page loads. */
export const REACT_PAGES: Page[] = ['dashboard', 'forms', 'responses', 'settings', 'create', 'payments', 'automations', 'system', 'addons'];

/** The builder's wp-admin page (Forms › New form; &form=N edits). */
export const BUILDER_SLUG = 'Emsfb_create';

/** Pages only some users or setups have: shown when PHP lists them (#flxf-islands data-tabs). */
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

/** A labelled form row. */
export function Field({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  const id = useId();
  const control = isValidElement<{ id?: string }>(children) && (children.type === Input || children.type === Textarea || children.type === NativeSelect);
  return (
    <div className="flxfrm-field">
      {control ? <Label className="flxfrm-field__label" htmlFor={id}>{label}</Label> : <span className="flxfrm-field__label">{label}</span>}
      {control ? cloneElement(children, { id }) : children}
      {note ? <span className="flxfrm-muted">{note}</span> : null}
    </div>
  );
}

/** Copies text and says so. */
export async function copyText(text: string, toast: FormsCtx['toast'], t: Translate): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(t('Copied.'));
  } catch {
    toast(text);
  }
}

export function FormsError({ children }: { children: ReactNode }) {
  return (
    <Alert variant="destructive">
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

export function toneVariant(tone?: string | null) {
  switch (tone?.replace(/^is-/, '')) {
    case 'ok': return 'success-light';
    case 'warning':
    case 'pending': return 'warning-light';
    case 'failed':
    case 'error': return 'destructive-light';
    case 'info': return 'info-light';
    default: return 'secondary';
  }
}

interface FormsDialogProps {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}

export function FormsDialog({ title, description, onClose, children }: FormsDialogProps) {
  // Actions can originate from several different rows, without a single DialogTrigger.
  const [trigger] = useState(() => document.activeElement);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          if (trigger instanceof HTMLElement && trigger.isConnected) {
            event.preventDefault();
            trigger.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>{children}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDelete({ title, description, onClose, onConfirm }: Omit<FormsDialogProps, 'children'> & { onConfirm: () => void }) {
  const { t } = useForms();
  return (
    <FormsDialog title={title} description={description} onClose={onClose}>
      <Button type="button" variant="outline" onClick={onClose}>{t('Cancel')}</Button>
      <Button type="button" variant="destructive" onClick={() => { onClose(); onConfirm(); }}>{title}</Button>
    </FormsDialog>
  );
}
