// Flux AI Chatbot › Site chats. Same screen in wp-admin (wp-embed) and the FluxWP app; list, chat, reply,
// close and delete go through the Flux AI Chatbot GraphQL operations: filters, search, unread and typing marks, details, assistant note, product cards, files.
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, FileText, Info, MessageCircle, Paperclip, Send, Settings, Trash2, X } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxChatbotConversationClose,
  FlxChatbotConversationDelete,
  FlxChatbotConversationList,
  FlxChatbotConversationOpen,
  FlxChatbotConversationReply,
  FlxChatbotConversationTyping,
  FlxChatbotInbox,
} from '@fluxwp/graphql/operations';
import type { FlxChatbotConversationFilter, FlxChatbotConversationRowFragment, FlxChatbotMessageFieldsFragment } from '@fluxwp/graphql/types';
import { Avatar, Loading, Screen, useOverlay } from '@fluxwp/ui';
import {
  Alert,
  AlertAction,
  AlertDescription,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Segmented,
  Textarea,
} from '@fluxwp/ui/reui';
import { feedPoll } from '@fluxwp/runtime/src/feed';
import { useHost } from '../host';
import { translator, type Translate } from './i18n';
import './chatbot.css';

type Row = FlxChatbotConversationRowFragment;
type Msg = FlxChatbotMessageFieldsFragment;
type Confirm = { text: string; action: string; danger: boolean; run: () => void };

const FILTERS: FlxChatbotConversationFilter[] = ['OPEN', 'BOT', 'CLOSED', 'ALL'];

/** List preview without markup. */
const plain = (s: string): string => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_~`#]+/g, '').replace(/\s+/g, ' ');

const MARK = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<]+|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|_([^_\n]+)_|~([^~\n]+)~|`([^`\n]+)`)/g;

/** WhatsApp-like formatting and links (the assistant's Markdown too), as React nodes: no HTML is injected. */
function renderText(src: string): ReactNode {
  return src.split('\n').map((line, i) => {
    const text = line.replace(/^[ \t]*[-*][ \t]+/, '• ');
    const out: ReactNode[] = [];
    let last = 0;
    for (const m of text.matchAll(MARK)) {
      const at = m.index ?? 0;
      if (at > last) out.push(text.slice(last, at));
      if (m[2] !== undefined && m[3] !== undefined) out.push(<a key={at} href={m[3]} target="_blank" rel="noopener noreferrer">{m[2]}</a>);
      else if (m[4] !== undefined || m[5] !== undefined) out.push(<strong key={at}>{m[4] ?? m[5]}</strong>);
      else if (m[6] !== undefined) out.push(<em key={at}>{m[6]}</em>);
      else if (m[7] !== undefined) out.push(<s key={at}>{m[7]}</s>);
      else if (m[8] !== undefined) out.push(<code key={at}>{m[8]}</code>);
      else out.push(<a key={at} href={m[0]} target="_blank" rel="noopener noreferrer">{m[0]}</a>);
      last = at + m[0].length;
    }
    if (last < text.length) out.push(text.slice(last));
    return (
      <Fragment key={i}>
        {i > 0 && <br />}
        {out}
      </Fragment>
    );
  });
}

export function ChatbotInboxScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Inbox />
    </FlxGraphQLProvider>
  );
}

function statusLabel(t: Translate, s: Row['status']): string {
  switch (s) {
    case 'QUEUED':
      return t('Waiting for an agent');
    case 'AGENT':
      return t('In conversation');
    case 'OFFLINE':
      return t('Left a message');
    case 'CLOSED':
      return t('Closed');
    default:
      return t('With assistant');
  }
}

/** Waiting and answered chats stand out; the rest stays quiet. */
const STATUS = { QUEUED: 'warning-light', AGENT: 'success-light', OFFLINE: 'info-light', BOT: 'secondary', CLOSED: 'outline' } as const;

