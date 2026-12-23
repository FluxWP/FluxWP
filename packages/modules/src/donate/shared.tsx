// Shared pieces of the Donations screen: context, the list filter as the classic URL arguments, icons.
import { createContext, useContext, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import type { FlxDonationListFilter } from '@fluxwp/graphql/types';
import type { Translate, TranslateN } from './i18n';
import { type ScreenBack } from '@fluxwp/ui';
import { Button, SaveBar } from '@fluxwp/ui/reui';
import { Note, StatusBadge, useLeaveGuard, type Tone } from '../parts';

export type Page = 'dashboard' | 'list' | 'detail' | 'donors' | 'donor' | 'subscriptions' | 'types' | 'type' | 'add' | 'partners' | 'settle' | 'partner' | 'orgs' | 'track' | 'item' | 'import' | 'reports' | 'report-edit' | 'settings';
export type Notice = { kind: 'ok' | 'error'; text: string };

export interface Ctx {
  t: Translate;
  tn: TranslateN;
  lang: string;
  told: (n: Notice | null) => void;
  open: (url: string) => void;
}

export const DonateCtx = createContext<Ctx | null>(null);
export const useDonate = (): Ctx => {
  const c = useContext(DonateCtx);
  if (!c) throw new Error('DonateCtx missing');
  return c;
};

const STATUSES = ['completed', 'pending', 'receipt', 'payment', 'failed', 'canceled', 'refunded', 'partially_refunded', 'trash'] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The classic list arguments (s, from, to, status, type, dtype, form, donor_id, ref) → the GraphQL filter.
 * Only set keys are kept, so the variables are the same as the ones PHP preloads
 * (FLXB_Admin::flux_list_filter()).
 */
export function filterFromQuery(q: URLSearchParams): FlxDonationListFilter {
  const f: FlxDonationListFilter = {};
  const s = (q.get('s') ?? '').trim();
  if (s) f.search = s;
  const from = q.get('from') ?? '';
  if (DAY.test(from)) f.from = from;
  const to = q.get('to') ?? '';
  if (DAY.test(to)) f.to = to;
  const st = q.get('status') ?? '';
  if ((STATUSES as readonly string[]).includes(st)) f.status = st.toUpperCase() as FlxDonationListFilter['status'];
  const kind = q.get('type') ?? '';
  if (kind === 'one_time' || kind === 'recurring') f.kind = kind.toUpperCase() as FlxDonationListFilter['kind'];
  const num = (k: string): number | undefined => {
    const v = q.get(k);
    return v !== null && v !== '' && /^\d+$/.test(v) ? Number(v) : undefined;
  };
  const dtype = num('dtype');
  if (dtype !== undefined) f.donationTypeId = dtype;
  const form = num('form');
  if (form !== undefined) f.formId = form;
  const donor = num('donor_id');
  if (donor !== undefined) f.donorId = donor;
  const ref = num('ref');
  if (ref !== undefined) f.referralId = ref;
  return f;
}

/** The GraphQL filter → the classic URL arguments (address bar, bookmarks). */
export function filterToQuery(f: FlxDonationListFilter): URLSearchParams {
  const q = new URLSearchParams();
  if (f.search) q.set('s', f.search);
  if (f.from) q.set('from', f.from);
  if (f.to) q.set('to', f.to);
  if (f.status) q.set('status', f.status.toLowerCase());
  if (f.kind) q.set('type', f.kind.toLowerCase());
  if (f.donationTypeId != null) q.set('dtype', String(f.donationTypeId));
  if (f.formId != null) q.set('form', String(f.formId));
  if (f.donorId != null) q.set('donor_id', String(f.donorId));
  if (f.referralId != null) q.set('ref', String(f.referralId));
  return q;
}

/** Filter variables: an empty filter is left out (same key as the PHP preload). */
export const filterVar = (f: FlxDonationListFilter): FlxDonationListFilter | undefined => (Object.keys(f).length ? f : undefined);

/** Offset cursor of the Flux GraphQL kit (flx_gql_cursor): the page after `offset - 1`. */
export const cursorAt = (offset: number): string | null => (offset > 0 ? btoa('flxo:' + (offset - 1)) : null);

const PATHS: Record<string, string> = {
  heart: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  repeat: 'm17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14m-14 16-4-4 4-4m14-1v1a4 4 0 0 1-4 4H3',
  flag: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  play: 'M6 4v16l14-8z',
  external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3',
  archive: 'M21 8v13H3V8M1 3h22v5H1zM10 12h4',
  undo: 'M3 7v6h6M3 13a9 9 0 1 0 3-7.7L3 8',
  up: 'm18 15-6-6-6 6',
  down: 'm6 9 6 6 6-6',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
};

export function Ico({ name, size = 16 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg className="flxdn-ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name] ?? ''} />
    </svg>
  );
}

/** Screen back button (replaces the header icon): opens `href` through the host. Undefined without a target. */
export function useBackButton(href: string | undefined, label: string): ScreenBack | undefined {
  const { open } = useDonate();
  return href ? { label, href, onClick: () => open(href) } : undefined;
}

/** A link that opens through the host (another Flux screen opens in place) on a plain click. */
export function Go({ href, children, onClick, ...props }: ComponentProps<'a'> & { href: string }) {
  const { open } = useDonate();
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(href);
  };
  return (
    <a {...props} href={href} onClick={click}>
      {children}
    </a>
  );
}

