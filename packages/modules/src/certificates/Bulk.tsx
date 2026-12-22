// Bulk send (page-bulk.php): recipients, channel and text, a preview, then the send itself. The send is queued in
// parts; when one fails, "Continue" goes on with the same batch and nobody gets the message twice.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from '@fluxwp/ui';
import { Button, Card, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxCertificateBulkMeta, FlxCertificateBulkPreview, FlxCertificateBulkSend, FlxCertificateBulkStep } from '@fluxwp/graphql/operations';
import type { FlxCertificateBulkMessageInput, FlxCertificateBulkMetaQuery, FlxCertificateBulkMode, FlxCertificateBulkPreviewMutation, FlxCertificateChannel } from '@fluxwp/graphql/types';
import { guardNavigation } from '../leaveGuard';
import { msg, type Translate } from './i18n';
import { to } from './routing';
import { CHANNEL_ICON, CHANNEL_NAME, Link, LoadError, Note, Rich, Section, Skeleton, errText, useGo, useHead } from './shared';

type Meta = FlxCertificateBulkMetaQuery['flxCertificateBulkMeta'];
type Plan = NonNullable<NonNullable<FlxCertificateBulkPreviewMutation['flxCertificateBulkPreview']>['plan']>;
type Tn = (single: string, plural: string, n: number) => string;
const CHANNELS: FlxCertificateChannel[] = ['EMAIL', 'SMS', 'WHATSAPP'];
const MODES: [FlxCertificateBulkMode, string][] = [
  ['CERTIFICATES', msg('Send certificate links to their holders')],
  ['PEOPLE', msg('Message registered people')],
  ['LIST', msg('To a list of numbers or email addresses')],
];

const idsOf = (value: string | null) => [...new Set((value ?? '').split(',').map(Number))].filter((n) => Number.isInteger(n) && n > 0);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function Bulk({ t, tn, q }: { t: Translate; tn: Tn; q: URLSearchParams }) {
  const meta = useFlxQuery(FlxCertificateBulkMeta, {});
  useHead(t('Bulk send'), t('Send certificate links or a custom message to multiple recipients. Preview the message before adding it to the send queue.'));
  if (meta.isLoading) return <Skeleton t={t} rows={8} />;
  if (!meta.data) return <LoadError t={t} error={meta.error ?? new Error(t('Something went wrong.'))} onRetry={() => void meta.refetch()} />;
  return <Form t={t} tn={tn} q={q} meta={meta.data.flxCertificateBulkMeta} />;
}

