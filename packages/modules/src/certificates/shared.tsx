// Pieces the certificate pages share: the header slot (title, subtitle and buttons sit in the screen header), links
// that open a page of this screen in place, the state labels and the send-to-someone-else dialog.
import { createContext, useContext, useEffect, useId, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Mail, MessageCircle, MessageSquare, type LucideIcon } from 'lucide-react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { Check, confirmDialog } from '@fluxwp/ui';
import { Badge, Button, DropdownMenuItem, Field, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { FlxCertificateSendTo } from '@fluxwp/graphql/operations';
import type { FlxCertificateChannel, FlxCertificateShellQuery } from '@fluxwp/graphql/types';
import { FormDialog, Note, type NoticeText } from '../parts';
import { msg, type Translate } from './i18n';
import { href } from './routing';

export type Notice = NoticeText;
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

type ButtonLook = Pick<ComponentProps<typeof Button>, 'variant' | 'size'>;
type LinkProps = Omit<ComponentProps<'a'>, 'href'> & ButtonLook & { to: string; label?: string };

const inPlace = (go: (path: string) => void, to: string) => (e: MouseEvent) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  go(to);
};

/** Link to a path of this screen: a real address (new tab, copy), opened in place on a plain click. A variant makes it a button. */
export function Link({ to, children, label, variant, size, className, ...rest }: LinkProps) {
  const go = useGo();
  const link = (cls?: string) => (
    <a {...rest} href={href(to)} className={cls} aria-label={label} onClick={inPlace(go, to)}>
      {children}
    </a>
  );
  return variant ? (
    <Button asChild variant={variant} size={size} className={className}>
      {link()}
    </Button>
  ) : (
    link(className)
  );
}

const TONE: Record<string, ComponentProps<typeof Badge>['variant']> = {
  sent: 'success-light',
  active: 'success-light',
  ok: 'success-light',
  queued: 'warning-light',
  processing: 'warning-light',
  warning: 'warning-light',
  failed: 'destructive-light',
  revoked: 'destructive-light',
  error: 'destructive-light',
  info: 'info-light',
};

/** State label (sent, queued, failed, valid, cancelled…). With `asChild` the label is a link. */
export function State({ of, className, ...rest }: { of: string } & Omit<ComponentProps<typeof Badge>, 'variant'>) {
  return <Badge variant={TONE[of] ?? 'secondary'} className={'flxpt-badge' + (className ? ' ' + className : '')} {...rest} />;
}

/** Messages of a payload's errors, joined; '' when there are none. */
export const errText = (errors: ReadonlyArray<{ message: string }> | null | undefined): string => (errors ?? []).map((e) => e.message).join(' ');

/** Cursor of the row before an offset (flx_gql_cursor). */
export const afterOf = (offset: number) => (offset > 0 ? btoa('flxo:' + (offset - 1)) : null);

/** The day of a short date and time, in the site's own format: "Dec 23, 2026 01:27" => "Dec 23, 2026". */
export const dayOf = (short: string | null | undefined) => (short ?? '').replace(/,?\s+\d{1,2}[:.]\d{2}.*$/, '');

/** Rows per page of the lists: a GraphQL page is at most 50. */
export const PER_PAGE = [10, 20, 50];

export const SlotCtx = createContext<HTMLElement | null>(null);
export const HeadCtx = createContext<(h: Head) => void>(() => undefined);

/** Buttons in the screen header. */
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
const CHANNEL_ICONS: Record<string, LucideIcon> = { email: Mail, sms: MessageSquare, whatsapp: MessageCircle };

/** Sign of a channel; with `label` it stands for the name itself. */
export function ChannelIcon({ of, label }: { of: string; label?: string }) {
  const Icon = CHANNEL_ICONS[of.toLowerCase()] ?? MessageCircle;
  return <Icon size={16} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />;
}

