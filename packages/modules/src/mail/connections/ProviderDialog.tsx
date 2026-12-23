// Settings of a WhatsApp account on its own server: instance options, webhook and the import of past chats.
import { useEffect, useState, type FormEvent } from 'react';
import { Check, Loading } from '@fluxwp/ui';
import { Button, Field, Input } from '@fluxwp/ui/reui';
import { FieldGroup, FormDialog, Note } from '../../parts';
import { errorText, useMail } from '../common';
import { NO_STATUS, StatusText, useRest, type Conn, type Status } from './common';

const PROV_KEYS = ['rejectCall', 'groupsIgnore', 'alwaysOnline', 'readMessages', 'readStatus', 'syncFullHistory'] as const;
type ProvKey = (typeof PROV_KEYS)[number];
interface ProvData {
  settings: (Record<ProvKey, boolean> & { msgCall: string }) | null;
  webhook: { enabled: boolean; url: string; webhookByEvents: boolean; webhookBase64: boolean; events: string[] } | null;
  events: string[];
  applied?: string[] | null;
  canImport: boolean;
}

export function ProviderDialog({ conn, onClose }: { conn: Conn; onClose: () => void }) {
  const { t } = useMail();
  const rest = useRest();
  const [j, setJ] = useState<ProvData | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [st, setSt] = useState<Status>(NO_STATUS);
  const [ist, setIst] = useState<Status>(NO_STATUS);
  const [importing, setImporting] = useState(false);
  const [s, setS] = useState<ProvData['settings']>(null);
  const [h, setH] = useState<ProvData['webhook']>(null);
  const take = (d: ProvData) => {
    setJ(d);
    setS(d.settings ? { ...d.settings } : null);
    setH(d.webhook ? { ...d.webhook, events: [...d.webhook.events] } : null);
  };
  useEffect(() => {
    rest<ProvData>('wa/' + conn.databaseId + '/provider')
      .then(take)
      .catch((e) => setLoadErr(errorText(e, t('Error'))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const off = (k: string) => !!j?.applied && !j.applied.includes(k);
  const LBL: Record<ProvKey, [string, string]> = {
    rejectCall: [t('Reject calls'), t('Automatically reject incoming calls.')],
    groupsIgnore: [t('Ignore groups'), t('Group messages are not sent to the site.')],
    alwaysOnline: [t('Always online'), t('Keep the number shown as online.')],
    readMessages: [t('Mark messages as read'), t('Incoming messages are marked read automatically.')],
    readStatus: [t('View statuses'), t("Mark contacts' statuses as seen.")],
    syncFullHistory: [t('Sync full history'), t('Ask WhatsApp for the whole chat history when the number links (applies on the next link).')],
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const d: Record<string, unknown> = {};
    if (s) {
      const out: Record<string, unknown> = {};
      PROV_KEYS.forEach((k) => {
        if (!off(k)) out[k] = s[k];
      });
      if (!off('rejectCall')) out.msgCall = s.msgCall;
      d.settings = out;
    }
    if (h) d.webhook = { enabled: h.enabled, url: h.url, webhookByEvents: h.webhookByEvents, webhookBase64: h.webhookBase64, events: h.events };
    setSt({ text: t('Please wait…'), kind: '' });
    rest<ProvData>('wa/' + conn.databaseId + '/provider', d)
      .then((j2) => {
        take(j2);
        setSt({ text: t('Saved.'), kind: 'ok' });
      })
      .catch((er) => setSt({ text: t('Error') + ': ' + errorText(er, ''), kind: 'err' }));
  };
  const importChats = () => {
    setImporting(true);
    setIst({ text: t('Importing… this can take a minute.'), kind: '' });
    rest('wa/' + conn.databaseId + '/import', { chats: 50 })
      .then(() => setIst({ text: t('Past chats imported.'), kind: 'ok' }))
      .catch((er) => setIst({ text: t('Error') + ': ' + errorText(er, ''), kind: 'err' }))
      .finally(() => setImporting(false));
  };
  return (
    <FormDialog title={t('Provider settings') + ' · ' + conn.name} size="lg" onClose={onClose}>
      {loadErr ? <Note kind="bad">{loadErr}</Note> : null}
      {!j && !loadErr ? <Loading /> : null}
      {j ? (
        <>
          <form className="flxpt-stack" onSubmit={submit}>
            <FieldGroup title={t('Instance settings')}>
              {!s ? (
                <p className="flxpt-muted">{t('This server does not expose instance settings; they cannot be changed from here.')}</p>
              ) : (
                <>
                  <div className="flxpt-fields">
                    {PROV_KEYS.map((k) => (
                      <Check key={k} switch checked={!!s[k]} disabled={off(k)} onChange={(v) => setS({ ...s, [k]: v })} note={LBL[k][1] + (off(k) ? ' ' + t('Not supported by this provider') : '')}>
                        {LBL[k][0]}
                      </Check>
                    ))}
                  </div>
                  <Field label={t('Message sent when a call is rejected')}>
                    <Input type="text" value={s.msgCall ?? ''} disabled={off('rejectCall')} onChange={(e) => setS({ ...s, msgCall: e.target.value })} />
                  </Field>
                </>
              )}
            </FieldGroup>
            <FieldGroup title={t('Webhook')}>
              {!h ? (
                <p className="flxpt-muted">{t('This server does not expose webhook settings.')}</p>
              ) : (
                <>
                  <Note>{t('Flux Chat sets this address itself; changing it or the events can stop incoming messages.')}</Note>
                  <Check switch checked={h.enabled} onChange={(v) => setH({ ...h, enabled: v })}>
                    {t('Enabled')}
                  </Check>
                  <Field label={t('URL')}>
                    <Input type="url" value={h.url} onChange={(e) => setH({ ...h, url: e.target.value })} />
                  </Field>
                  <div className="flxpt-fields">
                    <Check switch checked={h.webhookByEvents} note={t('Add the event name to the end of the URL.')} onChange={(v) => setH({ ...h, webhookByEvents: v })}>
                      {t('Webhook by events')}
                    </Check>
                    <Check switch checked={h.webhookBase64} note={t('Send media data inside the webhook.')} onChange={(v) => setH({ ...h, webhookBase64: v })}>
                      {t('Media as base64')}
                    </Check>
                  </div>
                  <Field
                    group
                    label={t('Events')}
                    aside={
                      <>
                        <Button variant="ghost" size="xs" type="button" onClick={() => setH({ ...h, events: [...j.events] })}>
                          {t('Mark all')}
                        </Button>
                        <Button variant="ghost" size="xs" type="button" onClick={() => setH({ ...h, events: [] })}>
                          {t('Unmark all')}
                        </Button>
                      </>
                    }
                  >
                    <div className="flxmail-hooks">
                      {j.events.map((ev) => (
                        <Check key={ev} checked={h.events.includes(ev)} onChange={(v) => setH({ ...h, events: v ? [...h.events, ev] : h.events.filter((x) => x !== ev) })}>
                          <code>{ev}</code>
                        </Check>
                      ))}
                    </div>
                  </Field>
                </>
              )}
            </FieldGroup>
            <div className="flxpt-row">
              <Button type="submit" disabled={!s && !h}>
                {t('Save')}
              </Button>
              <StatusText s={st} />
            </div>
          </form>
          <section className="flxpt-group">
            <h3>{t('Import past chats')}</h3>
            <p className="flxpt-muted">{j.canImport ? t('Fetches the latest chats and messages from the server into Flux Chat.') : t('Importing past chats needs Flux Chat.')}</p>
            <div className="flxpt-row">
              <Button variant="outline" type="button" disabled={!j.canImport || importing} onClick={importChats}>
                {t('Import past chats')}
              </Button>
              <StatusText s={ist} />
            </div>
          </section>
        </>
      ) : null}
    </FormDialog>
  );
}
