// Pieces the certificate pages share: the header slot (title, subtitle and buttons sit in the screen header, as the
// classic flxs_admin_header printed them), the send-to-someone-else dialog and the small modal.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { confirmDialog } from '@fluxwp/ui';
import { FlxCertificateSendTo } from '@fluxwp/graphql/operations';
import type { FlxCertificateChannel, FlxCertificateShellQuery } from '@fluxwp/graphql/types';
import { msg, type Translate } from './i18n';
import { href } from './routing';

export type Notice = { kind: 'ok' | 'err'; text: string };
export interface Head {
  title?: string;
  sub?: string;
}
export type Provider = { channel: FlxCertificateChannel; id: number; name: string };

/** Pages of the viewer and the neighbouring packages' addresses. */
export type Shell = FlxCertificateShellQuery['flxCertificateShell'];
export const ShellCtx = createContext<Shell | null>(null);
export const useShell = () => useContext(ShellCtx);

/** Opens a path of this screen in place (routing.ts); the notice is shown on the page it leads to. */
export const GoCtx = createContext<(path: string, notice?: Notice) => void>(() => undefined);
export const useGo = () => useContext(GoCtx);

/** Link to a path of this screen: a real address (new tab, copy), opened in place on a plain click. */
export function Link({ to, className, children, label }: { to: string; className?: string; children: ReactNode; label?: string }) {
  const go = useGo();
  return (
    <a
      href={href(to)}
      className={className}
      aria-label={label}
      onClick={(e: MouseEvent) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        go(to);
      }}
    >
      {children}
    </a>
  );
}

/** Messages of a payload's errors, joined; '' when there are none. */
export const errText = (errors: ReadonlyArray<{ message: string }> | null | undefined): string => (errors ?? []).map((e) => e.message).join(' ');

/** Cursor of the row before an offset (flx_gql_cursor). */
export const afterOf = (offset: number) => (offset > 0 ? btoa('flxo:' + (offset - 1)) : null);

/** Rows per page of the lists: a GraphQL page is at most 50. */
export const PER_PAGE = [10, 20, 50];

export const SlotCtx = createContext<HTMLElement | null>(null);
export const HeadCtx = createContext<(h: Head) => void>(() => undefined);

/** Buttons in the screen header (classic .flxs-head__actions). */
export function HeadActions({ children }: { children: ReactNode }) {
  const el = useContext(SlotCtx);
  return el ? createPortal(children, el) : null;
}

/** Sets the header title and subtitle while the page is open. */
export function useHead(title: string | undefined, sub?: string) {
  const set = useContext(HeadCtx);
  useEffect(() => {
    set({ title, sub });
  }, [set, title, sub]);
}

export function admin(base: string | undefined, query: string): string {
  const root = (base || '').replace(/\/?$/, '/');
  return root + 'admin.php?' + query;
}

/** Turkish numbers as the classic screen wrote them: +90 532 123 45 67. */
export function normPhone(v: string): string {
  const raw = String(v || '').trim();
  let d = raw.replace(/\D/g, '');
  if (!d) return '';
  const intl = raw[0] === '+' || d.indexOf('00') === 0;
  if (intl) d = d.replace(/^0+/, '');
  else if (d[0] === '0') d = '0' + d.replace(/^0+/, '');
  if (d.indexOf('900') === 0 && d.length === 13) d = '90' + d.slice(3);
  if (!intl) {
    if (d.length === 11 && d[0] === '0') d = '90' + d.slice(1);
    else if (d.length === 10 && d[0] !== '0') d = '90' + d;
  }
  d = d.replace(/^0+/, '');
  return d.length >= 10 && d.length <= 15 ? d : '';
}
export function fmtPhone(d: string): string {
  if (d.length === 12 && d.indexOf('90') === 0) return '+90 ' + d.slice(2, 5) + ' ' + d.slice(5, 8) + ' ' + d.slice(8, 10) + ' ' + d.slice(10);
  return '+' + d;
}
export const validEmail = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/.test(String(v || '').trim());

/** flx-brand's dialog (no native confirm in wp-admin); the browser's one only outside it. */
export const ask = confirmDialog;

export const CHANNEL_NAME: Record<FlxCertificateChannel, string> = { EMAIL: msg('E-mail'), SMS: msg('SMS'), WHATSAPP: msg('WhatsApp') };
export const CHANNEL_ICON: Record<string, string> = { email: 'dashicons-email-alt', sms: 'dashicons-smartphone', whatsapp: 'dashicons-whatsapp' };

