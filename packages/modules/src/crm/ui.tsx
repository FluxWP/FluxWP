// Flux CRM screen: shared context (texts, vocabulary, notices, routing) and small building blocks.
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BadgeCheck,
  ChartLine,
  Check,
  CircleAlert,
  ClipboardList,
  Clock,
  Coins,
  Heart,
  Layers,
  Link2,
  ListFilter,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  ShoppingBag,
  StickyNote,
  Tag,
  Trash2,
  TrendingUp,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Badge, Card, Progress } from '@fluxwp/ui/reui';
import type { FlxCrmShellQuery } from '@fluxwp/graphql/types';
import { EmptyBox, Note, StatusBadge, type NoticeText, type Tone } from '../parts';
import { sectionNavigator, type SectionNavigator } from '../sectionNavigation';
import type { Translate } from './i18n';

export type Shell = FlxCrmShellQuery;
export type Notice = NoticeText | null;
export type ErrorLike = { message: string; field?: string | null };

export interface Crm {
  t: Translate;
  tn: (single: string, plural: string, n: number, ...args: (string | number)[]) => string;
  lang: string;
  shell: Shell;
  can: boolean;
  tell: (kind: 'ok' | 'bad', text: string) => void;
  fail: (e: unknown) => void;
  /** Reload vocabulary, tags and saved segments. */
  reloadShell: () => void;
  /** Money in the site currency, short (12.4K). */
  short: (n: number) => string;
  num: (n: number) => string;
  /** A share given in percent: 33 → "33%", "%33", "33 %". */
  percent: (n: number, sign?: boolean) => string;
  adminUrl?: string;
  /** Page title and lead go to the shared screen header (classic layout: title, lead, buttons, then tabs). */
  setHead: (h: { title: string; lead?: string; back?: { to: string; label: string } }) => void;
  /** Header button slot; Head portals its actions here. */
  actionsEl: HTMLElement | null;
}

export const CrmCtx = createContext<Crm | null>(null);
export function useCrm(): Crm {
  const c = useContext(CrmCtx);
  if (!c) throw new Error('CrmCtx missing');
  return c;
}

/** Messages of a mutation payload's errors, joined; '' when there are none. */
export const errText = (errors: ReadonlyArray<ErrorLike> | null | undefined): string => (errors ?? []).map((e) => e.message).join(' ');

