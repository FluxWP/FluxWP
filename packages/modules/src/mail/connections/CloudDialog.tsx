// WhatsApp Cloud API (Meta): what to enter on Meta's side, what has arrived from there and the approved templates.
import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Loading } from '@fluxwp/ui';
import { Button, Field, Input } from '@fluxwp/ui/reui';
import { FieldGroup, FormDialog, Note, StatusBadge } from '../../parts';
import { errorText, useMail } from '../common';
import { NO_STATUS, StatusText, useRest, type Status, type Tpl, type WaState } from './common';

interface WacData {
  error?: string;
  info?: { display_phone_number?: string; verified_name?: string; quality_rating?: string };
  hook?: { verify?: number; event?: number; bad_signature?: number; no_secret?: number };
  webhook?: string;
  verify?: string;
  open_chats?: number;
  signed?: boolean;
  has_waba?: boolean;
}

export function CloudLimits() {
  const { t } = useMail();
  return (
    <Note>
      <strong>{t("What's different in Cloud API")}</strong>
      <ul className="flxmail-limits">
        <li>{t("24-hour rule: if the person hasn't written in the last 24 hours, only a Meta-approved template can be sent.")}</li>
        <li>{t("No group messages: Call Center's team group mirror doesn't work on this line.")}</li>
        <li>{t("Sent messages can't be edited; past chats can't be imported.")}</li>
        <li>{t('"Typing…" only shows while replying to an incoming message.')}</li>
        <li>{t('Cost: template messages and replies beyond 1000 a month are charged by Meta.')}</li>
        <li>{t('No ban risk; the number can stay in the WhatsApp Business app on the phone too (coexistence).')}</li>
      </ul>
    </Note>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const { t } = useMail();
  const [done, setDone] = useState(false);
  const copy = (input: HTMLInputElement | null | undefined) => {
    input?.select();
    (navigator.clipboard ? navigator.clipboard.writeText(value) : Promise.reject(new Error('clipboard'))).catch(() => document.execCommand('copy'));
    setDone(true);
  };
  return (
    <Field group label={label}>
      <div className="flxmail-pair">
        <Input type="text" readOnly value={value} aria-label={label} />
        <Button variant="outline" type="button" onClick={(e) => copy(e.currentTarget.parentElement?.querySelector('input'))}>
          {done ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {done ? t('Copied') : t('Copy')}
        </Button>
      </div>
    </Field>
  );
}

export function CloudDialog({ id, name, onClose, onState }: { id: number; name: string; onClose: () => void; onState: (s: WaState) => void }) {
  const { t, lang } = useMail();
  const rest = useRest();
  const [j, setJ] = useState<WacData | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [st, setSt] = useState<Status>(NO_STATUS);
  const [tpls, setTpls] = useState<Tpl[] | null>(null);
  useEffect(() => {
    rest<WacData>('wacloud/' + id + '/setup')
      .then((d) => {
        setJ(d);
        onState(d.error ? { state: 'error', error: d.error } : { state: 'open', me: d.info?.display_phone_number ?? '' });
      })
      .catch((e) => setLoadErr(errorText(e, t('Error'))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const when = (x?: number) => (x ? new Date(x * 1000).toLocaleString(lang) : t('none yet'));
  const i = j?.info ?? {};
  const hk = j?.hook ?? {};
  const q = { green: t('High'), yellow: t('Medium'), red: t('Low') }[String(i.quality_rating ?? '').toLowerCase()] ?? '';
  const loadTemplates = () => {
    setSt({ text: t('Please wait…'), kind: '' });
    rest<Tpl[]>('wacloud/' + id + '/templates')
      .then((l) => {
        setSt(NO_STATUS);
        setTpls(l);
      })
      .catch((e) => setSt({ text: t('Error') + ': ' + errorText(e, ''), kind: 'err' }));
  };
  return (
    <FormDialog title={name || 'WhatsApp Cloud API'} size="lg" onClose={onClose}>
      {loadErr ? <Note kind="bad">{loadErr}</Note> : null}
      {!j && !loadErr ? <Loading /> : null}
      {j ? (
        <>
          {j.error ? (
            <Note kind="bad">{j.error}</Note>
          ) : (
            <Note kind="ok">
              {t('Connected.') + ' ' + (i.display_phone_number ?? '') + (i.verified_name ? ' (' + i.verified_name + ')' : '')}
              {q ? (
                <>
                  <br />
                  {t('Number quality') + ': ' + q}
                </>
              ) : null}
            </Note>
          )}
          <FieldGroup title={t('Webhook (incoming messages)')}>
            <p className="flxpt-muted">
              {t('Meta for Developers › your app › WhatsApp › Configuration › Webhook: enter the address and verify token below, press "Verify and save", then subscribe to the "messages" field.')}
            </p>
            <CopyRow label={t('Callback URL')} value={j.webhook ?? ''} />
            <CopyRow label={t('Verify token')} value={j.verify ?? ''} />
            <dl className="flxmail-dl">
              <dt>{t('Meta verification')}</dt>
              <dd>{when(hk.verify)}</dd>
              <dt>{t('Last incoming event')}</dt>
              <dd>{when(hk.event)}</dd>
              {hk.bad_signature ? (
                <>
                  <dt>{t('Request with a bad signature')}</dt>
                  <dd className="flxmail-bad">{when(hk.bad_signature)}</dd>
                </>
              ) : null}
              {hk.no_secret ? (
                <>
                  <dt>{t('Rejected (App Secret missing)')}</dt>
                  <dd className="flxmail-bad">{when(hk.no_secret)}</dd>
                </>
              ) : null}
              <dt>{t('Open 24-hour windows')}</dt>
              <dd>{(j.open_chats ?? 0).toLocaleString(lang)}</dd>
            </dl>
            {j.signed ? null : <Note kind="warn">{t('App Secret not entered: incoming webhooks are rejected until it is entered. Add it under Edit.')}</Note>}
          </FieldGroup>
          <div className="flxpt-row">
            <Button variant="outline" type="button" disabled={!j.has_waba} title={j.has_waba ? undefined : t('WABA ID is required for templates.')} onClick={loadTemplates}>
              {t('Approved templates')}
            </Button>
            <StatusText s={st} />
          </div>
          {tpls && !tpls.length ? <p className="flxpt-muted">{t('No templates. Add them in WhatsApp Manager › Message templates.')}</p> : null}
          {tpls?.length ? (
            <ul className="flxmail-list">
              {tpls.map((x) => (
                <li key={x.name + x.lang} className="flxpt-cell">
                  <span className="flxpt-row">
                    <strong>{x.name}</strong>
                    <small>{x.lang + ' · ' + (x.category ?? '')}</small>
                    <StatusBadge tone={x.status === 'approved' ? 'ok' : x.status === 'rejected' ? 'bad' : 'warn'}>{x.status}</StatusBadge>
                  </span>
                  <span className="flxpt-muted">{x.body}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
      <CloudLimits />
    </FormDialog>
  );
}
