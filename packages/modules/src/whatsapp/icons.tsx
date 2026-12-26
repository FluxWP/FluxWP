// Chat icons by name (lucide, as on every other screen) and WhatsApp's own delivery ticks.
import type { FlxcStatus } from '@fluxwp/core';
import {
  AlarmClock, ArrowLeft, Award, Ban, Bell, Bot, Brain, Check, ChevronDown, CircleCheck, Clock, Copy, Download, ExternalLink, File as FileIcon, Gift, Image as ImageIcon,
  Link2, Lock, LogOut, MapPin, MessageCircle, MessageSquarePlus, Mic, Moon, MoreVertical, Pause, Pencil, Phone, Pin, Play, Plus, Reply, RotateCcw,
  Search, SendHorizontal, Settings, Smile, Sparkles, StickyNote, Tag, Trash2, TriangleAlert, User, UserPlus, Video, X, Zap, type LucideIcon,
} from 'lucide-react';

const ICONS = {
  ai: Sparkles, alarm: AlarmClock, memory: Brain, assign: UserPlus, back: ArrowLeft, bell: Bell, block: Ban, bolt: Zap, bot: Bot, cert: Award, check: Check, clock: Clock, close: X,
  copy: Copy, doc: FileIcon, done: CircleCheck, down: ChevronDown, download: Download, edit: Pencil, emoji: Smile, exit: LogOut, gear: Settings,
  gift: Gift, image: ImageIcon, label: Tag, link: Link2, loc: MapPin, lock: Lock, mic: Mic, moon: Moon, more: MoreVertical, newchat: MessageSquarePlus,
  note: StickyNote, open: ExternalLink, pause: Pause, person: User, phone: Phone, pin: Pin, play: Play, plus: Plus, reopen: RotateCcw, reply: Reply,
  search: Search, send: SendHorizontal, trash: Trash2, unread: MessageCircle, video: Video, warn: TriangleAlert,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;
/** Shapes that read better filled, as in WhatsApp. */
const FILLED = new Set<IconName>(['play', 'pause', 'pin']);

export function I({ n, cls }: { n: IconName; cls?: string }) {
  const Icon = ICONS[n];
  return <Icon aria-hidden="true" className={'flxc-i' + (cls ? ' ' + cls : '')} {...(FILLED.has(n) ? { fill: 'currentColor' } : {})} />;
}

export function Ticks({ s, label }: { s: FlxcStatus; label?: string }) {
  const st = s || 'sent';
  if (st === 'pending')
    return (
      <svg className="flxc-tick flxc-tick-pending" viewBox="0 0 16 16" aria-label={label}>
        <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 4.6V8l2.2 1.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  if (st === 'failed')
    return (
      <svg className="flxc-tick flxc-tick-failed" viewBox="0 0 16 16" aria-label={label}>
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="M8 4.2v4.6M8 10.9v.9" stroke="var(--flxc-on-accent)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  const dbl = st === 'delivered' || st === 'read' || st === 'played';
  return (
    <svg className={'flxc-tick flxc-tick-' + st} viewBox="0 0 18 11" aria-label={label}>
      <path d="M1.2 5.9l3.1 3.1L11.4 1.3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {dbl && <path d="M7.6 8.4l.6.6L15.4 1.3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
