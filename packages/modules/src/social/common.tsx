// Shared pieces of the Social Media screen: context, helpers, small components.
import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import { Badge, type BadgeProps } from '@fluxwp/ui/reui';
import type {
  FlxSocialAccountRowFragment,
  FlxSocialBootQuery,
  FlxSocialMediaRowFragment,
  FlxSocialPostRowFragment,
  FlxSocialPostStatus,
  FlxSocialTargetRowFragment,
  FlxSocialTargetStatus,
} from '@fluxwp/graphql/types';
import type { Translate } from './i18n';

export type Boot = FlxSocialBootQuery;
export type Account = FlxSocialAccountRowFragment;
export type Post = FlxSocialPostRowFragment;
export type Target = FlxSocialTargetRowFragment;
export type Media = FlxSocialMediaRowFragment;
export type Network = Boot['flxSocialConfig']['networks'][number];
export type Page = 'dashboard' | 'posts' | 'approvals' | 'calendar' | 'accounts' | 'settings';
export type Query = Record<string, string>;

export interface Ctx {
  t: Translate;
  boot: Boot;
  accounts: Account[];
  net: (id: string) => Network | undefined;
  go: (page: Page, query?: Query) => void;
  edit: (post: Post | null, preset?: { scheduledAt?: number }) => void;
  detail: (post: Post) => void;
  toast: (text: string, kind?: 'ok' | 'error') => void;
  confirm: (o: { title: string; text: string; action: string; danger?: boolean; extra?: ReactNode; run: () => void }) => void;
  reloadBoot: () => void;
  refreshPosts: () => void;
  locale: string;
  fmt: (ts: number, style?: 'date' | 'time' | 'datetime' | 'day') => string;
  inputToTs: (v: string) => number;
  tsToInput: (ts: number) => string;
  openUrl: (url: string) => void;
  appMode: boolean;
  /** Header slot for page controls (portal target), null until mounted. */
  topSlot: HTMLElement | null;
}

export const SocialCtx = createContext<Ctx | null>(null);
export function useSocial(): Ctx {
  const c = useContext(SocialCtx);
  if (!c) throw new Error('SocialCtx missing');
  return c;
}

export const STATUS_KEYS: Record<FlxSocialPostStatus, string> = {
  DRAFT: 'Draft',
  PENDING: 'Awaiting approval',
  SCHEDULED: 'Scheduled',
  PUBLISHING: 'Publishing',
  PUBLISHED: 'Published',
  PARTIAL: 'Partially published',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
};

export const TARGET_KEYS: Record<FlxSocialTargetStatus, string> = {
  DRAFT: 'Draft',
  SCHEDULED: 'Scheduled',
  PROCESSING: 'Sending',
  PUBLISHED: 'Published',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
  DELETED: 'Deleted from network',
};

const TONES: Record<string, BadgeProps['variant']> = {
  PUBLISHED: 'success-light',
  SCHEDULED: 'primary-light',
  PUBLISHING: 'primary-light',
  PENDING: 'warning-light',
  PARTIAL: 'warning-light',
  FAILED: 'destructive-light',
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <Badge variant={TONES[status] ?? 'secondary'} radius="full" className="flxsm-st">
      {label}
    </Badge>
  );
}

/** Colour of a network, from the server's network list. */
export const netStyle = (color: string | undefined): CSSProperties => (color ? ({ '--flxsm-net': color } as CSSProperties) : {});

/** White is hard to read on a light network colour (WhatsApp): those get dark ink. */
function isLight(hex: string | undefined): boolean {
  const m = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex ?? '');
  if (!m) return false;
  const [r = 0, g = 0, b = 0] = m.slice(1).map((x) => {
    const c = parseInt(x, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) < 3;
}

/** Network mark: a round chip in the brand colour with the first letter. `plain`: the name stands next to it. */
export function NetDot({ provider, size = 22, plain }: { provider: string; size?: number; plain?: boolean }) {
  const { net } = useSocial();
  const n = net(provider);
  const label = n?.label ?? provider;
  return (
    <span
      className={'flxsm-net' + (isLight(n?.color) ? ' is-light' : '')}
      title={label}
      {...(plain ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
      style={{ ...netStyle(n?.color), width: size, height: size, fontSize: Math.round(size * 0.5) }}
    >
      {label.slice(0, 1)}
    </span>
  );
}

export function Avatar({ src, name, size = 32 }: { src: string; name: string; size?: number }) {
  return src ? (
    <img className="flxsm-av" src={src} alt="" width={size} height={size} loading="lazy" />
  ) : (
    <span className="flxsm-av is-letter" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function errorText(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

/** First payload error message, if any. */
export function payloadError(errors: ReadonlyArray<{ message: string }> | undefined | null): string | null {
  return errors && errors.length ? errors.map((e) => e.message).join(' ') : null;
}

export const num = (n: number, locale: string) => new Intl.NumberFormat(locale).format(n);

export function excerpt(p: Post, t: Translate): string {
  return p.title || p.content.replace(/\s+/g, ' ').trim().slice(0, 140) || t('(no text)');
}

/** Time a post is shown at: published, scheduled or created. */
export function postTime(p: Post): number {
  return p.publishedAt?.timestamp || p.scheduledAt?.timestamp || p.created?.timestamp || 0;
}

export const isOpen = (s: FlxSocialTargetStatus) => s === 'DRAFT' || s === 'SCHEDULED' || s === 'FAILED' || s === 'CANCELLED';
