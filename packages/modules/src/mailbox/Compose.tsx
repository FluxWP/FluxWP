// Writing an email: a draft that saves itself while you type. One draft is sent once; the server refuses a repeat.
import { useCallback, useEffect, useRef, useState } from 'react';
import { CornerUpLeft, Eye, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxMailDraft, FlxMailDraftAi, FlxMailDraftDelete, FlxMailDraftSave, FlxMailDraftSend, FlxMailLayouts } from '@fluxwp/graphql/operations';
import { confirmDialog } from '@fluxwp/ui';
import { Button, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { guardNavigation } from '../leaveGuard';
import { errorText, payloadError } from '../mail/common';
import { fmt } from '../mail/i18n';
import { RichText, type RichTextHandle } from '../mail/RichText';
import { useMediaUpload } from '../mail/upload';
import { LivePreview } from './Preview';
import { Skeleton } from './List';
import { plainClick, useMailbox, type Draft } from './ui';

interface Fields {
  to: string;
  cc: string;
  subject: string;
  body: string;
  layout: string;
}
const fieldsOf = (d: Draft): Fields => ({ to: d.to, cc: d.cc, subject: d.subject, body: d.body, layout: d.layout });
const hasText = (html: string): boolean => /<img/i.test(html) || Boolean((new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').trim());

/** Opened below the text: shown above the send bar. */
const bringUp = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

/** Reads the draft, unless the server returned it a moment ago. */
export function Compose({ id, fresh, onReview, onSent }: { id: number; fresh: Draft | null; onReview: (id: number) => void; onSent: (mailId: number) => void }) {
  const { t, go } = useMailbox();
  const [given] = useState(fresh);
  // A cached draft may be older than what the AI or another tab saved: wait for the server's answer.
  const q = useFlxQuery(FlxMailDraft, { id }, { enabled: !given, refetchOnMount: 'always', refetchOnWindowFocus: false });
  const draft = given ?? (q.isFetchedAfterMount ? q.data?.flxMailDraft : undefined);
  const review = draft?.status === 'REVIEW';
  useEffect(() => {
    if (review) onReview(id);
  }, [review, id, onReview]);
  if (draft && draft.status !== 'SENT') return <Form draft={draft} onSent={onSent} />;
  if (draft === undefined && !q.isError) return <Skeleton rows={5} />;
  return (
    <div className="flxm-empty" role="alert">
      <p>{draft ? t('This draft was already sent.') : q.isError ? errorText(q.error, t('Something went wrong.')) : t('Draft not found.')}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => go('drafts')}>
        {t('Drafts')}
      </Button>
    </div>
  );
}

function Form({ draft, onSent }: { draft: Draft; onSent: (mailId: number) => void }) {
  const { t, go, href, toast, status, setStatus, refresh } = useMailbox();
  const id = draft.databaseId;
  const [f, setF] = useState<Fields>(() => fieldsOf(draft));
  const now = useRef(f);
  const [state, setState] = useState<'' | 'busy' | 'saved' | 'failed'>('');
  const [error, setError] = useState<{ field: string; text: string } | null>(draft.error ? { field: '', text: draft.error } : null);
  const [ccOpen, setCcOpen] = useState(Boolean(draft.cc));
  const [aiOpen, setAiOpen] = useState(false);
  const [wish, setWish] = useState('');
  const [preview, setPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const save = useFlxMutation(FlxMailDraftSave);
  const send = useFlxMutation(FlxMailDraftSend);
  const remove = useFlxMutation(FlxMailDraftDelete);
  const ai = useFlxMutation(FlxMailDraftAi);
  const layouts = useFlxQuery(FlxMailLayouts, { first: 50 }).data?.flxMailLayouts.nodes ?? [];
  const upload = useMediaUpload((text) => toast(text, 'error'), t('Something went wrong.'));
  const editor = useRef<RichTextHandle>(null);
  const toInput = useRef<HTMLInputElement>(null);
  const ccInput = useRef<HTMLInputElement>(null);

  /* Saving: one request at a time, always with the latest text. */
  const dirty = useRef(false);
  const gone = useRef(false);
  const timer = useRef(0);
  const running = useRef<Promise<Draft | null> | null>(null);
  const saveAsync = save.mutateAsync;
  const flush = useCallback(async (): Promise<Draft | null> => {
    window.clearTimeout(timer.current);
    let last: Draft | null = null;
    while (running.current || dirty.current) {
      if (!running.current) {
        if (gone.current) return null;
        dirty.current = false;
        setState('busy');
        running.current = saveAsync({ input: { id, draft: now.current } })
          .then((r) => {
            const err = payloadError(r.flxMailDraftSave?.errors);
            if (err || !r.flxMailDraftSave?.draft) throw new Error(err ?? t('Something went wrong.'));
            setState('saved');
            return r.flxMailDraftSave.draft;
          })
          .finally(() => {
            running.current = null;
          });
      }
      try {
        last = await running.current;
      } catch (e) {
        if (!gone.current) {
          dirty.current = true;
          setState('failed');
        }
        throw e;
      }
    }
    return last;
  }, [id, saveAsync, t]);
  const change = (patch: Partial<Fields>) => {
    now.current = { ...now.current, ...patch };
    setF(now.current);
    setError(null);
    dirty.current = true;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush().catch(() => undefined), 1200);
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    // Only what could not be saved keeps the person here. Everything else is saved on the way out.
    const failed = { now: false };
    const release = guardNavigation(() => dirty.current && failed.now);
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current || running.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    failedRef.current = failed;
    return () => {
      release();
      window.removeEventListener('beforeunload', warn);
      void flushRef
        .current()
        .catch(() => undefined)
        .then(() => refreshRef.current('drafts'));
    };
  }, []);
  const failedRef = useRef<{ now: boolean }>({ now: false });
  failedRef.current.now = state === 'failed';
  useEffect(() => {
    if (!now.current.to) toInput.current?.focus({ preventScroll: true });
    else editor.current?.focus();
  }, []);

  const pickLayout = (next: string) => {
    const l = layouts.find((x) => x.id === next);
    change({
      layout: next,
      ...(l?.body && !hasText(now.current.body) ? { body: l.body } : {}),
      ...(l?.subject && !now.current.subject.trim() ? { subject: l.subject } : {}),
    });
  };
  const close = async () => {
    try {
      await flush();
    } catch {
      if (!(await confirmDialog(t('There are unsaved changes. Close anyway?')))) return;
      dirty.current = false;
    }
    go(draft.status === 'REVIEW' ? 'review' : 'drafts');
  };
  const discard = async () => {
    if (!(await confirmDialog(t('Delete?'), true))) return;
    try {
      gone.current = true;
      dirty.current = false;
      window.clearTimeout(timer.current);
      await running.current?.catch(() => undefined);
      const r = (await remove.mutateAsync({ input: { id } })).flxMailDraftDelete;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      setStatus(r?.status);
      refresh('drafts');
      go(draft.status === 'REVIEW' ? 'review' : 'drafts');
    } catch (e) {
      gone.current = false;
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };

  /** A second click comes before the button is drawn disabled. */
  const asking = useRef(false);
  const submit = async () => {
    if (asking.current) return;
    asking.current = true;
    setSending(true);
    try {
      // The server keeps only valid addresses: ask with the ones that will really get it.
      const saved = await flush();
      const to = [saved?.to ?? now.current.to, saved?.cc ?? now.current.cc].filter((x) => x.trim()).join(', ');
      if (to && !(await confirmDialog(fmt(t('Send this email now? To: %s'), to)))) return;
      const r = (await send.mutateAsync({ input: { id, draft: now.current } })).flxMailDraftSend;
      const e = r?.errors[0];
      if (e) {
        setError({ field: e.field ?? '', text: e.message });
        refresh('drafts');
        return;
      }
      gone.current = true;
      dirty.current = false;
      setStatus(r?.status);
      refresh('drafts');
      refresh('mail');
      toast(t('Sent'));
      onSent(r?.mailId ?? 0);
    } catch (e) {
      // It may have gone out: sending the same draft again cannot send it twice.
      setError({ field: '', text: errorText(e, t('Something went wrong.')) });
    } finally {
      asking.current = false;
      setSending(false);
    }
  };
  const write = async () => {
    try {
      window.clearTimeout(timer.current);
      await running.current?.catch(() => undefined);
      dirty.current = false;
      const r = (await ai.mutateAsync({ input: { draftId: id, instruction: wish, draft: now.current } })).flxMailDraftAi;
      const err = payloadError(r?.errors);
      if (err || !r?.draft) throw new Error(err ?? t('Something went wrong.'));
      now.current = { ...now.current, body: r.draft.body, subject: now.current.subject.trim() ? now.current.subject : r.draft.subject };
      setF(now.current);
      setWish('');
      setState('saved');
    } catch (e) {
      dirty.current = true;
      void flush().catch(() => undefined);
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };

  const busy = sending || ai.isPending;
  const title = draft.mode === 'FORWARD' ? t('Forward') : draft.origin ? t('Reply') : t('New email');
  const problem = (field: string) => (error?.field === field ? { 'aria-invalid': true, 'aria-describedby': 'flxm-error' } : {});
  const fixing = hasText(f.body);
  return (
    <form
      className={'flxm-compose' + (preview ? ' is-pv' : '')}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <header className="flxm-compose__head">
        <h2>{title}</h2>
        <span className={'flxm-muted' + (state === 'failed' ? ' flxm-err' : '')} role="status">
          {state === 'busy' ? t('Saving…') : state === 'saved' ? t('Saved') : state === 'failed' ? t('Could not save') : ''}
        </span>
        <Button type="button" variant="ghost" size="icon-sm" title={t('Delete')} aria-label={t('Delete')} disabled={busy} onClick={() => void discard()}>
          <Trash2 />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" title={t('Close')} aria-label={t('Close')} data-flxm-key="u" onClick={() => void close()}>
          <X />
        </Button>
      </header>
      <div className="flxm-compose__body">
        <div className="flxm-compose__form">
          {draft.ai && draft.status === 'REVIEW' ? (
            <div className="flxm-callout is-ai">
              <Sparkles aria-hidden="true" />
              <div>
                {t('AI draft: check and edit it, then send. Nothing goes out until you send it.')}
                {draft.note ? <div className="flxm-muted">“{draft.note}”</div> : null}
              </div>
            </div>
          ) : null}
          {error ? (
            <div className="flxm-callout is-error" id="flxm-error" role="alert">
              {error.text}
            </div>
          ) : null}
          {draft.origin ? (
            <p className="flxm-replyto">
              <CornerUpLeft aria-hidden="true" />
              {t('Replying to')}:{' '}
              <a
                href={href('inbox', draft.origin.databaseId)}
                onClick={(e) => {
                  if (!plainClick(e) || !draft.origin) return;
                  e.preventDefault();
                  go('inbox', draft.origin.databaseId);
                }}
              >
                {draft.origin.subject || t('(no subject)')}
              </a>
              · {draft.origin.from}
            </p>
          ) : null}
          <div className="flxm-fields">
            <div className="flxm-field">
              <label htmlFor="flxm-to">{t('To')}</label>
              <Input ref={toInput} id="flxm-to" type="text" inputMode="email" autoComplete="off" value={f.to} {...problem('to')} onChange={(e) => change({ to: e.target.value })} />
              {ccOpen ? null : (
                <Button
                  type="button"
                  variant="link"
                  size={null}
                  onClick={() => {
                    setCcOpen(true);
                    window.requestAnimationFrame(() => ccInput.current?.focus());
                  }}
                >
                  {t('Cc')}
                </Button>
              )}
            </div>
            {ccOpen ? (
              <div className="flxm-field">
                <label htmlFor="flxm-cc">{t('Cc')}</label>
                <Input ref={ccInput} id="flxm-cc" type="text" inputMode="email" autoComplete="off" value={f.cc} onChange={(e) => change({ cc: e.target.value })} />
              </div>
            ) : null}
            <div className="flxm-field">
              <label htmlFor="flxm-subject">{t('Subject')}</label>
              <Input id="flxm-subject" type="text" value={f.subject} {...problem('subject')} onChange={(e) => change({ subject: e.target.value })} />
            </div>
            <div className="flxm-field">
              <span>{t('Layout')}</span>
              <SelectField aria-label={t('Layout')} value={f.layout} onValueChange={pickLayout}>
                {layouts.map((l) => (
                  <SelectOption key={l.id} value={l.id}>
                    {l.name + (l.partnerName ? ' · ' + l.partnerName : '')}
                  </SelectOption>
                ))}
              </SelectField>
            </div>
          </div>
          <RichText ref={editor} t={t} label={t('Content')} value={f.body} minHeight={240} disabled={busy} onChange={(body) => change({ body })} onImage={upload} />
          {draft.origin ? <p className="flxm-muted flxm-small">{t('The earlier conversation is added below the email automatically.')}</p> : null}
          {aiOpen ? (
            <div className="flxm-aibox" ref={bringUp}>
              <Textarea rows={2} autoFocus value={wish} disabled={ai.isPending} aria-label={fixing ? t('Fix with AI') : t('Write with AI')} placeholder={draft.origin ? t('Optional instruction: "thank them, invite them to the 11 November event"') : t('What should it say? e.g. "A short, warm tree-planting partnership offer to company X"')} onChange={(e) => setWish(e.target.value)} />
              <Button type="button" size="sm" disabled={busy || !status?.ai} onClick={() => void write()}>
                <Sparkles /> {ai.isPending ? t('AI is writing…') : fixing ? t('Fix with AI') : t('Write with AI')}
              </Button>
              {status?.ai ? null : <small>{t('AI needs the Flux AI & MCP plugin and its key.')}</small>}
            </div>
          ) : null}
        </div>
        <LivePreview shown={preview} input={{ mailId: draft.origin?.databaseId ?? 0, mode: draft.mode, draft: { subject: f.subject, body: f.body, layout: f.layout } }} />
      </div>
      {/* Keeps the focus in the text: losing it moves this bar on a phone, away from under the finger. */}
      <footer className="flxm-compose__foot" onMouseDown={(e) => e.preventDefault()}>
        <Button type="submit" disabled={busy}>
          <Send /> {sending && send.isPending ? t('Sending…') : t('Send')}
        </Button>
        <Button type="button" variant="outline" className="flxm-ai" aria-expanded={aiOpen} onClick={() => setAiOpen(!aiOpen)}>
          <Sparkles /> {t('AI')}
        </Button>
        <Button type="button" variant="outline" className="flxm-pv-toggle" aria-pressed={preview} onClick={() => setPreview(!preview)}>
          <Eye /> {t('Preview')}
        </Button>
      </footer>
    </form>
  );
}