export function MenuAction({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: string }) {
  return (
    <DropdownMenuItem variant={danger ? 'destructive' : 'default'} onSelect={onClick}>
      {children}
    </DropdownMenuItem>
  );
}

/** Menu item with an address: a file or page of its own (new tab), or with `to` a path of this screen. */
export function MenuLink({ children, ...at }: { children: string } & ({ href: string } | { to: string })) {
  const go = useGo();
  return (
    <DropdownMenuItem asChild>
      {'to' in at ? (
        <a href={href(at.to)} onClick={inPlace(go, at.to)}>
          {children}
        </a>
      ) : (
        <a href={at.href} target="_blank" rel="noreferrer">
          {children}
        </a>
      )}
    </DropdownMenuItem>
  );
}

export function Forward({ t, id, providers, onClose, onNotice }: { t: Translate; id: number; providers: Provider[]; onClose: () => void; onNotice: (n: Notice) => void }) {
  const sendTo = useFlxMutation(FlxCertificateSendTo);
  const [channel, setChannel] = useState<FlxCertificateChannel>('WHATSAPP');
  const [provider, setProvider] = useState('0');
  const [save, setSave] = useState(true);
  const [error, setError] = useState('');
  const form = useId();
  return (
    <FormDialog
      title={t('Send to someone else…')}
      size="md"
      onClose={onClose}
      footer={
        <Button type="submit" form={form} disabled={sendTo.isPending}>
          {t('Send')}
        </Button>
      }
    >
      <form
        id={form}
        className="flxpt-stack"
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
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
                provider: Number(provider) || undefined,
                save,
              },
            })
            .then((res) => {
              const errs = res.flxCertificateSendTo?.errors ?? [];
              const bad = res.flxCertificateSendTo?.results?.find((r) => !r.ok);
              if (errs.length || bad) setError(errText(errs) || bad?.message || t('Something went wrong.'));
              else {
                onNotice({ kind: 'ok', text: t('Queued.') });
                onClose();
              }
            })
            .catch((err: unknown) => setError(err instanceof Error ? err.message : t('Something went wrong.')));
        }}
      >
        <Field label={t('Channel')}>
          <SelectField
            value={channel}
            onValueChange={(value) => {
              setChannel(value as FlxCertificateChannel);
              setProvider('0');
            }}
          >
            <SelectOption value="WHATSAPP">WhatsApp</SelectOption>
            <SelectOption value="SMS">SMS</SelectOption>
            <SelectOption value="EMAIL">{t('E-mail')}</SelectOption>
          </SelectField>
        </Field>
        <Field label={t('Recipient')} required>
          <Input name="to" required />
        </Field>
        <Field label={t('Full name')}>
          <Input name="name" />
        </Field>
        {channel === 'EMAIL' && (
          <Field label={t('Email subject')}>
            <Input name="subject" />
          </Field>
        )}
        <Field label={t('Note')}>
          <Textarea name="body" rows={3} />
        </Field>
        <Field label={t('Provider')}>
          <SelectField value={provider} onValueChange={setProvider}>
            <SelectOption value="0">{t('Default')}</SelectOption>
            {providers
              .filter((p) => p.channel === channel && p.id)
              .map((p) => (
                <SelectOption key={p.channel + p.id} value={p.id}>
                  {p.name}
                </SelectOption>
              ))}
          </SelectField>
        </Field>
        <Check checked={save} onChange={setSave}>
          {t('Remember in the directory')}
        </Check>
        {error ? <Note kind="bad">{error}</Note> : null}
      </form>
    </FormDialog>
  );
}

/** The first load failed: what happened and a way to try again. */
export function LoadError({ t, error, onRetry }: { t: Translate; error: Error; onRetry: () => void }) {
  return (
    <Note
      kind="bad"
      action={
        <Button variant="outline" size="sm" type="button" onClick={onRetry}>
          {t('Try again')}
        </Button>
      }
    >
      {error.message || t('Something went wrong.')}
    </Note>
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