/* ---- Hash routing: #/contacts?role=donor, #/contact/12, #/segments/5 ---- */
export interface Route {
  name: string;
  id: string;
  q: URLSearchParams;
}
const parse = (hash: string, start: string): Route => {
  const raw = (hash.replace(/^#\/?/, '') || start).replace(/^\/+/, '');
  const [path = '', query = ''] = raw.split('?');
  const [name = '', id = ''] = path.split('/');
  return { name: name || start, id, q: new URLSearchParams(query) };
};

const parentTab = (name: string) => name === 'contact' || name === 'duplicates' ? 'contacts' : name === 'event' ? 'events' : name;
export const crmPage = (name: string) => name === 'overview' ? 'flx-crm' : 'flx-crm-' + parentTab(name);

// WordPress owns the menu address, CRM owns its child path and filters. PHP has already
// translated direct record links (?id=…, ?action=new, …) to a safe start path.
function wpRoute(source: URL, start?: string): string | null {
  const url = new URL(source);
  const page = url.searchParams.get('page');
  const legacy = page === 'flx-crm-contacts' ? ['id', 'view', 'action'] : page === 'flx-crm-events' ? ['id', 'add', 'view', 'sub', 'send', 'ch', 'st', 'edit', 'tab'] : [];
  if (start && [...url.searchParams.keys()].some((k) => k !== 'page')) {
    if (![...url.searchParams].every(([k, v]) => k === 'page' || (legacy.includes(k) && (k !== 'action' || v === 'new')))) return null;
    url.search = '';
    if (!url.hash) url.hash = href(start);
  }
  if (url.hash) {
    const { name } = parse(url.hash, '');
    if (!['overview', 'contacts', 'contact', 'duplicates', 'segments', 'events', 'event', 'journeys', 'settings'].includes(name)) return null;
    url.searchParams.set('page', crmPage(name));
    if (url.hash === href(parentTab(name))) url.hash = '';
  }
  return url.href;
}

export function useRoute(start: string, mode?: 'app' | 'wp', actionsEl?: HTMLElement | null): [Route, (to: string) => void] {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash, start));
  const path = useRef(route.name + '/' + route.id);
  const nav = useRef<SectionNavigator | null | undefined>(undefined);
  useLayoutEffect(() => {
    const show = (hash: string, initial: string, scroll: boolean) => {
      const next = parse(hash, initial);
      const nextPath = next.name + '/' + next.id;
      if (scroll && nextPath !== path.current) window.scrollTo?.({ top: 0 });
      path.current = nextPath;
      setRoute(next);
    };
    const screens = mode === 'wp' && sectionNavigator();
    const el = actionsEl?.closest<HTMLElement>('.flx-screen');
    if (el && screens) {
      nav.current = screens;
      const unbind = screens.bindSections(el, { resolve: (url, initial) => wpRoute(url, initial ? start : undefined), show });
      return () => { nav.current = null; unbind(); };
    }
    nav.current = undefined;
    const on = () => show(window.location.hash, start, false);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [start, mode, actionsEl]);
  const go = useCallback((to: string) => {
    const hash = href(to.replace(/^#?\/?/, ''));
    if (nav.current === null || nav.current?.go(hash)) return;
    const next = parse(hash, '');
    window.location.hash = hash;
    if (next.name + '/' + next.id !== path.current) window.scrollTo?.({ top: 0 });
  }, []);
  return [route, go];
}
export const href = (to: string) => '#/' + to;

/** Icons of the timeline entries, by the names the server sends (flxcrm_icon). */
const ICONS: Record<string, LucideIcon> = {
  alert: CircleAlert, arrow: ArrowRight, badge: BadgeCheck, bag: ShoppingBag, chart: ChartLine, check: Check, clock: Clock, coins: Coins,
  edit: Pencil, filter: ListFilter, form: ClipboardList, heart: Heart, layers: Layers, link: Link2, mail: Mail, message: MessageCircle,
  note: StickyNote, phone: Phone, pin: MapPin, plus: Plus, send: Send, shield: ShieldCheck, tag: Tag, trash: Trash2, trend: TrendingUp,
  user: User, users: Users, whatsapp: MessageCircle,
};

/** Picture of one timeline entry; its colour says what kind of entry it is. */
export function EventIcon({ icon, type }: { icon: string; type: string }) {
  const Icon = ICONS[icon] ?? StickyNote;
  return (
    <span className={'flxcrm-ico is-' + type}>
      <Icon size={15} aria-hidden="true" />
    </span>
  );
}

export function Money({ value, strike }: { value: { formatted: string }; strike?: boolean }) {
  return <strong className={'flxpt-amount' + (strike ? ' flxcrm-strike' : '')}>{value.formatted}</strong>;
}

/** A name with a colour of its own (roles, tags): the colour is data, so it comes in as a variable. */
export function ColorBadge({ color, tag, children }: { color?: string | null | undefined; tag?: boolean; children: ReactNode }) {
  return (
    <Badge variant="outline" className={'flxcrm-badge' + (tag ? ' is-tag' : '')} style={{ ['--badge' as string]: color || 'var(--flux-text-muted)' }}>
      {children}
    </Badge>
  );
}

export function RoleBadges({ keys }: { keys: ReadonlyArray<string> }) {
  const { shell } = useCrm();
  return (
    <span className="flxcrm-badges">
      {keys.map((k) => {
        const r = shell.flxCrmMeta.roles.find((x) => x.key === k);
        return (
          <ColorBadge key={k} color={r?.color}>
            {r?.label ?? k}
          </ColorBadge>
        );
      })}
    </span>
  );
}

/** Tone names the server sends ("ok", "is-warn", "") to the shared ones. */
export function toneOf(tone?: string | null): Tone | undefined {
  const key = tone?.trim().replace(/^is-/, '');
  return key === 'ok' || key === 'info' || key === 'warn' || key === 'bad' ? key : undefined;
}

export function SegmentBadge({ segment, label }: { segment: string | null; label: string | null }) {
  const { shell } = useCrm();
  if (!segment || !label) return null;
  return <StatusBadge tone={toneOf(shell.flxCrmMeta.rfm.find((r) => r.key === segment)?.tone)}>{label}</StatusBadge>;
}

export function ChurnMeter({ churn, paid, risk }: { churn: number; paid: boolean; risk: boolean }) {
  const { t, percent } = useCrm();
  if (!paid) return <span className="flxpt-muted">—</span>;
  return (
    <span className="flxcrm-churn">
      <Progress value={churn} tone={risk ? 'danger' : churn >= 50 ? 'warning' : 'success'} aria-label={t('Churn risk')} />
      <small>{percent(churn)}</small>
    </span>
  );
}

/** Title, lead, buttons and the back button of the page; they live in the shared screen header. */
export function Head({ title, lead, actions, back }: { title: string; lead?: string | undefined; actions?: ReactNode; back?: { to: string; label: string } | undefined }) {
  const { setHead, actionsEl } = useCrm();
  const backTo = back?.to;
  const backLabel = back?.label;
  useLayoutEffect(() => {
    setHead({ title, ...(lead !== undefined ? { lead } : {}), ...(backTo !== undefined && backLabel !== undefined ? { back: { to: backTo, label: backLabel } } : {}) });
  }, [setHead, title, lead, backTo, backLabel]);
  return actions && actionsEl ? createPortal(actions, actionsEl) : null;
}

/** The answer did not come. */
export function Failed({ error }: { error?: { message: string } | null | undefined }) {
  const { t } = useCrm();
  return <Note kind="bad">{error?.message || t('The action could not be completed.')}</Note>;
}

/** A page or a list with nothing in it yet, and what to do about it. */
export function Blank({ icon = Users, title, hint, children }: { icon?: LucideIcon; title: string; hint?: string | undefined; children?: ReactNode }) {
  return (
    <Card>
      <EmptyBox icon={icon} title={title} {...(hint ? { body: hint } : {})} />
      {children && <div className="flxcrm-center">{children}</div>}
    </Card>
  );
}

export interface Item {
  key: string | number;
  href?: string | null | undefined;
  /** Letters of a person, or any picture. */
  icon?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  side?: ReactNode;
}

/** Short list of records; a row with an address is one link. */
export function ItemList({ items }: { items: readonly Item[] }) {
  return (
    <ul className="flxcrm-list">
      {items.map((r) => {
        const body = (
          <>
            {r.icon}
            <span className="flxpt-cell">
              {r.title}
              {r.sub && <small>{r.sub}</small>}
            </span>
            {r.side && <span className="flxpt-cell flxcrm-side">{r.side}</span>}
          </>
        );
        return <li key={r.key}>{r.href ? <a href={r.href}>{body}</a> : <div>{body}</div>}</li>;
      })}
    </ul>
  );
}

/** Shares of a whole: name, number and a bar. */
export function Bars({ items }: { items: readonly { key: string; label: ReactNode; name: string; value: number; text: string; sub?: ReactNode; href?: string; tone?: 'default' | 'success' | 'warning' | 'danger'; className?: string }[] }) {
  const max = Math.max(1, ...items.map((x) => x.value));
  return (
    <ul className="flxcrm-bars">
      {items.map((x) => {
        const body = (
          <>
            <span className="flxcrm-bars__top">
              <span>{x.label}</span>
              <strong className="flxpt-tabular">{x.text}</strong>
            </span>
            <Progress value={x.value} max={max} tone={x.tone ?? 'default'} aria-label={x.name} />
            {x.sub && <small>{x.sub}</small>}
          </>
        );
        return (
          <li key={x.key} className={x.className}>
            {x.href ? <a href={x.href}>{body}</a> : <div>{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Compact "3 donations · 2 orders". */
export function countsLabel(crm: Crm, donations: number, orders: number): string {
  const p: string[] = [];
  if (donations) p.push(crm.tn('%s donation', '%s donations', donations, crm.num(donations)));
  if (orders) p.push(crm.tn('%s order', '%s orders', orders, crm.num(orders)));
  return p.join(' · ');
}

/** Intl time zone for the site timezone ("Europe/Istanbul", "+03:00" or "UTC"); undefined = the browser's. */
export function siteTimeZone(tz: string | null | undefined): string | undefined {
  if (!tz) return undefined;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
}
