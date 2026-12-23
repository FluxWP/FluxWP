// What the parts of the Mailbox share: the context, the folders and small pieces.
import { createContext, useContext, type CSSProperties, type MouseEvent } from 'react';
import { CircleCheck, FileText, Inbox, LayoutTemplate, Send, type LucideIcon } from 'lucide-react';
import type { FlxMailDraftFragment, FlxMailMailboxStatusFragment } from '@fluxwp/graphql/types';
import type { Translate } from '../mail/i18n';

export type Folder = 'inbox' | 'review' | 'drafts' | 'sent' | 'layouts';
export type MailboxStatus = FlxMailMailboxStatusFragment;
export type Draft = FlxMailDraftFragment;

/** Rows of one page of a list. */
export const FIRST = 40;

export const FOLDERS: { id: Folder; icon: LucideIcon; label: (t: Translate) => string }[] = [
  { id: 'inbox', icon: Inbox, label: (t) => t('Inbox') },
  { id: 'review', icon: CircleCheck, label: (t) => t('Awaiting approval') },
  { id: 'drafts', icon: FileText, label: (t) => t('Drafts') },
  { id: 'sent', icon: Send, label: (t) => t('Sent') },
  { id: 'layouts', icon: LayoutTemplate, label: (t) => t('Layouts') },
];
export const isFolder = (v: string): v is Folder => FOLDERS.some((f) => f.id === v);

export interface MailboxCtx {
  t: Translate;
  lang: string;
  toast: (text: string, kind?: 'ok' | 'error') => void;
  /** Opens a folder, or an item in it. Asks first when a layout form would be lost. */
  go: (folder: Folder, id?: string | number) => void;
  /** Address of an item, for "open in a new tab". */
  href: (folder: Folder, id?: string | number) => string;
  status: MailboxStatus | undefined;
  setStatus: (s: MailboxStatus | null | undefined) => void;
  /** Lists that show what a change touched. */
  refresh: (what: 'mail' | 'drafts' | 'layouts') => void;
  /** Opens a draft the server just returned, without reading it again. */
  openDraft: (d: Draft) => void;
  /** Starts a new email, with a layout's preset subject and content when one is given. */
  compose: (draft?: { to?: string; layout?: string; subject?: string; body?: string }) => void;
  /** The layout form says whether it has unsaved changes. */
  setDirty: (dirty: boolean) => void;
}

export const MailboxContext = createContext<MailboxCtx | null>(null);
export function useMailbox(): MailboxCtx {
  const c = useContext(MailboxContext);
  if (!c) throw new Error('mailbox context');
  return c;
}

/** A plain left click: the screen opens the link itself. */
export const plainClick = (e: MouseEvent): boolean => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/** First letter of a person; the color comes from the address. */
export function Avatar({ name, email }: { name: string; email: string }) {
  let hue = 0;
  for (const ch of email || name || '?') hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  const letter = (name || email).replace(/^[^\p{L}\p{N}]+/u, '').charAt(0).toLocaleUpperCase('tr') || '?';
  return (
    <span className="flxm-av" style={{ '--hue': hue } as CSSProperties} aria-hidden="true">
      {letter}
    </span>
  );
}
