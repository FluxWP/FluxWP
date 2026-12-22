// Send: one person or a list, by email, WhatsApp or SMS. The draft lives in MailScreen, so it survives a look at
// another tab. Every draft has one request id: the server makes one send of it, however often it is asked.
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxMailCampaignCreate,
  FlxMailCampaignNames,
  FlxMailCampaignPause,
  FlxMailCampaignResume,
  FlxMailCampaigns,
  FlxMailMediaAdd,
  FlxMailPreview,
  FlxMailQueue,
  FlxMailRecipientsPreview,
  FlxMailSendForm,
  FlxMailTestSend,
} from '@fluxwp/graphql/operations';
import type { FlxMailCampaignCreateInput, FlxMailCampaignsQuery, FlxMailRecipientsPreviewMutation, FlxMailSendFormQuery } from '@fluxwp/graphql/types';
import { DatePicker, Loading } from '@fluxwp/ui';
import { Button, Card, CardTitle, Input, Label, SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { ConfirmDialog, errorText, PageLink, payloadError, useMail } from './common';
import { fmt } from './i18n';
import { MessagePreview } from './MessagePreview';
import { Preview, type Device } from './Preview';
import { RichText, type RichTextHandle } from './RichText';

type Form = FlxMailSendFormQuery['flxMailSendForm'];
export type Channel = FlxMailCampaignCreateInput['channel'];
export type Recipients = NonNullable<NonNullable<FlxMailRecipientsPreviewMutation['flxMailRecipientsPreview']>['recipients']>;
type Campaign = FlxMailCampaignsQuery['flxMailCampaigns']['nodes'][number];
type FieldName = 'manual' | 'subject' | 'text' | 'connectionId' | 'sendAt';

export interface SendDraft {
  requestId: string;
  channel: Channel;
  manual: string;
  sources: string[];
  sendAt: string;
  subject: string;
  heading: string;
  body: string;
  buttonText: string;
  buttonUrl: string;
  sender: 'INFO' | 'NOREPLY';
  unsubscribe: boolean;
  text: string;
  media: string;
  marketing: boolean;
  connections: Partial<Record<Channel, number>>;
  name: string;
}

/** crypto.randomUUID is missing on plain http sites. */
function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}
export const newDraft = (): SendDraft => ({
  requestId: newId(),
  channel: 'EMAIL',
  manual: '',
  sources: [],
  sendAt: '',
  subject: '',
  heading: '',
  body: '',
  buttonText: '',
  buttonUrl: '',
  sender: 'INFO',
  unsubscribe: true,
  text: '',
  media: '',
  marketing: true,
  connections: {},
  name: '',
});
/** Has the person written something that would be lost? */
export const draftDirty = (d: SendDraft): boolean => Boolean(d.manual.trim() || d.sources.length || d.sendAt || d.subject || d.heading || d.body || d.buttonText || d.buttonUrl || d.text.trim() || d.media || d.name);

const LISTED = 20;

export function SendPage({ draft, onDraft, campaign }: { draft: SendDraft; onDraft: (next: SendDraft) => void; campaign: number }) {
  const { t } = useMail();
  const form = useFlxQuery(FlxMailSendForm, {});
  if (form.data)
    return (
      <div className="flxi-send">
        {campaign ? (
          <p>
            <PageLink page="queue" slug="flxi-kuyruk" query={{ campaign: String(campaign) }}>
              {t('View delivery queue')}
            </PageLink>
          </p>
        ) : null}
        <SendForm form={form.data.flxMailSendForm} fetchedAt={form.dataUpdatedAt} draft={draft} onDraft={onDraft} />
        <Recent />
      </div>
    );
  if (!form.isError) return <Loading />;
  return (
    <p className="flxi-err" role="alert">
      {errorText(form.error, t('Something went wrong.'))}{' '}
      <Button type="button" variant="link" size={null} onClick={() => void form.refetch()}>
        {t('Try again')}
      </Button>
    </p>
  );
}

