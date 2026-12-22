// Payment screens: what every tab uses besides the shared parts (../parts).
import type { ReactNode } from 'react';
import { Button } from '@fluxwp/ui/reui';
import { Note } from '../parts';
import type { Translate } from './i18n';

export function msg(error: unknown, t: Translate) {
  return error instanceof Error && error.message ? error.message : t('The action could not be completed.');
}

/** First errors of a mutation payload as one line, or '' when it went through. */
export function payloadError(p: { errors: ReadonlyArray<{ message: string }> } | null | undefined, t: Translate): string {
  if (p && !p.errors.length) return '';
  return p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.');
}

export function Failed({ error, t }: { error: unknown; t: Translate }) {
  return <Note kind="bad">{msg(error, t)}</Note>;
}

/** Cancel and save of an editor; the save button submits the form it names. */
export function EditorButtons({ t, form, busy, onClose }: { t: Translate; form: string; busy: boolean; onClose: () => void }) {
  return (
    <>
      <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
        {t('Cancel')}
      </Button>
      <Button type="submit" form={form} disabled={busy}>
        {busy ? t('Saving…') : t('Save')}
      </Button>
    </>
  );
}

/** Money as the server wrote it, end-aligned with even digits. */
export function Amount({ tone, children }: { tone?: 'in' | 'out' | undefined; children: ReactNode }) {
  return <strong className={'flxpt-amount' + (tone ? ' is-' + tone : '')}>{children}</strong>;
}

/** The server sends moves, matches and receipts in pages of this size. */
export const PAGE_SIZE = 30;
