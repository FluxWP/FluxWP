// Reading one email: who, attachments, the conversation and what can be done with it.
import { useEffect, useRef, useState } from 'react';
import { CornerUpLeft, CornerUpRight, MailOpen, Paperclip, ReplyAll, Sparkles, Star } from 'lucide-react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxMailDraftAi, FlxMailMailboxMessage, FlxMailMailboxReply } from '@fluxwp/graphql/operations';
import type { FlxMailMailboxMessageQuery } from '@fluxwp/graphql/types';
import { Button, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { errorText, payloadError } from '../mail/common';
import { hasRemote, MailFrame } from './MailFrame';
import { Skeleton } from './List';
import { Avatar, plainClick, useMailbox } from './ui';
import type { Mark } from './MailboxScreen';

type Detail = NonNullable<FlxMailMailboxMessageQuery['flxMailMailboxMessage']>;
type Mode = 'REPLY' | 'REPLY_ALL' | 'FORWARD';

export function Message({ id, mark, back }: { id: number; mark: Mark; back: React.ReactNode }) {
  const { t } = useMailbox();
  const q = useFlxQuery(FlxMailMailboxMessage, { id });
  const m = q.data?.flxMailMailboxMessage;
  // Opening marks it as read, once: "Mark unread" afterwards must hold.
  const seen = useRef(0);
  const unread = m ? !m.message.read : false;
  useEffect(() => {
    if (!m || seen.current === id) return;
    seen.current = id;
    if (unread) void mark([id], 'READ', true);
  }, [id, m, unread, mark]);

  if (m) return <Reader key={id} detail={m} mark={mark} back={back} />;
  return (
    <>
      {back}
      {q.isPending ? (
        <Skeleton rows={4} />
      ) : (
        <div className="flxm-empty" role="alert">
          <p>{q.isError ? errorText(q.error, t('Something went wrong.')) : t('Email not found.')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void q.refetch()}>
            {t('Try again')}
          </Button>
        </div>
      )}
    </>
  );
}

function Reader({ detail, mark, back }: { detail: Detail; mark: Mark; back: React.ReactNode }) {
  const { t, go, href, toast, status, openDraft, setStatus } = useMailbox();
  const host = useHost();
  const m = detail.message;
  const inbox = m.folder === 'INBOX';
  const start = useFlxMutation(FlxMailMailboxReply);
  const ai = useFlxMutation(FlxMailDraftAi);
  const [asking, setAsking] = useState(false);
  const [wish, setWish] = useState('');
  const [images, setImages] = useState(false);
  const busy = start.isPending || ai.isPending;
  const remote = m.imported && hasRemote(detail.html);

  const reply = async (mode: Mode) => {
    if (busy) return;
    try {
      const r = (await start.mutateAsync({ input: { mailId: m.databaseId, mode } })).flxMailMailboxReply;
      const err = payloadError(r?.errors);
      if (err || !r?.draft) throw new Error(err ?? t('Something went wrong.'));
      setStatus(r.status);
      openDraft(r.draft);
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };
  const write = async () => {
    try {
      const r = (await ai.mutateAsync({ input: { mailId: m.databaseId, instruction: wish } })).flxMailDraftAi;
      const err = payloadError(r?.errors);
      if (err || !r?.draft) throw new Error(err ?? t('Something went wrong.'));
      setStatus(r.status);
      openDraft(r.draft);
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };
  /** The app has no login cookie: it fetches the file itself. */
  const download = async (file: Detail['files'][number]) => {
    try {
      const url = URL.createObjectURL(await host.client<Blob>(file.url, { as: 'blob' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };

  return (
    <article className="flxm-read">
      {back}
      <header className="flxm-read__head">
        <h2>
          {m.subject} {m.system ? <span className="flxm-badge">{t('System')}</span> : null}
        </h2>
        <div className="flxm-read__tools">
          {inbox ? (
            <Button type="button" variant="ghost" size="icon-sm" data-flxm-key="m" title={t('Mark unread')} aria-label={t('Mark unread')} disabled={!m.read} onClick={() => void mark([m.databaseId], 'READ', false, true)}>
              <MailOpen />
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="icon-sm" data-flxm-key="s" className={m.starred ? 'is-star' : ''} title={t('Star')} aria-label={t('Star')} aria-pressed={m.starred} onClick={() => void mark([m.databaseId], 'STARRED', !m.starred)}>
            <Star />
          </Button>
        </div>
      </header>
      <div className="flxm-sender">
        <Avatar name={m.fromName || m.fromEmail} email={m.fromEmail} />
        <div className="flxm-sender__main">
          <div>
            <strong>{m.fromName || m.fromEmail}</strong> {m.fromName ? <span>{m.fromEmail}</span> : null}
          </div>
          <div className="flxm-muted">
            {t('To')}: {m.to}
            {detail.cc ? ` · ${t('Cc')}: ${detail.cc}` : ''}
          </div>
        </div>
        <time className="flxm-muted" dateTime={m.at?.iso}>
          {m.at?.label}
        </time>
      </div>
      {detail.logUrl ? (
        <a className="flxm-read__log" href={detail.logUrl}>
          {t('Open in logs')}
        </a>
      ) : null}
      <div className="flxm-actions">
        <Button type="button" size="sm" data-flxm-key="r" disabled={busy} onClick={() => void reply('REPLY')}>
          <CornerUpLeft /> {t('Reply')}
        </Button>
        <Button type="button" variant="outline" size="sm" data-flxm-key="a" disabled={busy} onClick={() => void reply('REPLY_ALL')}>
          <ReplyAll /> {t('Reply all')}
        </Button>
        <Button type="button" variant="outline" size="sm" data-flxm-key="f" disabled={busy} onClick={() => void reply('FORWARD')}>
          <CornerUpRight /> {t('Forward')}
        </Button>
        {inbox ? (
          <Button type="button" variant="outline" size="sm" className="flxm-ai" aria-expanded={asking} onClick={() => setAsking(!asking)}>
            <Sparkles /> {t('Write reply with AI')}
          </Button>
        ) : null}
      </div>
      {asking ? (
        <div className="flxm-aibox">
          <Textarea rows={2} autoFocus value={wish} disabled={ai.isPending} aria-label={t('Write reply with AI')} placeholder={t('Optional instruction: "thank them, invite them to the 11 November event"')} onChange={(e) => setWish(e.target.value)} />
          <Button type="button" size="sm" disabled={busy || !status?.ai} onClick={() => void write()}>
            <Sparkles /> {ai.isPending ? t('AI is writing…') : t('Write with AI')}
          </Button>
          {status?.ai ? null : <small>{t('AI needs the Flux AI & MCP plugin and its key.')}</small>}
        </div>
      ) : null}
      {detail.thread.length ? (
        <details className="flxm-thread">
          <summary>
            {t('This conversation')} ({detail.thread.length})
          </summary>
          <ol>
            {detail.thread.map((x) => {
              const folder = x.folder === 'SENT' ? 'sent' : 'inbox';
              return (
                <li key={x.databaseId}>
                  <a
                    href={href(folder, x.databaseId)}
                    aria-current={x.databaseId === m.databaseId ? 'true' : undefined}
                    onClick={(e) => {
                      if (!plainClick(e)) return;
                      e.preventDefault();
                      go(folder, x.databaseId);
                    }}
                  >
                    <strong>{x.folder === 'SENT' ? t('me') : x.from}</strong> · {x.date} — {x.snippet || x.subject}
                  </a>
                </li>
              );
            })}
          </ol>
        </details>
      ) : null}
      {detail.files.length ? (
        <ul className="flxm-atts" aria-label={t('Attachments')}>
          {detail.files.map((f) => (
            <li key={f.url}>
              <a
                href={f.url}
                target="_blank"
                rel="noopener"
                onClick={(e) => {
                  if (host.mode !== 'app') return;
                  e.preventDefault();
                  void download(f);
                }}
              >
                <Paperclip aria-hidden="true" />
                <span>{f.name}</span>
                <small>{f.size}</small>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {remote && !images ? (
        <p className="flxm-imgbar">
          {t('External images were not shown for privacy.')}{' '}
          <Button type="button" variant="link" size={null} onClick={() => setImages(true)}>
            {t('Show external images')}
          </Button>
        </p>
      ) : null}
      <MailFrame title={m.subject} html={detail.html} imported={m.imported} images={images} />
    </article>
  );
}
