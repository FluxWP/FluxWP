// Left list of the Mailbox: emails (search, filters, marking several), drafts and layouts.
import { useDeferredValue, useEffect, useState, type ReactNode } from 'react';
import { CornerUpLeft, FileText, LayoutTemplate, ListChecks, Paperclip, Plus, Sparkles, Star } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxMailDrafts, FlxMailLayouts, FlxMailMailbox } from '@fluxwp/graphql/operations';
import type { FlxMailMailboxMessageFragment } from '@fluxwp/graphql/types';
import { Button, Input } from '@fluxwp/ui/reui';
import { cursorAt, errorText } from '../mail/common';
import { Avatar, FIRST, plainClick, useMailbox, type Folder } from './ui';
import type { Mark } from './MailboxScreen';

type Row = FlxMailMailboxMessageFragment;

/** One row: a link, so it opens with Enter and in a new tab. */
function Item({ folder, id, open, unread = false, children }: { folder: Folder; id: string | number; open: boolean; unread?: boolean; children: ReactNode }) {
  const { go, href } = useMailbox();
  return (
    <a
      href={href(folder, id)}
      className={'flxm-item' + (open ? ' is-active' : '') + (unread ? ' is-unread' : '')}
      aria-current={open ? 'true' : undefined}
      data-flxm-item=""
      onClick={(e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        go(folder, id);
      }}
    >
      {children}
    </a>
  );
}