/** The server's status words (ok, pending, failed, receipt, recurring, muted) in the tones of the badges. */
const TONES: Record<string, Tone> = { ok: 'ok', pending: 'warn', failed: 'bad', receipt: 'info', recurring: 'info' };

export function Pill({ tone, title, children }: { tone: string; title?: string | undefined; children: ReactNode }) {
  return (
    <StatusBadge tone={TONES[tone.toLowerCase()]} title={title}>
      {children}
    </StatusBadge>
  );
}

/** `n` is 0–100. */
export function percent(n: number, lang: string, sign = false): string {
  return new Intl.NumberFormat(lang.replace('_', '-'), { style: 'percent', maximumFractionDigits: 0, signDisplay: sign ? 'exceptZero' : 'auto' }).format(n / 100);
}

/** A read that failed, with its retry. */
export function Failed({ retry }: { retry: () => void }) {
  const { t } = useDonate();
  return (
    <Note
      kind="bad"
      action={
        <Button variant="outline" size="sm" type="button" onClick={retry}>
          {t('Try again')}
        </Button>
      }
    >
      {t('The data could not be loaded.')}
    </Note>
  );
}

type Changed = { message?: string | null; warning?: boolean | null; errors?: { message: string }[] | null } | null | undefined;

/** Result of a mutation → the notice; true when it went through. */
export function useTold() {
  const { t, told } = useDonate();
  return (res: Changed): boolean => {
    const err = res?.errors?.[0]?.message;
    if (err || !res?.message) {
      told({ kind: 'error', text: err || t('The action could not be completed.') });
      return false;
    }
    told({ kind: res.warning ? 'error' : 'ok', text: res.message });
    return true;
  };
}

/** Name and value pairs. `html` values are escaped by the server. */
export function Facts({ rows, className }: { rows: { label: string; value?: ReactNode; html?: string }[]; className?: string }) {
  return (
    <dl className={'flxdn-facts' + (className ? ' ' + className : '')}>
      {rows.map((r, i) => (
        <div key={r.label + i}>
          <dt>{r.label}</dt>
          {r.html !== undefined ? <dd dangerouslySetInnerHTML={{ __html: r.html }} /> : <dd>{r.value}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** What a form holds against what was saved last: asks before the page is left. [dirty, call after a save] */
export function useDirty(value: unknown): [boolean, () => void] {
  const now = JSON.stringify(value);
  const [saved, setSaved] = useState(now);
  const dirty = now !== saved;
  useLeaveGuard(dirty);
  return [dirty, () => setSaved(now)];
}

/** The save button at the end of a form. */
export function Save({ label, busy, dirty, children }: { label: string; busy: boolean; dirty: boolean; children?: ReactNode }) {
  const { t } = useDonate();
  return (
    <SaveBar label={label} busy={busy} dirty={dirty} dirtyLabel={t('Unsaved changes')}>
      {children}
    </SaveBar>
  );
}
