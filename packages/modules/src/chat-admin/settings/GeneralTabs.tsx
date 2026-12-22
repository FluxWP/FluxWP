// General, auto replies, labels and records tabs.
import { Check } from '@fluxwp/ui';
import { Button, Input } from '@fluxwp/ui/reui';
import { Check as Tickmark, Plus, X } from 'lucide-react';
import { useHost } from '../../host';
import { Block, Field } from '../common';
import { Area, Num, Text, Tick, useForm } from './form';

export function GeneralTab() {
  const f = useForm();
  const { t } = f;
  const { adminUrl } = useHost();
  const [before, after = ''] = t('Give a user the %s role; they see only the chat screen and cannot open settings. Administrators always have access.').split('%s');
  return (
    <>
      <Block title={t('Appearance')}>
        <div className="flxca-grid">
          <Text k="brandName" label={t('Panel title')} ph={f.ctx.siteName} note={t('Site name if empty. The {brand} variable uses this too.')} />
          <Field label={t('Accent color')}>{(id) => <input id={id} type="color" value={f.get('accent')} onChange={(e) => f.set('accent', e.target.value)} />}</Field>
        </div>
      </Block>
      <Block title={t('Behavior')}>
        <div className="flxca-stack">
          <Tick k="sendRead">{t('Send read receipts (blue ticks) when a chat is opened')}</Tick>
          <Tick k="agentSignature">{t('Prefix messages with the agent\'s name (*Name:*)')}</Tick>
          <Tick k="restrictAgents">{t('Agents see only chats assigned to them and unassigned chats (admins see all)')}</Tick>
          <Tick k="showGroups">{t('Also show WhatsApp group messages')}</Tick>
          <Tick k="unifyPhone">{t('One chat per phone number: messages a person sends to different WhatsApp accounts appear in one chat; replies go from the account they last wrote to (changeable in the chat)')}</Tick>
        </div>
        <Num k="deleteEveryoneHours" min={0} max={60} label={t('Delete for everyone time limit (hours)')} note={t('WhatsApp lets you delete a sent message for everyone only for about 2 days and 12 hours (60 hours). After this limit, or for received messages, the message is only hidden in the panel: it stays on the contact\'s phone. 0 turns off delete for everyone. Deleted messages are never removed from the server; the team can still open them.')} />
        <Num k="pollInterval" min={3} max={60} label={t('Live update interval (sec)')} note={t('The open tab checks for new messages at this interval (10 recommended), every 3 s while a reply is streaming, and up to 15 s when nothing changes. A background tab checks once a minute. Errors back off up to 60 s.')} />
      </Block>
      <Block title={t('Agents')} lead={<>{before}<strong>{t('Call Center Agent')}</strong>{after}</>}>
        {f.ctx.agents.length > 0 && (
          <ul className="flxca-list">
            {f.ctx.agents.map((name, i) => <li key={i}>{name}</li>)}
          </ul>
        )}
        <a href={(adminUrl ?? '/wp-admin/') + 'user-new.php'}>{t('Add new user')} →</a>
      </Block>
      <Block title={t('Data')}>
        <Tick k="deleteData">{t('Also delete all chats, messages and media files when the plugin is deleted')}</Tick>
        <p className="flxca-small">{t('Media files are kept in wp-content/uploads/flx-chat, closed to outside access. They move with uploads when the site is migrated.')}</p>
      </Block>
    </>
  );
}

export function RepliesTab() {
  const f = useForm();
  const { t } = f;
  const days: [number, string][] = [[1, t('Mon')], [2, t('Tue')], [3, t('Wed')], [4, t('Thu')], [5, t('Fri')], [6, t('Sat')], [7, t('Sun')]];
  const open = f.get('awayDays');
  return (
    <>
      <Block title={t('Welcome message')}>
        <div className="flxca-stack"><Tick k="welcomeEnabled">{t('Send automatically to people who write to us for the first time')}</Tick></div>
        <Area k="welcomeText" rows={3} name={t('Welcome message')} />
      </Block>
      <Block title={t('Away message')}>
        <div className="flxca-stack"><Tick k="awayEnabled">{t('Auto reply to messages received outside business hours')}</Tick></div>
        <fieldset className="flxca-ticks">
          <legend>{t('Business days')}</legend>
          <div className="is-row">
            {days.map(([d, label]) => (
              <Check key={d} checked={open.includes(d)} onChange={(on) => f.set('awayDays', on ? [...open, d].sort() : open.filter((x) => x !== d))}>
                {label}
              </Check>
            ))}
          </div>
        </fieldset>
        <div className="flxca-grid is-3">
          <Text k="awayStart" type="time" label={t('Start')} />
          <Text k="awayEnd" type="time" label={t('End')} />
          <Num k="awayThrottle" min={1} max={72} label={t('At most once per contact every (hours)')} />
        </div>
        <Area k="awayText" rows={3} name={t('Away message')} />
        <p className="flxca-small">{t('Timezone: %1$s. Now: %2$s.', f.ctx.timezone, f.ctx.openNow ? t('within business hours') : t('outside business hours'))}</p>
        <p className="flxca-small">{t('The {first_name}, {name}, {brand}, {site}, {date} variables can be used in the texts.')}</p>
      </Block>
    </>
  );
}