function Problem({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useMailbox();
  return (
    <div className="flxm-items__empty" role="alert">
      <p className="flxm-err">{errorText(error, t('Something went wrong.'))}</p>
      <Button type="button" variant="outline" size="sm" onClick={retry}>
        {t('Try again')}
      </Button>
    </div>
  );
}

export function Skeleton({ rows = 6 }: { rows?: number }) {
  const { t } = useMailbox();
  return (
    <div className="flxm-skeleton" role="status" aria-label={t('Loading…')}>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

export function MailList({ folder, open, mark, notice }: { folder: 'inbox' | 'sent'; open: number; mark: Mark; notice: ReactNode }) {
  const { t } = useMailbox();
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [unread, setUnread] = useState(false);
  const [system, setSystem] = useState(false);
  /** Null: not choosing. */
  const [chosen, setChosen] = useState<ReadonlySet<number> | null>(null);
  const [pages, setPages] = useState(1);
  useEffect(() => {
    const id = window.setTimeout(() => setSearch(text.trim()), 350);
    return () => window.clearTimeout(id);
  }, [text]);
  useEffect(() => {
    setPages(1);
    setChosen((c) => (c ? new Set() : c));
  }, [folder, search, unread, system]);

  const filter = { folder: folder === 'sent' ? ('SENT' as const) : ('INBOX' as const), search: search || undefined, unread: unread || undefined, system: system || undefined };
  const act = (field: 'READ' | 'STARRED', value: boolean) => {
    if (!chosen?.size) return;
    void mark([...chosen], field, value, true).then((ok) => {
      if (ok) setChosen(null);
    });
  };
  const chip = (label: string, on: boolean, set: (v: boolean) => void) => (
    <Button type="button" variant="outline" size="xs" className="flxm-chip" aria-pressed={on} onClick={() => set(!on)}>
      {label}
    </Button>
  );
  return (
    <>
      <div className="flxm-list__bar">
        <Input type="search" value={text} data-flxm-search="" placeholder={t('Search: person, subject…')} aria-label={t('Search: person, subject…')} onChange={(e) => setText(e.target.value)} />
        <div className="flxm-filters" role="group" aria-label={t('Filter')}>
          {chip(t('Unread'), unread, setUnread)}
          {chip(t('System emails'), system, setSystem)}
          <Button type="button" variant="ghost" size="icon-xs" className="flxm-choose" title={t('Select several')} aria-label={t('Select several')} aria-pressed={chosen !== null} onClick={() => setChosen(chosen ? null : new Set())}>
            <ListChecks />
          </Button>
        </div>
        {chosen ? (
          <div className="flxm-bulk" role="group" aria-label={t('Select several')}>
            <span role="status">{t('{n} selected', { n: chosen.size })}</span>
            {(
              [
                [t('Mark read'), 'READ', true],
                [t('Mark unread'), 'READ', false],
                [t('Star'), 'STARRED', true],
                [t('Remove star'), 'STARRED', false],
              ] as const
            ).map(([label, field, value]) => (
              <Button key={label} type="button" variant="outline" size="xs" disabled={!chosen.size} onClick={() => act(field, value)}>
                {label}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
      {notice}
      <div className="flxm-items">
        {Array.from({ length: pages }, (_, i) => (
          <MailPage key={i} index={i} filter={filter} open={open} last={i === pages - 1} onMore={() => setPages(pages + 1)} chosen={chosen} onChoose={setChosen} />
        ))}
      </div>
    </>
  );
}

function MailPage({
  index,
  filter,
  open,
  last,
  onMore,
  chosen,
  onChoose,
}: {
  index: number;
  filter: { folder: 'INBOX' | 'SENT'; search: string | undefined; unread: boolean | undefined; system: boolean | undefined };
  open: number;
  last: boolean;
  onMore: () => void;
  chosen: ReadonlySet<number> | null;
  onChoose: (next: ReadonlySet<number>) => void;
}) {
  const { t } = useMailbox();
  const list = useFlxQuery(FlxMailMailbox, { ...filter, first: FIRST, after: cursorAt(index * FIRST) });
  const rows = useDeferredValue(list.data?.flxMailMailbox.nodes);
  if (!list.data || !rows) return list.isError ? <Problem error={list.error} retry={() => void list.refetch()} /> : <Skeleton rows={index ? 2 : 6} />;
  if (!rows.length && !index) return <p className="flxm-items__empty">{t('No emails here.')}</p>;
  const toggle = (id: number) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    onChoose(next);
  };
  return (
    <>
      <ul className="flxm-rows">
        {rows.map((m) => (
          <li key={m.databaseId} className={chosen ? 'is-choosing' : undefined}>
            {chosen ? (
              <label className="flxm-check">
                <input type="checkbox" checked={chosen.has(m.databaseId)} aria-label={m.from + ', ' + m.subject} onChange={() => toggle(m.databaseId)} />
              </label>
            ) : null}
            <MailRow m={m} open={open === m.databaseId} />
          </li>
        ))}
      </ul>
      {last && list.data.flxMailMailbox.pageInfo.hasNextPage ? (
        <Button type="button" variant="outline" size="sm" className="flxm-more" onClick={onMore}>
          {t('Load more')}
        </Button>
      ) : null}
    </>
  );
}

function MailRow({ m, open }: { m: Row; open: boolean }) {
  const { t } = useMailbox();
  const sent = m.folder === 'SENT';
  return (
    <Item folder={sent ? 'sent' : 'inbox'} id={m.databaseId} open={open} unread={!m.read}>
      <Avatar name={sent ? m.to : m.from} email={sent ? m.to : m.fromEmail} />
      <span className="flxm-item__main">
        <span className="flxm-item__top">
          <span className="flxm-item__who">{sent ? t('To') + ': ' + m.to : m.from}</span>
          <time dateTime={m.at?.iso}>{m.date}</time>
        </span>
        <span className="flxm-item__subj">
          <span>{m.subject}</span>
          <span className="flxm-badges">
            {m.read ? null : <span className="screen-reader-text">{t('Unread')}</span>}
            {m.files ? <Paperclip aria-label={t('Attachments')} /> : null}
            {m.replied ? <CornerUpLeft aria-label={t('Replied')} /> : null}
            {m.system ? <span className="flxm-badge">{t('System')}</span> : null}
            {m.starred ? <Star className="is-star" aria-label={t('Star')} /> : null}
          </span>
        </span>
        {m.snippet ? <span className="flxm-item__snip">{m.snippet}</span> : null}
      </span>
    </Item>
  );
}

export function DraftList({ folder, open }: { folder: 'review' | 'drafts'; open: number }) {
  const { t } = useMailbox();
  const [pages, setPages] = useState(1);
  useEffect(() => setPages(1), [folder]);
  return (
    <div className="flxm-items">
      {Array.from({ length: pages }, (_, i) => (
        <DraftPage key={i} index={i} folder={folder} open={open} more={i === pages - 1 ? () => setPages(pages + 1) : null} title={t('Drafts')} />
      ))}
    </div>
  );
}

function DraftPage({ index, folder, open, more, title }: { index: number; folder: 'review' | 'drafts'; open: number; more: (() => void) | null; title: string }) {
  const { t } = useMailbox();
  const list = useFlxQuery(FlxMailDrafts, { status: folder === 'review' ? 'REVIEW' : 'DRAFT', first: FIRST, after: cursorAt(index * FIRST) });
  if (!list.data) return list.isError ? <Problem error={list.error} retry={() => void list.refetch()} /> : <Skeleton rows={index ? 2 : 4} />;
  const { nodes, pageInfo } = list.data.flxMailDrafts;
  if (!nodes.length && !index) return <p className="flxm-items__empty">{t('No drafts.')}</p>;
  return (
    <>
      <ul className="flxm-rows" aria-label={title}>
        {nodes.map((d) => (
          <li key={d.databaseId}>
            <Item folder={folder} id={d.databaseId} open={open === d.databaseId}>
              <span className={'flxm-av is-icon' + (d.ai ? ' is-ai' : '')} aria-hidden="true">
                {d.ai ? <Sparkles /> : <FileText />}
              </span>
              <span className="flxm-item__main">
                <span className="flxm-item__top">
                  <span className="flxm-item__who">{d.to ? t('To') + ': ' + d.to : '—'}</span>
                  <time dateTime={d.at?.iso}>{d.date}</time>
                </span>
                <span className="flxm-item__subj">
                  <span>{d.subject || t('(no subject)')}</span>
                  <span className={'flxm-badge' + (d.status === 'FAILED' ? ' is-error' : d.status === 'REVIEW' ? ' is-ai' : '')}>{d.statusLabel}</span>
                </span>
                {d.error ? <span className="flxm-item__snip is-error">{d.error}</span> : null}
              </span>
            </Item>
          </li>
        ))}
      </ul>
      {more && pageInfo.hasNextPage ? (
        <Button type="button" variant="outline" size="sm" className="flxm-more" onClick={more}>
          {t('Load more')}
        </Button>
      ) : null}
    </>
  );
}

export function LayoutList({ open }: { open: string }) {
  const { t, go } = useMailbox();
  const list = useFlxQuery(FlxMailLayouts, { first: 50 });
  if (!list.data) return <div className="flxm-items">{list.isError ? <Problem error={list.error} retry={() => void list.refetch()} /> : <Skeleton rows={3} />}</div>;
  return (
    <div className="flxm-items">
      <Button type="button" variant="outline" className="flxm-more flxm-newlayout" onClick={() => go('layouts', 'new')}>
        <Plus /> {t('New sub-layout')}
      </Button>
      <ul className="flxm-rows">
        {list.data.flxMailLayouts.nodes.map((l) => (
          <li key={l.id}>
            <Item folder="layouts" id={l.id} open={open === l.id}>
              {l.partnerLogo ? (
                <img className="flxm-av is-logo" src={l.partnerLogo} alt="" />
              ) : (
                <span className="flxm-av is-icon" style={l.accent ? { color: l.accent } : undefined} aria-hidden="true">
                  <LayoutTemplate />
                </span>
              )}
              <span className="flxm-item__main">
                <span className="flxm-item__subj">
                  <span>{l.name}</span>
                  {l.builtin ? <span className="flxm-badge">{t('Built-in')}</span> : null}
                </span>
                <span className="flxm-item__snip">{[l.partnerName, l.description].filter(Boolean).join(' · ')}</span>
              </span>
            </Item>
          </li>
        ))}
      </ul>
    </div>
  );
}
