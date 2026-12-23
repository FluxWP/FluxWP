// How a WhatsApp or SMS message looks on the phone, with the limits of its channel (length, SMS parts, format).
import type { ReactNode } from 'react';
import { UserRound } from 'lucide-react';
import type { FlxMailSendFormQuery } from '@fluxwp/graphql/types';
import { Card, Progress } from '@fluxwp/ui/reui';
import { useMail } from './common';
import { fmt } from './i18n';
import { fillMessage, smsInfo, whatsappPieces, type Piece } from './message';
import type { Recipients, SendDraft } from './Send';

type Form = FlxMailSendFormQuery['flxMailSendForm'];
type Level = '' | 'warn' | 'bad';
const WA_MAX = 4096;

export function MessagePreview({ form, draft, connection, recipients }: { form: Form; draft: SendDraft; connection: Form['connections'][number] | undefined; recipients: Recipients | null }) {
  const { t, lang } = useMail();
  const n = (v: number) => v.toLocaleString(lang);
  const sms = draft.channel === 'SMS';
  const first = recipients?.sample[0];
  const person = { to: first?.to || '905301234567', name: first?.name || t('Ayşe Yılmaz') };
  const footer = draft.marketing ? (sms ? form.optoutSms : form.optoutWhatsapp) : '';
  const text = fillMessage(draft.text, person, footer, sms ? 'SMS' : 'WHATSAPP');
  const notes: [Level, string][] = [];
  let level: Level = '';
  let body: ReactNode;
  let stat: string;
  let pct: number;

  if (sms) {
    const turkish = connection?.turkish ?? true;
    const m = smsInfo(text, turkish);
    body = m.text;
    stat = fmt(t('%1$s / %2$s characters · %3$s SMS'), n(m.length), n(m.capacity), n(m.parts));
    pct = (m.length / m.capacity) * 100;
    if (m.parts > 6) {
      level = 'bad';
      notes.push(['bad', t('Longer than 6 SMS: Netgsm rejects messages over its maximum length (code 20). Shorten the text.')]);
    } else if (m.parts > 1) {
      level = 'warn';
      notes.push(['warn', fmt(t('This message is sent and billed as %1$s SMS. Keep it under %2$s characters for a single SMS.'), n(m.parts), n(m.single))]);
    }
    if (recipients?.count && m.parts) notes.push(['', fmt(t('%1$s recipients × %2$s SMS = %3$s SMS credits.'), n(recipients.count), n(m.parts), n(recipients.count * m.parts))]);
    if (m.unsupported.length) {
      level = level || 'warn';
      notes.push(['warn', fmt(t('Not supported in SMS and may arrive as "?" or be dropped: %s'), m.unsupported.slice(0, 8).join(' '))]);
    }
    notes.push(['', turkish ? t('Turkish characters are on: one SMS holds 155 characters, longer messages 146 per part. ç ğ ı ş Ğ İ Ş count as two characters.') : t('Turkish characters are off: ş, ğ, ı, ç, ö, ü are sent as s, g, i, c, o, u. One SMS holds 160 characters, longer messages 153 per part.')]);
    notes.push(['', connection?.iys ? t('Commercial message: Netgsm does not deliver to numbers without İYS consent.') : t('Sent as an informational message (no İYS check). For promotional content turn on the İYS filter in the Netgsm connection.')]);
  } else {
    const length = Array.from(text).length;
    body = <Pieces list={whatsappPieces(text)} />;
    stat = fmt(t('%1$s / %2$s characters'), n(length), n(WA_MAX));
    pct = (length / WA_MAX) * 100;
    if (length > WA_MAX) {
      level = 'bad';
      notes.push(['bad', t('WhatsApp accepts at most 4,096 characters in one message. Shorten the text.')]);
    }
    if (connection?.type === 'wacloud') notes.push(['warn', t('WhatsApp Cloud API: free text only reaches people who wrote to you in the last 24 hours. Others need an approved template.')]);
    else {
      if (connection?.state && connection.state !== 'open') notes.push(['bad', t('This WhatsApp account is not connected right now. Connect it under Connections before sending.')]);
      notes.push(['', t('Bulk messages to people who have not saved your number can get the number restricted by WhatsApp. Send to people who expect your message and keep a delay between messages.')]);
    }
    notes.push(['', t('*bold*, _italic_, ~strikethrough~ and ```monospace``` are shown formatted. Links become clickable.')]);
  }
  if (/\{(ad|ad_soyad|telefon)\}/.test(draft.text)) notes.push(['', fmt(t('Variables are shown filled in for %s; the length changes with each name.'), person.name)]);
  const number = connection?.number.replace(/\D/g, '');

  return (
    <Card className="flxmail-phone" data-channel={sms ? 'sms' : 'whatsapp'}>
      <div className="flxmail-phone__head">
        <span className="flxmail-phone__avatar" aria-hidden="true">
          <UserRound size={20} />
        </span>
        <span>
          <strong>{(sms ? connection?.header : connection?.profile) || form.siteName || (sms ? 'SMS' : 'WhatsApp')}</strong>
          <span>{sms ? t('Text message') : number ? '+' + number : (connection?.name ?? '')}</span>
        </span>
      </div>
      <div className="flxmail-phone__chat">
        {draft.text.trim() ? (
          <div className="flxmail-bubble">
            <div className="flxmail-bubble__text">{body}</div>
            <span className="flxmail-bubble__time">{new Date().toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        ) : (
          <p className="flxmail-phone__empty">{t('Write the message to see how it will look.')}</p>
        )}
      </div>
      <div className="flxmail-phone__meter flxpt-stack">
        <strong className="flxpt-tabular">{stat}</strong>
        <Progress aria-label={stat} value={Math.min(100, Math.round(pct))} tone={level === 'bad' ? 'danger' : level === 'warn' ? 'warning' : 'default'} />
        <ul className="flxmail-notes">
          {notes.map(([kind, note]) => (
            <li key={note} data-kind={kind || undefined}>
              {note}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function Pieces({ list }: { list: Piece[] }) {
  return list.map((p, i) => {
    const inner = p.children ? <Pieces list={p.children} /> : p.text;
    if (p.mark === 'link') return <u key={i}>{inner}</u>;
    if (!p.mark) return <span key={i}>{inner}</span>;
    const Tag = p.mark;
    return <Tag key={i}>{inner}</Tag>;
  });
}