export function LabelsTab() {
  const { t, labels, setLabels } = useForm();
  const edit = (uid: string, change: { name?: string; color?: string }) => setLabels((all) => all.map((l) => (l.uid === uid ? { ...l, ...change } : l)));
  return (
    <Block title={t('Chat labels')} lead={t('Label chats and filter the list (e.g. Donation, Complaint, Follow-up).')}>
      <div className="flxca-labels">
        {labels.map((l) => (
          <div key={l.uid}>
            <input type="color" value={l.color} aria-label={t('Color.')} onChange={(e) => edit(l.uid, { color: e.target.value })} />
            <Input value={l.name} placeholder={t('Label name')} aria-label={t('Label name')} autoFocus={!l.id && !l.name} onChange={(e) => edit(l.uid, { name: e.target.value })} />
            <Button type="button" variant="ghost" size="icon" aria-label={t('Delete') + ' ' + l.name} onClick={() => setLabels((all) => all.filter((x) => x.uid !== l.uid))}>
              <X size={16} />
            </Button>
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" onClick={() => setLabels((all) => [...all, { uid: 'n' + Date.now(), id: '', name: '', color: '#25d366' }])}>
        <Plus size={16} />
        {t('Add label')}
      </Button>
    </Block>
  );
}

export function RecordsTab() {
  const f = useForm();
  const { t } = f;
  const packages: [boolean, string][] = [[f.ctx.donateOn, 'Flux Donate'], [f.ctx.certificatesOn, 'Flux Certificates']];
  return (
    <>
      <Block title={t('Creating records from chats')} lead={t('Buttons in the chat header create a donation record (Flux Donate) and a certificate (Flux Certificates), and an incoming receipt is matched with a record. If a plugin is not installed, its button is hidden.')}>
        <ul className="flxca-list is-plain">
          {packages.map(([on, name]) => (
            <li key={name} className={on ? 'is-ok' : 'is-off'}>
              {on ? <Tickmark size={16} aria-hidden="true" /> : <X size={16} aria-hidden="true" />}
              {name}
              {!on && <small>{t('not active')}</small>}
            </li>
          ))}
        </ul>
        <div className="flxca-stack">
          <Tick k="agentsDonations">{t('Agents can create donation records and match receipts')}</Tick>
          <Tick k="agentsCertificates">{t('Agents can create and send certificates')}</Tick>
          <Tick k="chipsBar">{t('Show quick reply bubbles above the message box')}</Tick>
        </div>
      </Block>
      <Block title={t('Donation messages')} lead={t('Ready texts sent to the person when a record is created (editable before sending). If left empty, the default text is used.')}>
        <Area k="msgDonationPending" rows={5} label={t('Awaiting payment (promised transfer)')} ph={f.ctx.defaults.msgDonationPending} />
        <Area k="msgDonationDone" rows={4} label={t('Donation received')} ph={f.ctx.defaults.msgDonationDone} />
        <Area k="msgReceipt" rows={3} label={t('Receipt confirmed')} ph={f.ctx.defaults.msgReceipt} />
        <Area k="bankText" rows={3} label={t('Bank details ({bank})')} ph={f.ctx.defaults.bankText || t('Recipient name, bank, IBAN')} note={t('If empty, the account in WooCommerce › Payments › Bank transfer is used.')} />
        <p className="flxca-small">{t('Variables: {first_name}, {name}, {donation}, {amount}, {quantity}, {bank}, {certificate_link}, {agent}, {brand}, {date}.')}</p>
      </Block>
    </>
  );
}