function SendForm({ form, fetchedAt, draft, onDraft }: { form: Form; fetchedAt: number; draft: SendDraft; onDraft: (next: SendDraft) => void }) {
  const { t, go, toast, lang } = useMail();
  const host = useHost();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const create = useFlxMutation(FlxMailCampaignCreate);
  const test = useFlxMutation(FlxMailTestSend);
  const mediaAdd = useFlxMutation(FlxMailMediaAdd);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<{ field: string; text: string } | null>(null);
  const [status, setStatus] = useState<{ kind: 'busy' | 'ok' | 'err'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const who = useRecipients(draft);
  const editor = useRef<RichTextHandle>(null);
  const subject = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const target = useRef<'subject' | 'heading' | 'body'>('body');
  /** The server says an earlier try of this draft may have started: a changed draft is a new send. */
  const conflict = useRef(false);
  const sending = useRef(false);
  // The form is read by async work (uploads) after more typing.
  const now = useRef(draft);
  now.current = draft;

  const set = (patch: Partial<SendDraft>) => {
    const next = { ...now.current, ...patch };
    if (conflict.current) {
      conflict.current = false;
      next.requestId = newId();
    }
    now.current = next;
    setError(null);
    onDraft(next);
  };
  const email = draft.channel === 'EMAIL';
  const connections = form.connections.filter((c) => c.channel === draft.channel);
  const connection = connections.find((c) => c.databaseId === draft.connections[draft.channel]) ?? connections.find((c) => c.isDefault) ?? connections[0];

  const upload = async (file: File): Promise<string | null> => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      const up = await host.client<{ uploadId: string }>('flx/v1/upload', { method: 'POST', query: { context: 'flx-mail/media' }, formData: fd });
      const r = (await mediaAdd.mutateAsync({ input: { uploadId: up.uploadId } })).flxMailMediaAdd;
      const err = payloadError(r?.errors);
      if (!err && r?.url) return r.url;
      toast(err ?? t('Something went wrong.'), 'error');
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
    return null;
  };

  const insert = (token: string) => {
    if (target.current === 'body') {
      editor.current?.insert(token);
      return;
    }
    const key = target.current;
    const input = (key === 'subject' ? subject : heading).current;
    const from = input?.selectionStart ?? draft[key].length;
    const to = input?.selectionEnd ?? from;
    set({ [key]: draft[key].slice(0, from) + token + draft[key].slice(to) });
    window.requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(from + token.length, from + token.length);
    });
  };

  const sendTest = async () => {
    setStatus({ kind: 'busy', text: t('Sending…') });
    try {
      const { subject: s, heading: h, body, buttonText, buttonUrl, sender } = draft;
      const r = (await test.mutateAsync({ input: { sender, free: { subject: s, heading: h, body, buttonText, buttonUrl, sender } } })).flxMailTestSend;
      const err = payloadError(r?.errors) ?? (r?.ok ? null : (r?.error ?? ''));
      setStatus(err === null ? { kind: 'ok', text: fmt(t('Sent to %s. Check your inbox (and spam folder).'), r?.to ?? '') } : { kind: 'err', text: t('Could not send') + (err ? ': ' + err : '') });
    } catch (e) {
      setStatus({ kind: 'err', text: t('Could not send') + ': ' + errorText(e, t('Something went wrong.')) });
    }
  };

  const start = async () => {
    if (sending.current) return; // A double click comes before the button is drawn disabled.
    sending.current = true;
    try {
      await submitDraft();
    } finally {
      sending.current = false;
    }
  };
  const submitDraft = async () => {
    setError(null);
    const d = draft;
    const input: FlxMailCampaignCreateInput = {
      requestId: d.requestId,
      channel: d.channel,
      manual: d.manual,
      sources: d.sources,
      sendAt: d.sendAt,
      name: d.name,
      ...(email
        ? { subject: d.subject, heading: d.heading, body: d.body, buttonText: d.buttonText, buttonUrl: d.buttonUrl, sender: d.sender, unsubscribe: d.unsubscribe }
        : { text: d.text, marketing: d.marketing, ...(connection ? { connectionId: connection.databaseId } : {}), ...(d.channel === 'WHATSAPP' ? { media: d.media } : {}) }),
    };
    try {
      const r = (await create.mutateAsync({ input })).flxMailCampaignCreate;
      const e = r?.errors[0];
      if (e || !r?.campaign) {
        conflict.current = e?.code === 'CONFLICT';
        setError({ field: e?.field ?? '', text: e?.message ?? t('Something went wrong.') });
        setAsking(false);
        return;
      }
      for (const op of [FlxMailCampaigns, FlxMailCampaignNames, FlxMailQueue]) void qc.invalidateQueries({ queryKey: flxQueryKey(scope, op) });
      toast(r.message ?? '');
      onDraft(newDraft());
      go('queue', { campaign: String(r.campaign.databaseId) });
    } catch (e) {
      // The request may have arrived: the same id is sent again, so a retry cannot make a second send.
      setError({ field: '', text: errorText(e, t('Something went wrong.')) });
      setAsking(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAsking(true);
  };

  const problem = (field: FieldName) => (error?.field === field ? { 'aria-invalid': true, 'aria-describedby': 'flxi-send-err' } : {});
  const people = who.data?.count ? fmt(t('%s recipients'), who.data.count.toLocaleString(lang)) : '';
  const note = error ? (
    <p className="flxi-err" id="flxi-send-err" role="alert">
      {error.text}
      {conflict.current ? (
        <>
          {' '}
          <Button type="button" variant="link" size={null} onClick={() => go('queue')}>
            {t('View delivery queue')}
          </Button>
        </>
      ) : null}
    </p>
  ) : null;

  return (
    <form className="flxi-editor" onSubmit={submit} noValidate>
      <div className="flxi-editor__form">
        <Card className="flxi-card">
          <fieldset className="flxi-field">
            <legend>{t('Channel')}</legend>
            <div className="flxi-seg flxi-seg--wide">
              {form.channels.map((c) => (
                <label key={c.channel} className={(c.connected ? '' : 'is-disabled') + (draft.channel === c.channel ? ' is-active' : '')}>
                  <input type="radio" name="flxi-channel" value={c.channel} checked={draft.channel === c.channel} disabled={!c.connected} onChange={() => set({ channel: c.channel })} />
                  <span>
                    {c.label}
                    {c.connected ? null : <small> ({t('no connection')})</small>}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flxi-field">
            <span id="flxi-send-to">{t('Recipients')}</span>
            <Textarea
              rows={4}
              value={draft.manual}
              aria-labelledby="flxi-send-to"
              placeholder={t('ayse@ornek.com\nMehmet Demir <mehmet@ornek.com>\nZeynep Kaya, 0532 123 45 67')}
              {...problem('manual')}
              onChange={(e) => set({ manual: e.target.value })}
            />
            <small>{t('One person per line: email, phone, or "Full Name <email>" / "Full Name, email, phone".')}</small>
            {form.sources.length ? (
              <div className="flxi-sources">
                {form.sources.map((s) => (
                  <label key={s.key} className="flxi-source">
                    <input type="checkbox" checked={draft.sources.includes(s.key)} onChange={(e) => set({ sources: e.target.checked ? [...draft.sources, s.key] : draft.sources.filter((k) => k !== s.key) })} />
                    <span>{s.label}</span>
                  </label>
                ))}
              </div>
            ) : null}
            <p className={'flxi-send-count' + (who.data && !who.data.count ? ' is-empty' : '')} role="status">
              {who.checking ? t('Checking…') : who.data ? countLine(who.data, people || t('No recipients')) : ''}
            </p>
            {who.data?.why.length ? (
              <ul className="flxi-count__why">
                {who.data.why.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flxi-field">
            <span>{t('Scheduled send (optional)')}</span>
            <DatePicker time value={draft.sendAt} aria-label={t('Scheduled send (optional)')} onChange={(v) => set({ sendAt: v })} />
            <small>
              {t('Uses the WordPress time zone. Future Netgsm sends can be cancelled before sending starts.')} <SiteClock offset={form.utcOffset} skew={form.now * 1000 - fetchedAt} timezone={form.timezone} />
            </small>
          </div>

          {email ? (
            <>
              <Label className="flxi-field">
                <span>{t('Subject')}</span>
                <Input ref={subject} type="text" value={draft.subject} {...problem('subject')} onFocus={() => (target.current = 'subject')} onChange={(e) => set({ subject: e.target.value })} />
              </Label>
              <Label className="flxi-field">
                <span>{t('Heading')}</span>
                <Input ref={heading} type="text" value={draft.heading} placeholder={t('Hello {ad}')} onFocus={() => (target.current = 'heading')} onChange={(e) => set({ heading: e.target.value })} />
              </Label>
              <div className="flxi-field">
                <span>{t('Content')}</span>
                <RichText ref={editor} t={t} label={t('Content')} value={draft.body} onChange={(body) => set({ body })} onFocus={() => (target.current = 'body')} onImage={upload} />
              </div>
              <div className="flxi-grid2">
                <Label className="flxi-field">
                  <span>{t('Button text')}</span>
                  <Input type="text" value={draft.buttonText} placeholder={t('Donate')} onChange={(e) => set({ buttonText: e.target.value })} />
                </Label>
                <Label className="flxi-field">
                  <span>{t('Button link')}</span>
                  <Input type="url" value={draft.buttonUrl} placeholder={form.siteUrl + 'bagis/'} onChange={(e) => set({ buttonUrl: e.target.value })} />
                </Label>
              </div>
              <div className="flxi-grid2 flxi-send-from">
                <Label className="flxi-field">
                  <span>{t('From')}</span>
                  <SelectField aria-label={t('From')} value={draft.sender} onValueChange={(v) => set({ sender: v === 'NOREPLY' ? 'NOREPLY' : 'INFO' })}>
                    <SelectOption value="INFO">{form.senderInfo}</SelectOption>
                    <SelectOption value="NOREPLY">{form.senderNoreply}</SelectOption>
                  </SelectField>
                </Label>
                <div className="flxi-field">
                  <Switch on={draft.unsubscribe} label={t('Add an "unsubscribe" link (recommended for bulk sends)')} onChange={(unsubscribe) => set({ unsubscribe })} />
                </div>
              </div>
              <div className="flxi-vars">
                <span>{t('Variables')}</span>
                <div className="flxi-chips">
                  {(
                    [
                      ['{ad}', t('First name')],
                      ['{ad_soyad}', t('Full name')],
                      ['{eposta}', t('Email')],
                      ['{site}', t('Site name')],
                    ] as const
                  ).map(([v, d]) => (
                    <Button key={v} type="button" variant="secondary" size="sm" className="flxi-chip" title={d} aria-label={d + ' ' + v} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(v)}>
                      {v}
                    </Button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <Label className="flxi-field">
                <span>{t('Message')}</span>
                <Textarea rows={6} value={draft.text} placeholder={t('Hello {ad} 🌱 …')} {...problem('text')} onChange={(e) => set({ text: e.target.value })} />
                <small>
                  {t('Variables: {ad}, {ad_soyad}, {telefon}. *Bold* and _italic_ work in WhatsApp.')} {t('Variation: {Hello|Hi|Good day} picks one at random for each person, so the same text does not go out hundreds of times.')}
                </small>
              </Label>
              {draft.channel === 'WHATSAPP' ? (
                <div className="flxi-field">
                  <span id="flxi-send-media">{t('Image, video or file (optional)')}</span>
                  <div className="flxi-media-pick">
                    <Input type="url" value={draft.media} placeholder="https://…/davet.jpg" aria-labelledby="flxi-send-media" onChange={(e) => set({ media: e.target.value })} />
                    <Button type="button" variant="outline" disabled={uploading} onClick={() => picker.current?.click()}>
                      {uploading ? t('Uploading…') : t('Upload a file')}
                    </Button>
                    <input
                      ref={picker}
                      type="file"
                      hidden
                      accept="image/*,video/mp4,audio/mpeg,.pdf,.docx,.xlsx"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setUploading(true);
                        void upload(file).then((url) => {
                          setUploading(false);
                          if (url) set({ media: url });
                        });
                      }}
                    />
                  </div>
                  <small>{t('An image or video goes with the message as its caption; a PDF goes as a separate file after the message.')}</small>
                </div>
              ) : null}
              <div className="flxi-field">
                <Switch on={draft.marketing} label={t('Promotional message (not sent to people who replied STOP; the opt-out line is added at the bottom)')} onChange={(marketing) => set({ marketing })} />
                <small>{t('Turn off only for information messages people expect, such as event details or a receipt.')}</small>
              </div>
              {connections.length > 1 && connection ? (
                <Label className="flxi-field">
                  <span>{t('Connection')}</span>
                  <SelectField aria-label={t('Connection')} value={String(connection.databaseId)} onValueChange={(v) => set({ connections: { ...draft.connections, [draft.channel]: Number(v) } })}>
                    {connections.map((c) => (
                      <SelectOption key={c.databaseId} value={String(c.databaseId)}>
                        {c.name}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
              ) : null}
            </>
          )}

          <Label className="flxi-field">
            <span>{t('Campaign name (only visible to you)')}</span>
            <Input type="text" value={draft.name} maxLength={190} placeholder={t('E.g. November sapling planting invitation')} onChange={(e) => set({ name: e.target.value })} />
          </Label>
          {note}
          <div className="flxi-actions">
            <Button type="submit" size="lg" disabled={create.isPending || uploading}>
              {create.isPending ? t('Sending…') : t('Send')}
            </Button>
            {email ? (
              <Button type="button" variant="outline" size="lg" disabled={test.isPending} onClick={() => void sendTest()}>
                {t('Send me a test')}
              </Button>
            ) : null}
            <span className={'flxi-status' + (status?.kind === 'ok' ? ' is-ok' : status?.kind === 'err' ? ' is-err' : '')} role="status">
              {email ? status?.text : ''}
            </span>
          </div>
        </Card>
      </div>
      <div className="flxi-editor__preview">
        {email ? <EmailPreview draft={draft} /> : <MessagePreview form={form} draft={draft} connection={connection} recipients={who.data} />}
      </div>
      {asking ? (
        <ConfirmDialog
          title={t('Start sending?')}
          text={[people, draft.sendAt ? draft.sendAt.replace('T', ' ') : '', who.data?.quotaNote].filter(Boolean).join(' · ')}
          yes={t('Send')}
          busy={create.isPending}
          onYes={() => void start()}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </form>
  );
}

function countLine(r: Recipients, people: string): string {
  const names = r.sample.map((x) => x.name || x.to).join(', ');
  return [people, names ? names + (r.count > r.sample.length ? '…' : '') : '', r.quotaNote].filter(Boolean).join(' · ');
}

/** Who the draft would go to, asked half a second after the last change. */
function useRecipients(d: SendDraft): { data: Recipients | null; checking: boolean } {
  const { client } = useGraphQL();
  const [state, setState] = useState<{ data: Recipients | null; checking: boolean }>({ data: null, checking: false });
  const sources = d.sources.join('\n');
  const sender = d.channel === 'EMAIL' ? d.sender : 'INFO';
  useEffect(() => {
    if (!d.manual.trim() && !sources) {
      setState({ data: null, checking: false });
      return;
    }
    let live = true;
    setState((s) => ({ data: s.data, checking: true }));
    const timer = window.setTimeout(() => {
      client
        .request(FlxMailRecipientsPreview, { input: { channel: d.channel, manual: d.manual, sources: sources ? sources.split('\n') : [], sender } })
        .then((r) => live && setState({ data: r.flxMailRecipientsPreview?.recipients ?? null, checking: false }))
        .catch(() => live && setState({ data: null, checking: false }));
    }, 500);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [client, d.manual, sources, d.channel, sender]);
  return state;
}

function EmailPreview({ draft }: { draft: SendDraft }) {
  const { t } = useMail();
  const { client } = useGraphQL();
  const [device, setDevice] = useState<Device>('desktop');
  const [shown, setShown] = useState<{ html: string; subject: string }>({ html: '', subject: '' });
  const [busy, setBusy] = useState(true);
  const first = useRef(true);
  const { subject, heading, body, buttonText, buttonUrl, sender, unsubscribe } = draft;
  const input = useMemo(() => ({ key: '', subject, heading, body, buttonText, buttonUrl, sender, unsubscribe }), [subject, heading, body, buttonText, buttonUrl, sender, unsubscribe]);
  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(
      () => {
        setBusy(true);
        client
          .request(FlxMailPreview, { input })
          .then((r) => {
            const p = r.flxMailPreview?.preview;
            if (live && p) setShown({ html: p.html ?? '', subject: p.subject ?? '' });
          })
          .catch(() => undefined)
          .finally(() => live && setBusy(false));
      },
      first.current ? 0 : 450,
    );
    first.current = false;
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [client, input]);
  return (
    <Preview
      head={
        <div className="flxi-preview__subject">
          <span className="flxi-muted">{t('Subject:')}</span> <strong>{shown.subject}</strong>
        </div>
      }
      html={shown.html}
      device={device}
      onDevice={setDevice}
      pdf={() => input}
      busy={busy}
    />
  );
}

/** The clock of the site: a scheduled send is entered in this time. */
function SiteClock({ offset, skew, timezone }: { offset: number; skew: number; timezone: string }) {
  const { t, lang } = useMail();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const at = new Date(now + skew + offset * 1000);
  return (
    <span className="flxi-now">
      {t('Site time now:')} <strong>{new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'medium', timeZone: 'UTC' }).format(at)}</strong> ({timezone})
    </span>
  );
}

export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <Label className="flxi-switch">
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span className="flxi-switch__track" aria-hidden="true" />
      <span className="flxi-switch__label">{label}</span>
    </Label>
  );
}

function Recent() {
  const { t, toast, lang } = useMail();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const list = useFlxQuery(FlxMailCampaigns, { first: LISTED });
  const pause = useFlxMutation(FlxMailCampaignPause);
  const resume = useFlxMutation(FlxMailCampaignResume);
  const busy = pause.isPending || resume.isPending;
  const rows = list.data?.flxMailCampaigns.nodes ?? [];
  if (!rows.length) return null;
  const n = (v: number) => v.toLocaleString(lang);

  const toggle = async (c: Campaign) => {
    try {
      const input = { id: c.databaseId };
      const r = c.canResume ? (await resume.mutateAsync({ input })).flxMailCampaignResume : (await pause.mutateAsync({ input })).flxMailCampaignPause;
      const err = payloadError(r?.errors);
      toast(err ?? r?.message ?? '', err ? 'error' : 'ok');
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
    for (const op of [FlxMailCampaigns, FlxMailCampaignNames, FlxMailQueue]) void qc.invalidateQueries({ queryKey: flxQueryKey(scope, op) });
  };
  const engagement = (c: Campaign): string => {
    const e = c.engagement;
    if (!e) return '';
    const parts: [number | null | undefined, string][] = [
      [e.delivered, t('%s reached')],
      [e.read, t('%s read')],
      [e.replied, t('%s replied')],
      [e.optout, t('%s opted out')],
    ];
    return parts.flatMap(([v, label]) => (typeof v === 'number' ? [fmt(label, n(v))] : [])).join(' · ');
  };

  return (
    <Card className="flxi-card flxi-card--flush flxi-recent">
      <CardTitle className="flxi-card__title flxi-q-title">{t('Recent sends')}</CardTitle>
      <div className="flxi-tablewrap">
        <Table className="flxi-table flxi-table--recent">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t('Name')}</TableHead>
              <TableHead scope="col">{t('Channel')}</TableHead>
              <TableHead scope="col">{t('Status')}</TableHead>
              <TableHead scope="col">{t('Sent')}</TableHead>
              <TableHead scope="col">{t('Failed')}</TableHead>
              <TableHead scope="col">{t('Date')}</TableHead>
              <TableHead scope="col">
                <span className="flxmail-sr">{t('Actions')}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c.databaseId}>
                <TableCell>
                  <PageLink page="queue" slug="flxi-kuyruk" query={{ campaign: String(c.databaseId) }}>
                    {c.name || '#' + c.databaseId}
                  </PageLink>
                </TableCell>
                <TableCell>{c.channelLabel}</TableCell>
                <TableCell>
                  {c.statusLabel}
                  {c.wait ? <div className="flxi-muted">{c.wait}</div> : null}
                </TableCell>
                <TableCell data-label={t('Sent')}>
                  {n(c.sent)} / {n(c.total)}
                  {engagement(c) ? <div className="flxi-muted">{engagement(c)}</div> : null}
                </TableCell>
                <TableCell data-label={t('Failed')}>{n(c.failed)}</TableCell>
                <TableCell>{c.createdAt?.label ?? ''}</TableCell>
                <TableCell>
                  {c.canPause && c.eta ? <div className="flxi-muted">{fmt(t('Estimated finish: %1$s (%2$s)'), c.eta.label, c.eta.relative)}</div> : null}
                  {c.canPause || c.canResume ? (
                    <Button type="button" variant="outline" size="sm" disabled={busy} aria-label={(c.canResume ? t('Resume') : t('Pause')) + ': ' + c.name} onClick={() => void toggle(c)}>
                      {c.canResume ? t('Resume') : t('Pause')}
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