function Status({ t, status }: { t: Translate; status: Row['status'] }) {
  return (
    <Badge variant={STATUS[status] ?? 'secondary'} size="sm">
      {statusLabel(t, status)}
    </Badge>
  );
}

/** The visitor, with a dot while they are on the page. */
function Face({ c }: { c: Row }) {
  return (
    <span className="flxcb-iav">
      <Avatar name={c.name ?? c.email ?? '#'} size={38} />
      {c.online && <i />}
    </span>
  );
}

function ConfirmDialog({ t, confirm, onClose }: { t: Translate; confirm: Confirm; onClose: () => void }) {
  // The dialog has no trigger of its own: the focus goes back to the button that asked.
  const [opener] = useState(() => document.activeElement);
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onCloseAutoFocus={(e) => {
          if (!(opener instanceof HTMLElement) || !opener.isConnected) return;
          e.preventDefault();
          opener.focus({ preventScroll: true });
        }}
      >
        <DialogHeader>
          <DialogTitle>{confirm.action}</DialogTitle>
          <DialogDescription>{confirm.text}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            type="button"
            variant={confirm.danger ? 'destructive' : 'default'}
            onClick={() => {
              confirm.run();
              onClose();
            }}
          >
            {confirm.action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Inbox() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const meta = useFlxQuery(FlxChatbotInbox, {});
  const [filter, setFilter] = useState<FlxChatbotConversationFilter>('OPEN');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [cur, setCur] = useState<number>(() => Number(new URLSearchParams(window.location.search).get('conv')) || 0);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = window.setTimeout(() => setQ(search.trim()), 300);
    return () => window.clearTimeout(h);
  }, [search]);

  const vars = { filter, search: q || null };
  const list = useFlxQuery(FlxChatbotConversationList, vars, {
    // Realtime connected (Docker): the "chatbot." signal reloads the list, this is only a safety net.
    refetchInterval: () => feedPoll(host.realtime, document.hidden ? 60000 : 15000),
    placeholderData: (prev) => prev,
  });
  const refreshList = useCallback(() => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxChatbotConversationList) }), [qc, scope]);

  const choose = (id: number) => {
    setCur(id);
    try {
      const u = new URL(window.location.href);
      if (id) u.searchParams.set('conv', String(id));
      else u.searchParams.delete('conv');
      window.history.replaceState(null, '', u.toString());
    } catch {
      /* the address bar is not essential */
    }
  };

  const del = useFlxMutation(FlxChatbotConversationDelete, {
    onSuccess: (r) => {
      const p = r.flxChatbotConversationDelete;
      if (!p || p.errors.length) return setError(p?.errors[0]?.message || t('Something went wrong. Please try again.'));
      choose(0);
      void refreshList();
    },
    onError: (e) => setError(e.message || t('Something went wrong. Please try again.')),
  });

  if (meta.isLoading) return <Loading />;
  if (meta.isError || !meta.data) 
    return (
      <div className="flxcb flx-reui">
        <Alert variant="destructive">
          <AlertDescription>{meta.error?.message || t('Something went wrong. Please try again.')}</AlertDescription>
        </Alert>
      </div>
    );
  const m = meta.data.flxChatbotInbox;
  const rows = list.data?.flxChatbotConversations.nodes ?? [];

  return (
    <Screen
      className="flxcb flx-reui"
      width="full"
      icon={host.appIcon}
      title={t('Site chats')}
      subtitle={t('Conversations from the chat window on your site. Chats the assistant answered are here too; visitors asking for an agent are on top.')}
      actions={
        <>
          {m.fluxChatUrl && (
            <Button asChild variant="outline">
              <a href={m.fluxChatUrl}>
                <MessageCircle aria-hidden="true" />
                {t('Flux Chat')}
              </a>
            </Button>
          )}
          {m.settingsUrl && (
            <Button asChild variant="outline">
              <a href={m.settingsUrl}>
                <Settings aria-hidden="true" />
                {t('Settings')}
              </a>
            </Button>
          )}
        </>
      }
    >
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
          <AlertAction>
            <Button type="button" variant="ghost" size="xs" onClick={() => setError('')}>
              {t('Dismiss')}
            </Button>
          </AlertAction>
        </Alert>
      )}

      <div className={'flxcb-inbox' + (cur ? ' has-conv' : '')}>
        <aside className="flxcb-ilist">
          <div className="flxcb-ilist__top">
            <Segmented
              size="sm"
              aria-label={t('Site chats')}
              value={filter}
              onValueChange={setFilter}
              options={FILTERS.map((f) => ({ value: f, label: f === 'OPEN' ? t('Open') : f === 'BOT' ? t('With assistant') : f === 'CLOSED' ? t('Closed') : t('All') }))}
            />
            <Input type="search" value={search} aria-label={t('Search name, email, phone or page')} placeholder={t('Search name, email, phone or page')} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <ul className="flxcb-iitems">
            {!rows.length && <li className="flxcb-iitems__empty">{list.isLoading ? t('Loading…') : list.isError ? list.error.message : t('No chats in this view.')}</li>}
            {rows.map((c) => {
              const last = c.lastMessage ? (c.lastMessage.role === 'AGENT' ? t('You') + ': ' : c.lastMessage.role === 'BOT' ? '✦ ' : '') + plain(c.lastMessage.body) : '';
              return (
                <li key={c.id}>
                  <Button type="button" variant={c.databaseId === cur ? 'secondary' : 'ghost'} size={null} className={'flxcb-iitem' + (c.unread ? ' is-unread' : '')} aria-current={c.databaseId === cur || undefined} onClick={() => choose(c.databaseId)}>
                    <Face c={c} />
                    <span className="flxcb-iitem__b">
                      <span className="flxcb-iitem__r">
                        <strong>{c.title}</strong>
                        <small>{c.lastActivity?.relative}</small>
                      </span>
                      <span className="flxcb-iitem__r">
                        <span className="flxcb-iitem__last">{c.typing ? <em>{t('typing…')}</em> : last}</span>
                        {c.unread > 0 && <Badge size="xs">{c.unread}</Badge>}
                      </span>
                      <span className="flxcb-iitem__r">
                        <Status t={t} status={c.status} />
                        {c.pageTitle && <small className="flxcb-iitem__pg">{c.pageTitle}</small>}
                      </span>
                    </span>
                  </Button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="flxcb-iconv">
          {cur ? (
            <Conversation
              key={cur}
              id={cur}
              t={t}
              canDelete={m.canDelete}
              maxMb={m.maxUploadMb}
              agentName={m.agentName}
              onBack={() => choose(0)}
              onChanged={() => void refreshList()}
              onDelete={(id) =>
                setConfirm({
                  text: t('Delete this chat and its files permanently?'),
                  action: t('Delete'),
                  danger: true,
                  run: () => del.mutate({ input: { id: String(id) } }),
                })
              }
              ask={setConfirm}
              fail={setError}
            />
          ) : (
            <div className="flxcb-iempty">
              <MessageCircle size={28} aria-hidden="true" />
              <p>{t('Pick a chat on the left.')}</p>
            </div>
          )}
        </section>
      </div>

      {confirm && <ConfirmDialog t={t} confirm={confirm} onClose={() => setConfirm(null)} />}
    </Screen>
  );
}

interface ConvState {
  conv: Row | null;
  msgs: Msg[];
  last: number;
  loading: boolean;
  error: string;
}

/** One chat: first load, then incremental polling (4 s while someone is talking, slower otherwise, slowest in a hidden tab). */
function useConversation(id: number, onChanged: () => void) {
  const { client } = useGraphQL();
  const feed = useHost().realtime;
  const [s, setS] = useState<ConvState>({ conv: null, msgs: [], last: 0, loading: true, error: '' });
  const lastRef = useRef(0);
  const timer = useRef(0);
  const alive = useRef(true);
  const status = useRef<Row['status'] | null>(null);

  const pull = useCallback(
    async (first: boolean) => {
      window.clearTimeout(timer.current);
      try {
        let more = true;
        let guard = 0;
        let conv: Row | null = null;
        const got: Msg[] = [];
        while (more && guard++ < 10) {
          const r = await client.request(FlxChatbotConversationOpen, { id: String(id), afterId: lastRef.current, peek: false });
          conv = r.flxChatbotConversation;
          const page = r.flxChatbotMessages;
          got.push(...page.nodes);
          lastRef.current = Math.max(lastRef.current, page.lastId);
          more = page.hasMore;
        }
        if (!alive.current) return;
        if (conv) status.current = conv.status;
        setS((o) => {
          const seen = new globalThis.Set(o.msgs.map((x) => x.databaseId));
          const fresh = got.filter((x) => !seen.has(x.databaseId));
          return { conv: conv ?? o.conv, msgs: first ? got : fresh.length ? [...o.msgs, ...fresh] : o.msgs, last: lastRef.current, loading: false, error: '' };
        });
        if (first || got.length) onChanged();
      } catch (e) {
        if (alive.current && first) setS((o) => ({ ...o, loading: false, error: e instanceof Error ? e.message : '' }));
      }
      if (alive.current) {
        const live = status.current === 'QUEUED' || status.current === 'AGENT';
        timer.current = window.setTimeout(() => void pull(false), feedPoll(feed, document.hidden ? 30000 : live ? 4000 : 10000));
      }
    },
    [client, id, onChanged],
  );

  useEffect(() => {
    alive.current = true;
    lastRef.current = 0;
    void pull(true);
    const vis = () => {
      if (!document.hidden) void pull(false);
    };
    document.addEventListener('visibilitychange', vis);
    // Live signal (Docker sites): fetch the new messages now. Connection lost: back to the normal poll.
    const unrt = [
      feed?.on('chatbot.', () => !document.hidden && void pull(false)),
      feed?.onLive((l) => !l && void pull(false)),
    ];
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', vis);
      unrt.forEach((f) => f?.());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, feed]);

  return { s, setS, pull };
}

function Conversation({
  id,
  t,
  canDelete,
  maxMb,
  agentName,
  onBack,
  onChanged,
  onDelete,
  ask,
  fail,
}: {
  id: number;
  t: Translate;
  canDelete: boolean;
  maxMb: number;
  agentName: string;
  onBack: () => void;
  onChanged: () => void;
  onDelete: (id: number) => void;
  ask: (c: Confirm) => void;
  fail: (m: string) => void;
}) {
  const host = useHost();
  const { s, setS, pull } = useConversation(id, onChanged);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const pick = useRef<HTMLInputElement | null>(null);
  const ta = useRef<HTMLTextAreaElement | null>(null);
  const typed = useRef(0);
  const near = useRef(true);

  const reply = useFlxMutation(FlxChatbotConversationReply);
  const close = useFlxMutation(FlxChatbotConversationClose);
  const typing = useFlxMutation(FlxChatbotConversationTyping);
  const c = s.conv;

  useEffect(() => {
    const el = box.current;
    if (el && near.current) el.scrollTop = el.scrollHeight;
  }, [s.msgs.length, c?.status]);

  // The field is as tall as its text, and small again once that is sent.
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(160, el.scrollHeight + el.offsetHeight - el.clientHeight) + 'px';
  }, [text]);

  if (s.loading) return <div className="flxcb-iempty"><p>{t('Loading…')}</p></div>;
  if (!c) return <div className="flxcb-iempty"><p>{s.error || t('Something went wrong. Please try again.')}</p></div>;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if ((!body && !file) || busy) return;
    if (file && file.size > maxMb * 1024 * 1024) return fail(t('The file is larger than %s MB.', maxMb));
    setBusy(true);
    try {
      let uploadId: string | null = null;
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        const up = await host.client<{ uploadId: string }>('flx/v1/upload', { method: 'POST', query: { context: 'flx-chatbot/reply' }, formData: fd });
        uploadId = up.uploadId;
      }
      const r = await reply.mutateAsync({ input: { id: String(id), text: body, uploadId } });
      const p = r.flxChatbotConversationReply;
      if (!p || p.errors.length) throw new Error(p?.errors[0]?.message);
      setText('');
      setFile(null);
      near.current = true;
      setS((o) => ({ ...o, conv: p.conversation ?? o.conv }));
      await pull(false);
      onChanged();
    } catch (err) {
      fail(err instanceof Error && err.message ? err.message : t('Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const typedNow = () => {
    if (typed.current) return;
    typing.mutate({ input: { id: String(id) } });
    typed.current = window.setTimeout(() => {
      typed.current = 0;
    }, 5000);
  };

  const rows: Array<[string, ReactNode]> = [];
  if (c.email) rows.push([t('Email'), <a key="e" href={'mailto:' + c.email}>{c.email}</a>]);
  if (c.phone) rows.push([t('Phone'), <a key="p" href={'tel:' + c.phone}>{c.phone}</a>]);
  if (c.pageUrl) rows.push([t('Page'), <a key="g" href={c.pageUrl} target="_blank" rel="noopener noreferrer">{c.pageTitle || c.pageUrl}</a>]);
  if (c.userId) rows.push([t('Member'), '#' + c.userId]);
  if (c.agentName) rows.push([t('Agent'), c.agentName]);
  if (c.orderId) rows.push([t('Order'), c.orderUrl ? <a key="o" href={c.orderUrl}>#{c.orderId}</a> : '#' + c.orderId]);
  if (c.rating)
    rows.push([
      t('Rating'),
      <Fragment key="r">
        <span className="flxcb-istars">
          {'★'.repeat(c.rating)}
          <i>{'★'.repeat(5 - c.rating)}</i>
        </span>
        {c.ratingNote && <q>{c.ratingNote}</q>}
      </Fragment>,
    ]);
  if (c.isLead) rows.push([t('Lead'), '✓']);

  return (
    <>
      <header className="flxcb-ihead">
        <Button type="button" variant="ghost" size="icon" className="flxcb-ihead__back" onClick={onBack} title={t('Back to list')} aria-label={t('Back to list')}>
          <ArrowLeft aria-hidden="true" />
        </Button>
        <Face c={c} />
        <span className="flxcb-ihead__t">
          <strong>{c.title}</strong>
          <small>
            <Status t={t} status={c.status} /> <span className={c.typing ? 'is-typing' : ''}>{c.typing ? t('typing…') : c.online ? t('On the page') : t('Left')}</span>
          </small>
        </span>
        <span className="flxcb-ihead__a">
          {c.fluxChatUrl && (
            <Button asChild variant="outline">
              <a href={c.fluxChatUrl}>
                <ExternalLink aria-hidden="true" />
                {t('Open in Flux Chat')}
              </a>
            </Button>
          )}
          {c.status !== 'CLOSED' && (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                ask({
                  text: t('Close the chat? It reopens if the visitor writes again.'),
                  action: t('Close chat'),
                  danger: false,
                  run: () =>
                    close.mutate(
                      { input: { id: String(id) } },
                      {
                        onSuccess: (r) => {
                          const p = r.flxChatbotConversationClose;
                          if (!p || p.errors.length) return fail(p?.errors[0]?.message || t('Something went wrong. Please try again.'));
                          setS((o) => ({ ...o, conv: p.conversation ?? o.conv }));
                          void pull(false);
                          onChanged();
                        },
                        onError: (e) => fail(e.message),
                      },
                    ),
                })
              }
            >
              <X aria-hidden="true" />
              {t('Close chat')}
            </Button>
          )}
          {canDelete && (
            <Button type="button" variant="ghost" size="icon" title={t('Delete')} aria-label={t('Delete')} onClick={() => onDelete(id)}>
              <Trash2 aria-hidden="true" />
            </Button>
          )}
        </span>
      </header>

      <div className="flxcb-ibody">
        <div
          className="flxcb-imsgs"
          ref={box}
          onScroll={(e) => {
            const el = e.currentTarget;
            near.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          }}
        >
          {s.msgs.map((m) => (
            <Message key={m.databaseId} t={t} m={m} visitor={c.name} />
          ))}
        </div>
        <aside className="flxcb-iinfo">
          <h3>{t('Details')}</h3>
          <dl>
            {rows.map(([k, v]) => (
              <Fragment key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </Fragment>
            ))}
          </dl>
          {c.summary && (
            <div className="flxcb-isum">
              <strong>
                <Info size={14} />
                {t("Assistant's note")}
              </strong>
              <p>{renderText(c.summary)}</p>
            </div>
          )}
          {c.fluxChatUrl && <p className="flxcb-note">{t('This chat is also in the Flux Chat inbox; replies from either place reach the visitor.')}</p>}
        </aside>
      </div>

      <form className="flxcb-icomp" aria-busy={busy} onSubmit={(e) => void send(e)}>
        {file && (
          <div className="flxcb-icomp__file">
            <FileText size={14} />
            <span>{file.name}</span>
            <Button type="button" variant="ghost" size="icon-xs" onClick={() => setFile(null)} aria-label={t('Remove')}>
              <X aria-hidden="true" />
            </Button>
          </div>
        )}
        <div className="flxcb-icomp__row">
          <Button type="button" variant="ghost" size="icon" title={t('Attach file')} aria-label={t('Attach file')} onClick={() => pick.current?.click()}>
            <Paperclip aria-hidden="true" />
          </Button>
          <input
            ref={pick}
            type="file"
            hidden
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
          <Textarea
            ref={ta}
            rows={1}
            value={text}
            aria-label={agentName}
            placeholder={t('Type your reply… (Enter sends, Shift+Enter for a new line)')}
            onChange={(e) => {
              setText(e.target.value);
              typedNow();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <Button type="submit" disabled={busy} aria-label={t('Send')}>
            <Send aria-hidden="true" />
            <span>{t('Send')}</span>
          </Button>
        </div>
      </form>
    </>
  );
}

function Message({ t, m, visitor }: { t: Translate; m: Msg; visitor: string | null }) {
  if (m.role === 'SYSTEM')
    return (
      <div className="flxcb-isys">
        {m.body}
        <time>{m.sentAt.label}</time>
      </div>
    );
  const who = m.role === 'VISITOR' ? visitor || t('Visitor') : m.author;
  return (
    <div className={'flxcb-im is-' + m.role.toLowerCase()}>
      <div className="flxcb-im__b">
        {m.file &&
          m.file.url &&
          (/^image\//.test(m.file.mime) ? (
            <a href={m.file.url} target="_blank" rel="noopener noreferrer" className="flxcb-iimg">
              <img src={m.file.url} alt={m.file.name} loading="lazy" />
            </a>
          ) : (
            <a href={m.file.url} target="_blank" rel="noopener noreferrer" className="flxcb-ifile">
              <FileText size={16} />
              {m.file.name}
            </a>
          ))}
        {m.body && <div className="flxcb-itx">{renderText(m.body)}</div>}
        {m.cards.length > 0 && (
          <div className="flxcb-icards">
            <small>{t('Suggested products')}</small>
            {m.cards.map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer">
                {p.image && <img src={p.image} alt="" />}
                <span>
                  {p.title}
                  <b>{p.price}</b>
                </span>
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="flxcb-im__m">
        {m.role === 'BOT' ? '✦ ' : ''}
        {who} · {m.sentAt.label}
      </div>
    </div>
  );
}
