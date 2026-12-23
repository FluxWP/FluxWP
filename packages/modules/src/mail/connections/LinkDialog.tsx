// Links a WhatsApp number: pick or create the account on the server, scan the QR (or type a code), done.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Field, Input } from '@fluxwp/ui/reui';
import { FieldGroup, FormDialog, Note } from '../../parts';
import { errorText, useMail } from '../common';
import { NO_STATUS, stateLabel, useRest, type Status, type WaState } from './common';

interface ConnectResult extends WaState {
  qr?: string;
  pairing?: string;
}
interface Account {
  name: string;
  me?: string;
  state?: string;
  used?: number;
}

export function LinkDialog({
  id,
  name,
  pick,
  number,
  onClose,
  onState,
  onLinked,
  onTest,
}: {
  id: number;
  name: string;
  pick: boolean;
  number: string;
  onClose: () => void;
  onState: (s: WaState) => void;
  onLinked: () => void;
  onTest: () => void;
}) {
  const { t } = useMail();
  const rest = useRest();
  const [msg, setMsg] = useState<Status>({ text: t('Please wait…'), kind: '' });
  const [qr, setQr] = useState('');
  const [pairing, setPairing] = useState('');
  const [done, setDone] = useState(false);
  const [rows, setRows] = useState<Account[] | null>(null);
  const [picking, setPicking] = useState(pick);
  const [pairOpen, setPairOpen] = useState(false);
  const [pairNum, setPairNum] = useState('');
  const [newName, setNewName] = useState('');
  const num = useRef(number);
  const timer = useRef(0);
  const tick = useRef(0);
  const alive = useRef(true);
  const newRef = useRef<HTMLInputElement>(null);

  const show = useCallback(
    (r: ConnectResult) => {
      if (r.state === 'open') {
        setQr('');
        setPairing('');
        setDone(true);
        setMsg({ text: t('Connected.') + (r.me ? ' ' + r.me : '') + (r.name ? ' (' + r.name + ')' : ''), kind: 'ok' });
        onState(r);
        window.clearTimeout(timer.current);
        return;
      }
      setDone(false);
      setQr(r.qr ?? '');
      setMsg({ text: r.qr ? t('Scan the QR with the phone.') : r.pairing ? t('Type this code in WhatsApp on the phone.') : t('Please wait…'), kind: '' });
      setPairing(r.pairing ?? '');
      if (r.pairing) setPairOpen(true);
    },
    [onState, t],
  );
  const fail = useCallback((e: unknown) => setMsg({ text: errorText(e, t('Error')), kind: 'err' }), [t]);
  const connect = useCallback(() => rest<ConnectResult>('wa/' + id + '/connect', { number: num.current }).then((r) => (alive.current && show(r), r)), [rest, id, show]);
  // The QR changes about every 20 s: the state every 5 s, a new QR every 4th round (the bridge's advice).
  const poll = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (!alive.current) return;
      tick.current++;
      const p: Promise<ConnectResult> =
        tick.current % 4 === 0 && !num.current
          ? connect()
          : rest<ConnectResult>('wa/' + id + '/state?fresh=1').then((s) => {
              if (alive.current && s.state === 'open') show(s);
              return s;
            });
      p.then((s) => {
        if (s && s.state !== 'open') poll();
      }).catch((e) => {
        fail(e);
        poll();
      });
    }, 5000);
  }, [connect, rest, id, show, fail]);
  const start = useCallback(() => {
    setPicking(false);
    setMsg({ text: t('Please wait…'), kind: '' });
    connect()
      .then((r) => {
        if (r && r.state !== 'open') poll();
      })
      .catch(fail);
  }, [connect, poll, fail, t]);
  const picker = useCallback(() => {
    setPicking(true);
    setRows(null);
    setMsg({ text: t('Please wait…'), kind: '' });
    rest<Account[]>('wa/' + id + '/instances')
      .then((r) => {
        if (!alive.current) return;
        setMsg(NO_STATUS);
        setRows(r);
      })
      .catch(fail);
  }, [rest, id, fail, t]);
  const link = (account: string) => {
    setMsg({ text: t('Please wait…'), kind: '' });
    rest('wa/' + id + '/instance', { name: account, number: '' })
      .then(() => {
        if (!alive.current) return;
        num.current = '';
        onLinked();
        start();
      })
      .catch(fail);
  };
  const byCode = () => {
    const n = pairNum.replace(/\D/g, '');
    if (!n) return;
    num.current = n;
    setMsg({ text: t('Please wait…'), kind: '' });
    connect()
      .then(() => poll())
      .catch(fail);
  };
  const create = () => {
    if (newName && newRef.current && !newRef.current.checkValidity()) {
      newRef.current.reportValidity();
      return;
    }
    link(newName.trim());
  };

  useEffect(() => {
    alive.current = true;
    if (pick) picker();
    else start();
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FormDialog
      title={name || 'WhatsApp'}
      size="md"
      onClose={onClose}
      footer={
        done ? (
          <>
            <Button variant="outline" type="button" onClick={onTest}>
              {t('Test')}
            </Button>
            <Button type="button" onClick={onClose}>
              {t('Finish')}
            </Button>
          </>
        ) : undefined
      }
    >
      {msg.text ? <Note kind={msg.kind === 'ok' ? 'ok' : msg.kind === 'err' ? 'bad' : 'info'}>{msg.text}</Note> : null}
      {done ? (
        <p>
          <strong>{t('Setup complete')}</strong>
          <br />
          <span className="flxpt-muted">{t('The number is connected. You can send a test message now or finish.')}</span>
        </p>
      ) : null}
      {picking ? (
        <>
          <p className="flxpt-muted">{t('Which WhatsApp account on the server should this connection use?')}</p>
          {rows && !rows.length ? <p>{t('No accounts on the server yet. Create a new one below.')}</p> : null}
          {rows?.length ? (
            <ul className="flxmail-list">
              {rows.map((row) => (
                <li key={row.name} className="flxmail-pickrow">
                  <span>
                    {row.name + (row.me ? ' · ' + row.me : '') + (row.state ? ' · ' + stateLabel(t, { state: row.state === 'connected' ? 'open' : row.state }) : '')}
                    {row.used ? <small> ({row.used === id ? t('current') : t('used by another connection')})</small> : null}
                  </span>
                  {row.used ? null : (
                    <Button variant="outline" size="sm" type="button" onClick={() => link(row.name)}>
                      {t('Use')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          <FieldGroup title={t('New account')}>
            <Field label={t('Account name (optional)')}>
              <Input ref={newRef} type="text" value={newName} pattern="[A-Za-z0-9][A-Za-z0-9_.\-]{0,63}" placeholder={t('created automatically')} onChange={(e) => setNewName(e.target.value)} />
            </Field>
            <div className="flxpt-row">
              <Button type="button" onClick={create}>
                {t('Create and connect')}
              </Button>
            </div>
          </FieldGroup>
        </>
      ) : null}
      {qr && !picking ? <img className="flxmail-qr" src={qr} alt={t('WhatsApp QR code')} width={264} height={264} /> : null}
      {pairing && !picking ? <p className="flxmail-code">{pairing.replace(/^(.{4})(.{4})$/, '$1-$2')}</p> : null}
      {qr && !picking && !done ? (
        <ol className="flxmail-steps">
          <li>{t('Open WhatsApp on the phone.')}</li>
          <li>{t('Settings › Linked devices › Link a device.')}</li>
          <li>{t('Scan this QR. The code refreshes by itself.')}</li>
        </ol>
      ) : null}
      {!picking && !done ? (
        <details className="flxmail-more" open={pairOpen} onToggle={(e) => setPairOpen(e.currentTarget.open)}>
          <summary>{t('Link with a code instead (phone number)')}</summary>
          <Field group label={t('Phone number')} help={t('Type this code in WhatsApp › Linked devices › Link a device › "Link with phone number instead".')}>
            <div className="flxmail-pair">
              <Input type="tel" value={pairNum} placeholder="905301234567" aria-label={t('Phone number')} onChange={(e) => setPairNum(e.target.value)} />
              <Button variant="outline" type="button" onClick={byCode}>
                {t('Get code')}
              </Button>
            </div>
          </Field>
        </details>
      ) : null}
    </FormDialog>
  );
}
