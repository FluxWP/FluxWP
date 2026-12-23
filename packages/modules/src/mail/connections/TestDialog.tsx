// Sends test messages through one connection and shows them as they look on the phone.
import { useRef, useState, type ReactNode } from 'react';
import { FileText, Image, LayoutTemplate, MessageSquare, Mic, type LucideIcon } from 'lucide-react';
import { Check } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { FormDialog, Note } from '../../parts';
import { errorText, useMail } from '../common';
import { NO_STATUS, StatusText, useRest, type Conn, type Data, type Status, type Tpl } from './common';

const SCENARIO_ICONS: Record<string, LucideIcon> = { text: MessageSquare, image: Image, audio: Mic, document: FileText, template: LayoutTemplate };
const LAST_TO = 'flxi-test-to';

const remembered = () => {
  try {
    return localStorage.getItem(LAST_TO) ?? '';
  } catch {
    return '';
  }
};
const remember = (to: string) => {
  try {
    localStorage.setItem(LAST_TO, to);
  } catch {
    /* private mode */
  }
};
const clock = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};

export function TestDialog({ conn, label, data, state, onClose }: { conn: Conn; label: string; data: Data; state: string; onClose: () => void }) {
  const { t } = useMail();
  const rest = useRest();
  const scen = conn.scenarios.length ? conn.scenarios : ['text'];
  const wa = conn.type !== 'netgsm' && scen.length > 1;
  const site = data.siteName;
  const [sel, setSel] = useState<Record<string, boolean>>({ text: true });
  const [to, setTo] = useState(remembered);
  const [text, setText] = useState(wa ? t('Hello, this is a %s test message. 🌱').replace('%s', site) : t('Test SMS · %s').replace('%s', site));
  const [cap, setCap] = useState(t('Test image · %s').replace('%s', site));
  const [tpls, setTpls] = useState<Tpl[] | null>(null);
  const [tplSt, setTplSt] = useState<Status>(NO_STATUS);
  const [tpl, setTpl] = useState('');
  const [tplFilter, setTplFilter] = useState('');
  const [tplParams, setTplParams] = useState<string[]>([]);
  const [check, setCheck] = useState<Status>(NO_STATUS);
  const [checking, setChecking] = useState(false);
  const [sum, setSum] = useState<Status>(NO_STATUS);
  const [sending, setSending] = useState(false);
  const [res, setRes] = useState<Record<string, { st: 'sending' | 'ok' | 'err'; error?: string }>>({});
  const toRef = useRef<HTMLInputElement>(null);
  const list = scen.filter((k) => sel[k]);
  const cur = tpl === '' || !tpls ? null : (tpls[Number(tpl)] ?? null);
  const names: Record<string, string> = { text: t('Text'), image: t('Image'), audio: t('Voice message'), document: t('Document (PDF)'), template: t('Layout') };

  const loadTpls = () => {
    if (tpls) return;
    setTplSt({ text: t('Loading templates…'), kind: '' });
    rest<Tpl[]>('wacloud/' + conn.databaseId + '/templates')
      .then((l) => {
        const ok = l.filter((x) => x.status === 'approved');
        setTpls(ok);
        setTplSt(ok.length ? NO_STATUS : { text: t('No approved templates.'), kind: '' });
      })
      .catch((e) => {
        setTpls([]);
        setTplSt({ text: errorText(e, t('Error')), kind: 'err' });
      });
  };
  const tplText = () => {
    if (!cur) return '';
    let b = cur.body || cur.name;
    tplParams.forEach((v, i) => (b = b.split('{{' + (i + 1) + '}}').join(v || '{{' + (i + 1) + '}}')));
    return b;
  };
  const tryConnection = () => {
    setChecking(true);
    setCheck({ text: t('Trying…'), kind: '' });
    rest<{ ok: boolean; error?: string }>('connection-test', { id: conn.databaseId, to: '' })
      .then((r) => setCheck(r.ok ? { text: t('Success'), kind: 'ok' } : { text: t('Error') + ': ' + (r.error ?? ''), kind: 'err' }))
      .catch((e) => setCheck({ text: t('Error') + ': ' + errorText(e, ''), kind: 'err' }))
      .finally(() => setChecking(false));
  };

  const bubble = (k: string) => {
    const r = res[k];
    const caption = cap ? <p className="flxmail-bubble__text">{cap}</p> : null;
    let inner: ReactNode = null;
    if (k === 'text') inner = <p className="flxmail-bubble__text">{text}</p>;
    else if (k === 'image')
      inner = (
        <>
          <img src={data.sampleImage} alt="" />
          {caption}
        </>
      );
    else if (k === 'audio') inner = <audio controls preload="none" src={data.sampleAudio} />;
    else if (k === 'document')
      inner = (
        <>
          <span className="flxmail-bubble__doc">
            <FileText size={26} aria-hidden="true" />
            <span>
              <strong>test-belgesi.pdf</strong>
              <br />
              {t('1 page · PDF')}
            </span>
          </span>
          {caption}
        </>
      );
    else if (k === 'template') inner = <p className="flxmail-bubble__text">{cur ? tplText() : <em>{t('Choose a template')}</em>}</p>;
    return (
      <div key={k} className="flxmail-bubble is-out" data-state={r?.st}>
        {inner}
        <span className="flxmail-bubble__time">
          {clock()}{' '}
          <span title={r?.st === 'ok' ? t('Sent') : r?.st === 'err' ? t('Error') : undefined}>{r?.st === 'sending' ? '🕓' : r?.st === 'ok' ? '✓✓' : r?.st === 'err' ? '✕' : ''}</span>
        </span>
        {r?.st === 'err' ? <p className="flxmail-bubble__error">{r.error || t('Error')}</p> : null}
      </div>
    );
  };

  const send = async () => {
    const num = to.trim();
    if (!num) {
      setSum({ text: t('Enter the recipient number first.'), kind: 'err' });
      toRef.current?.focus();
      return;
    }
    remember(num);
    setSending(true);
    setRes({});
    let okN = 0;
    for (let i = 0; i < list.length; i++) {
      const k = list[i]!;
      setRes((m) => ({ ...m, [k]: { st: 'sending' } }));
      setSum({ text: t('Sending…') + ' ' + (i + 1) + '/' + list.length, kind: '' });
      const body: Record<string, unknown> = { id: conn.databaseId, to: num, scenario: k, text, caption: cap };
      if (k === 'template' && cur) body.template = { name: cur.name, lang: cur.lang, params: tplParams };
      const r = await rest<{ ok: boolean; error?: string }>('connection-test', body).catch((e: unknown) => ({ ok: false, error: errorText(e, t('Error')) }));
      if (r.ok) okN++;
      setRes((m) => ({ ...m, [k]: r.ok ? { st: 'ok' } : { st: 'err', ...(r.error ? { error: r.error } : {}) } }));
    }
    setSum({ text: t('%1$d / %2$d sent.').replace('%1$d', String(okN)).replace('%2$d', String(list.length)) + (okN ? ' ' + t('Check the phone.') : ''), kind: okN === list.length ? 'ok' : 'err' });
    setSending(false);
  };

  return (
    <FormDialog
      title={t('Test') + ' · ' + conn.name}
      text={label}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <StatusText s={sum} className="flxmail-foot" />
          <Button type="button" disabled={!list.length || sending} onClick={() => void send()}>
            {list.length > 1 ? t('Send %d messages').replace('%d', String(list.length)) : t('Send')}
          </Button>
        </>
      }
    >
      <div className="flxpt-row">
        <Button variant="outline" type="button" disabled={checking} onClick={tryConnection}>
          {t('Check connection')}
        </Button>
        <StatusText s={check} />
        <span className="flxpt-muted">{t('Sends no message; only checks the connection.')}</span>
      </div>
      {wa && conn.type !== 'wacloud' && state && state !== 'open' ? <Note kind="warn">{t('The number is not connected; messages will not go out. Scan the QR with "Connect" first.')}</Note> : null}
      {conn.type === 'wacloud' ? (
        <Note>
          {t(
            '24-hour rule: if the person has not written to this line in the last 24 hours, text, image, audio and documents will not go out; only approved templates. Send a message to this line from that number first.',
          )}
        </Note>
      ) : null}
      {wa ? null : <Note>{t('SMS is paid; each message is deducted from the balance.')}</Note>}
      <div className="flxmail-test">
        <div className="flxpt-stack">
          <Field label={t('Recipient number')} help={t('With country code, e.g. 905301234567. Messages go to this number.')}>
            <Input ref={toRef} type="tel" inputMode="tel" placeholder="905301234567" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          {wa ? (
            <Field group label={t('What to send?')}>
              <div className="flxmail-scenarios">
                {scen.map((k) => {
                  const Icon = SCENARIO_ICONS[k];
                  return (
                    <Check
                      key={k}
                      value={k}
                      checked={!!sel[k]}
                      onChange={(on) => {
                        setSel((m) => ({ ...m, [k]: on }));
                        if (k === 'template' && on) loadTpls();
                      }}
                    >
                      <span className="flxpt-row is-tight">
                        {Icon ? <Icon size={16} aria-hidden="true" /> : null}
                        {names[k] ?? k}
                      </span>
                    </Check>
                  );
                })}
              </div>
            </Field>
          ) : null}
          {sel.text ? (
            <Field label={t('Message text')}>
              <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
            </Field>
          ) : null}
          {sel.image || sel.document ? (
            <Field label={t('Image / document caption')}>
              <Input type="text" value={cap} onChange={(e) => setCap(e.target.value)} />
            </Field>
          ) : null}
          {scen.includes('template') && sel.template ? (
            <Field group label={t('Layout')}>
              {tpls && tpls.length > 8 ? (
                <Input type="search" value={tplFilter} placeholder={t('Choose a template')} aria-label={t('Choose a template')} onChange={(e) => setTplFilter(e.target.value)} />
              ) : null}
              <SelectField
                value={tpl}
                onValueChange={(v) => {
                  setTpl(v);
                  const n = v === '' || !tpls ? 0 : (tpls[Number(v)]?.params ?? 0);
                  setTplParams(Array.from({ length: n }, () => ''));
                }}
                aria-label={t('Layout')}
              >
                <SelectOption value="">{tpls ? t('Choose a template') : t('Loading templates…')}</SelectOption>
                {(tpls ?? []).map((x, i) =>
                  String(i) === tpl || (x.name + ' ' + x.lang).toLowerCase().includes(tplFilter.trim().toLowerCase()) ? (
                    <SelectOption key={i} value={String(i)}>
                      {x.name} · {x.lang}
                    </SelectOption>
                  ) : null,
                )}
              </SelectField>
              {tplParams.map((v, i) => {
                const name = t('Variable {{%d}}').replace('%d', String(i + 1));
                return <Input key={i} type="text" value={v} placeholder={name} aria-label={name} onChange={(e) => setTplParams((p) => p.map((x, j) => (j === i ? e.target.value : x)))} />;
              })}
              <StatusText s={tplSt} />
            </Field>
          ) : null}
        </div>
        <div className="flxmail-phone" data-channel={wa ? 'whatsapp' : 'sms'}>
          <div className="flxmail-phone__head">
            {t('Preview')}
            {wa ? '' : ' · ' + t('SMS')}
          </div>
          <div className="flxmail-phone__chat">{list.length ? list.map(bubble) : <p className="flxmail-phone__empty">{t('Pick at least one scenario.')}</p>}</div>
        </div>
      </div>
    </FormDialog>
  );
}