export function Modal({ t, title, wide, onClose, children }: { t: Translate; title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // Keyboard: focus starts inside, Escape closes, and the control that opened the dialog gets the focus back.
  useEffect(() => {
    const before = document.activeElement;
    if (!box.current?.contains(before)) box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);
  return (
    <div className={'flxs-modal' + (wide ? ' is-wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
      <div ref={box} tabIndex={-1}>
        <strong>{title}</strong>
        {children}
        <button type="button" className="button" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </div>
  );
}

/**
 * The "Actions" menu of a table row. The open list is fixed to the window, so the table does not clip it: under the
 * button, or above it when there is no room. It closes on a choice, on a click elsewhere with Escape, and when its
 * button is scrolled out of the window.
 */
export function Menu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDetailsElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return undefined;
    const button = box.current?.querySelector('summary');
    const place = () => {
      const el = list.current;
      // On phones the panel shows the list as a sheet at the bottom of the window (flx-admin admin.css).
      if (!el || !button || window.matchMedia('(max-width:782px)').matches) return;
      const at = button.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      if (at.bottom < 0 || at.top > height) {
        setOpen(false);
        return;
      }
      const below = at.bottom + 4;
      const above = at.top - el.offsetHeight - 4;
      const top = below + el.offsetHeight <= height - 8 ? below : above > 8 ? above : Math.max(8, height - el.offsetHeight - 8);
      // An ancestor with a transform moves the origin of fixed boxes; measure it instead of assuming 0,0.
      el.style.left = el.style.top = '0px';
      const origin = el.getBoundingClientRect();
      el.style.left = Math.max(8, Math.min(at.right - el.offsetWidth, width - el.offsetWidth - 8)) - origin.left + 'px';
      el.style.top = top - origin.top + 'px';
    };
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button?.focus();
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <details ref={box} className="flxs-menu" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="button button-small">{label}</summary>
      <div
        ref={list}
        className="flxs-menu__list is-fixed"
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest('a,button')) setOpen(false);
        }}
      >
        {children}
      </div>
    </details>
  );
}

export function Forward({ t, id, providers, onClose, onNotice }: { t: Translate; id: number; providers: Provider[]; onClose: () => void; onNotice: (n: Notice) => void }) {
  const sendTo = useFlxMutation(FlxCertificateSendTo);
  const [channel, setChannel] = useState<FlxCertificateChannel>('WHATSAPP');
  return (
    <Modal t={t} title={t('Send to someone else…')} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          void sendTo
            .mutateAsync({
              input: {
                id,
                channel,
                to: String(fd.get('to') || ''),
                name: String(fd.get('name') || ''),
                subject: String(fd.get('subject') || '') || undefined,
                body: String(fd.get('body') || '') || undefined,
                provider: Number(fd.get('provider') || 0) || undefined,
                save: fd.get('save') === 'on',
              },
            })
            .then((res) => {
              const errs = res.flxCertificateSendTo?.errors ?? [];
              const bad = res.flxCertificateSendTo?.results?.find((r) => !r.ok);
              if (errs.length || bad) onNotice({ kind: 'err', text: errs.map((er) => er.message).join(' ') || bad?.message || '' });
              else {
                onNotice({ kind: 'ok', text: t('Queued.') });
                onClose();
              }
            });
        }}
      >
        <select value={channel} onChange={(e) => setChannel(e.target.value as FlxCertificateChannel)}>
          <option value="WHATSAPP">WhatsApp</option>
          <option value="SMS">SMS</option>
          <option value="EMAIL">{t('E-mail')}</option>
        </select>
        <label className="flxs-field">
          {t('Recipient')}
          <input name="to" required />
        </label>
        <label className="flxs-field">
          {t('Full name')}
          <input name="name" />
        </label>
        {channel === 'EMAIL' && (
          <label className="flxs-field">
            {t('E-mail')}
            <input name="subject" />
          </label>
        )}
        <label className="flxs-field">
          {t('Note')}
          <textarea name="body" rows={3} />
        </label>
        <select name="provider">
          <option value="0">{t('Default')}</option>
          {providers
            .filter((p) => p.channel === channel && p.id)
            .map((p) => (
              <option key={p.channel + p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
        <label>
          <input type="checkbox" name="save" defaultChecked /> {t('Remember in the directory')}
        </label>
        <button className="button button-primary" type="submit">
          {t('Send')}
        </button>
      </form>
    </Modal>
  );
}

/** The first load failed: what happened and a way to try again. */
export function LoadError({ t, error, onRetry }: { t: Translate; error: Error; onRetry: () => void }) {
  return (
    <p className="flxs-notice is-error" role="alert">
      {error.message || t('Something went wrong.')}{' '}
      <button type="button" className="button button-small" onClick={onRetry}>
        {t('Try again')}
      </button>
    </p>
  );
}

/**
 * Forms copy the answer into their own state once, so they wait for a current one: a cached answer from before
 * a save would put the old values back. True from the first current answer on.
 */
export function useCurrent(q: { data: unknown; isFetching: boolean; isStale: boolean; isError: boolean }): boolean {
  const seen = useRef(false);
  if (q.data && !q.isError && !(q.isFetching && q.isStale)) seen.current = true;
  return seen.current;
}

/** The value once it has stood still for a moment. */
export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** Placeholder lines while the first answer is on its way. */
export function Skeleton({ t, rows = 5 }: { t: Translate; rows?: number }) {
  return (
    <div className="flxs-card flxs-skel" role="status" aria-label={t('Loading…')}>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} style={{ width: 90 - ((i * 17) % 45) + '%' }} />
      ))}
    </div>
  );
}

/** Help text with `code` and **strong** parts, so that a sentence stays one text to translate. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) => {
        if (part.length > 2 && part.startsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
        if (part.length > 4 && part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
        return part;
      })}
    </>
  );
}