function Form({ t, tn, q, meta }: { t: Translate; tn: Tn; q: URLSearchParams; meta: Meta }) {
  const go = useGo();
  const certs = useMemo(() => idsOf(q.get('ids')), [q]);
  const people = useMemo(() => idsOf(q.get('people')), [q]);
  const [mode, setMode] = useState<FlxCertificateBulkMode>(!certs.length && people.length ? 'PEOPLE' : 'CERTIFICATES');
  const [channel, setChannel] = useState<FlxCertificateChannel>(() => CHANNELS.find((c) => c.toLowerCase() === q.get('channel')) ?? 'WHATSAPP');
  const [provider, setProvider] = useState(0);
  const [template, setTemplate] = useState(meta.templates[0]?.id ?? 0);
  const [holders, setHolders] = useState(0);
  const [lines, setLines] = useState('');
  // null: not written yet, so the text of the mode and the channel is shown.
  const [subject, setSubject] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const links = mode === 'CERTIFICATES';
  const shownSubject = subject ?? (links ? '' : meta.siteName);
  const shownBody = body ?? (links ? '' : t('Hello {ad},') + '\n\n\n' + meta.organization);
  const providers = meta.providers.filter((p) => p.channel === channel && p.id);
  const message: FlxCertificateBulkMessageInput = {
    mode,
    channel,
    providerId: providers.some((p) => p.id === provider) ? provider : 0,
    subject: channel === 'EMAIL' ? shownSubject : '',
    body: shownBody,
    certificateIds: links ? certs : [],
    personIds: mode === 'PEOPLE' ? people : [],
    templateId: links ? (certs.length ? 0 : template) : mode === 'PEOPLE' && !people.length ? holders : 0,
    list: mode === 'LIST' ? lines : '',
  };
  const key = JSON.stringify(message);

  const preview = useFlxMutation(FlxCertificateBulkPreview);
  const send = useFlxMutation(FlxCertificateBulkSend);
  const step = useFlxMutation(FlxCertificateBulkStep);
  const [plan, setPlan] = useState<{ key: string; plan: Plan } | null>(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [sending, setSending] = useState(false);
  // The id of this send: kept while it is tried again, new with every preview.
  const request = useRef('');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const dirty = useRef(false);
  dirty.current = sending || body !== null || subject !== null || lines !== '';
  useEffect(() => guardNavigation(() => dirty.current), []);
  const started = progress !== null;
  const current = plan && (started || plan.key === key) ? plan.plan : null;

  const show = async () => {
    setError('');
    setPlan(null);
    try {
      const r = (await preview.mutateAsync({ input: { message } })).flxCertificateBulkPreview;
      if (r?.plan) {
        request.current = crypto.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2);
        setPlan({ key, plan: r.plan });
      } else setError(errText(r?.errors) || t('Something went wrong.'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Something went wrong.'));
    }
  };

  const start = async () => {
    setError('');
    setSending(true);
    try {
      let r = (await send.mutateAsync({ input: { message, requestId: request.current } })).flxCertificateBulkSend;
      while (r?.batchId && !r.errors.length) {
        const left = r.left ?? 0;
        const total = r.total ?? 0;
        setProgress({ done: total - left, total });
        if (left <= 0) {
          dirty.current = false;
          if (alive.current) go(to('queue', { batch: r.batchId }), { kind: 'ok', text: tn('%d message was added to the queue.', '%d messages were added to the queue.', r.queued ?? 0) });
          return;
        }
        if (!alive.current) return; // The server finishes it.
        if (r.busy) await wait(3000);
        r = (await step.mutateAsync({ input: { batchId: r.batchId } })).flxCertificateBulkStep;
      }
      setError(errText(r?.errors) || t('Something went wrong.'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Something went wrong.'));
    }
    setSending(false);
  };

  return (
    <form
      className="flxs-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!started) void show();
      }}
    >
      <fieldset className="flxs-plain" disabled={started}>
        <Section title={t('Recipients')}>
          <div className="flxs-radios" role="radiogroup" aria-label={t('Recipients')}>
            {MODES.map(([m, label]) => (
              <Check key={m} radio name="mode" value={m} checked={mode === m} onChange={() => setMode(m)}>
                {t(label)}
              </Check>
            ))}
          </div>
          {links ? (
            certs.length ? (
              <Chosen t={t} text={tn('%d certificate selected', '%d certificates selected', certs.length)} />
            ) : (
              <>
                <label className="flxs-field">
                  <span>{t('Template (all valid certificates issued with this template)')}</span>
                  <SelectField value={template} onValueChange={(value) => setTemplate(Number(value))}>
                    {meta.templates.map((x) => (
                      <SelectOption key={x.id} value={x.id}>
                        {x.name}
                      </SelectOption>
                    ))}
                  </SelectField>
                </label>
                <p className="description">{t('To send only specific certificates, select them in the certificate list and choose a send action.')}</p>
              </>
            )
          ) : null}
          {mode === 'PEOPLE' ? (
            people.length ? (
              <Chosen t={t} text={tn('%d person selected', '%d people selected', people.length)} />
            ) : (
              <label className="flxs-field">
                <span>{t('People')}</span>
                <SelectField value={holders} onValueChange={(value) => setHolders(Number(value))}>
                  <SelectOption value={0}>{t('All registered people')}</SelectOption>
                  {meta.templates.map((x) => (
                    <SelectOption key={x.id} value={x.id}>
                      {t('Holders of the “%s” certificate', x.name)}
                    </SelectOption>
                  ))}
                </SelectField>
              </label>
            )
          ) : null}
          {mode === 'LIST' ? (
            <label className="flxs-field">
              <span>
                <Rich text={t('List: one recipient per line, with a name if you like: `Full name; number`')} />
              </span>
              <Textarea rows={6} value={lines} required placeholder={'0532 111 22 33\nAyşe Yılmaz; 0533 444 55 66\nornek@eposta.com'} onChange={(e) => setLines(e.target.value)} />
            </label>
          ) : null}
        </Section>

        <Section title={t('How?')}>
          <div className="flxs-radios" role="radiogroup" aria-label={t('Channel')}>
            {CHANNELS.map((c) => (
              <Check key={c} radio name="channel" value={c} checked={channel === c} onChange={() => setChannel(c)}>
                <span className={'dashicons ' + CHANNEL_ICON[c.toLowerCase()]} aria-hidden="true" /> {t(CHANNEL_NAME[c])}
              </Check>
            ))}
          </div>
          <label className="flxs-field flxs-field--inline">
            <span>{t('Provider')}</span>
            <SelectField value={message.providerId ?? 0} onValueChange={(value) => setProvider(Number(value))}>
              <SelectOption value={0}>{t('Default')}</SelectOption>
              {providers.map((p) => (
                <SelectOption key={p.id} value={p.id}>
                  {p.name}
                </SelectOption>
              ))}
            </SelectField>
          </label>
        </Section>

        <Section title={t('Message')}>
          {links ? <p className="description">{t('Leave this blank to use the default certificate message from the template or settings.')}</p> : null}
          {channel === 'EMAIL' ? (
            <label className="flxs-field">
              <span>{t('Subject')}</span>
              <Input type="text" value={shownSubject} onChange={(e) => setSubject(e.target.value)} />
            </label>
          ) : null}
          <label className="flxs-field">
            <span>{t('Text')}</span>
            <Textarea rows={6} value={shownBody} required={!links} onChange={(e) => setBody(e.target.value)} />
          </label>
          {channel === 'SMS' ? <p className="flxs-charcount flxs-muted">{t('%1$d characters · about %2$d SMS (changes when the placeholders are filled in)', shownBody.length, Math.max(1, Math.ceil(shownBody.length / 150)))}</p> : null}
          <p className="description">
            <Rich text={t('Placeholders: `{ad}` `{ad_soyad}` `{soyad}` `{link}` `{sertifika}` `{sertifika_no}` `{tarih}` `{site}` · in e-mails `{buton}`. For people, `{link}` is their last certificate.')} />
          </p>
          <p>
            <Button variant={current ? 'outline' : 'default'} type="submit" disabled={preview.isPending}>
              {preview.isPending ? t('Working it out…') : t('Preview')}
            </Button>
          </p>
        </Section>
      </fieldset>
      <div className="flxs-bulk-out" aria-live="polite">
        {error ? <Note kind="err">{error}</Note> : null}
        {current ? (
          <Section title={t('Preview')}>
            <Outcome t={t} tn={tn} plan={current} />
            {progress ? (
              <div className="flxs-bulk-progress">
                <div className="flxs-bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} aria-label={t('Adding to the queue')}>
                  <span style={{ width: (progress.total ? (100 * progress.done) / progress.total : 0) + '%' }} />
                </div>
                <p className="flxs-muted">{t('%1$d of %2$d recipients are in the queue. You can leave this page; the rest is added in the background.', progress.done, progress.total)}</p>
              </div>
            ) : null}
            {current.count ? (
              <p>
                <Button type="button" disabled={sending} onClick={() => void start()}>
                  {sending ? t('Adding to the queue…') : started || error ? t('Continue') : tn('Add %d message to the queue', 'Add %d messages to the queue', current.count)}
                </Button>
              </p>
            ) : null}
          </Section>
        ) : null}
      </div>
    </form>
  );
}

function Chosen({ t, text }: { t: Translate; text: string }) {
  return (
    <p>
      <strong>{text}</strong> · <Link to="bulk">{t('clear the selection')}</Link>
    </p>
  );
}

function Outcome({ t, tn, plan }: { t: Translate; tn: Tn; plan: Plan }) {
  return (
    <>
      <div className="flxs-bulk-sum">
        <strong>{tn('%d recipient', '%d recipients', plan.count)}</strong> · {plan.provider}
        {plan.duration ? ' · ' + t('takes about %d min (pause between messages)', Math.ceil(plan.duration / 60)) : null}
      </div>
      {plan.count ? null : <p>{t('There is no recipient to send to.')}</p>}
      {plan.samples.length ? (
        <div className="flxs-samples">
          {plan.samples.map((m, i) => (
            <Card key={i} size="sm" className="flxs-sample">
              <div className="flxs-sample__to">{[m.recipientName, m.recipient].filter(Boolean).join(' · ')}</div>
              {m.subject ? <div className="flxs-sample__subj">{m.subject}</div> : null}
              <pre>{m.body.replaceAll('{buton}', '[' + t('View certificate') + ']')}</pre>
            </Card>
          ))}
        </div>
      ) : null}
      {plan.skipped.length ? (
        <details className="flxs-skipped">
          <summary>{tn('%d recipient will be left out', '%d recipients will be left out', plan.skipped.length)}</summary>
          <ul>
            {plan.skipped.map((s, i) => (
              <li key={i}>
                {s.who}: {s.reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
