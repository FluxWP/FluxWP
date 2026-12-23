// Add a connection (pick a type, then its fields) or edit one. The fields of a type come from PHP.
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { MessageSquareText } from 'lucide-react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxMailConnectionSave } from '@fluxwp/graphql/operations';
import { Check } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Note, Section, StatusBadge, Steps } from '../../parts';
import { errorText, payloadError, useMail } from '../common';
import { BackLink } from './List';
import { CloudLimits } from './CloudDialog';
import { CHANNELS, NO_STATUS, obj, useRest, type Conn, type Data, type Nav, type Status, type Val } from './common';

type TypeField = Data['types'][number]['fields'][number];

const WhatsAppMark = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"
    />
  </svg>
);

export function TypePicker({ data, onPick, onCancel }: { data: Data; onPick: (type: string) => void; onCancel: () => void }) {
  const { t } = useMail();
  return (
    <>
      <BackLink nav={onCancel} />
      <Steps items={[t('Type'), t('Server and account'), t('Scan QR')]} current={0} />
      {CHANNELS.map(([ch, chLabel]) => (
        <Section key={ch} title={chLabel}>
          <div className="flxmail-types">
            {data.types
              .filter((x) => x.channel === ch)
              .map((x) => (
                <Button key={x.type} variant="outline" size={null} className="flxmail-type" asChild>
                  <a
                    href={'#/connections?edit=new&type=' + encodeURIComponent(x.type)}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey) return;
                      e.preventDefault();
                      onPick(x.type);
                    }}
                  >
                    <span className="flxmail-type__icon" data-channel={ch}>
                      {ch === 'sms' ? <MessageSquareText size={22} aria-hidden="true" /> : <WhatsAppMark />}
                    </span>
                    <span className="flxpt-cell">
                      <strong>{x.name}</strong>
                      <small>{x.desc}</small>
                      {x.countAll ? (
                        <StatusBadge tone={x.countOn ? 'ok' : undefined}>
                          {x.countOn ? t('Connected: %d').replace('%d', String(x.countOn)) : t('Not connected: %d').replace('%d', String(x.countAll))}
                        </StatusBadge>
                      ) : null}
                    </span>
                  </a>
                </Button>
              ))}
          </div>
        </Section>
      ))}
      <div className="flxpt-row">
        <Button variant="outline" type="button" onClick={onCancel}>
          {t('Cancel')}
        </Button>
      </div>
    </>
  );
}

export function ConnForm({
  data,
  conn,
  type: typeIn,
  copyId,
  onSaved,
  nav,
}: {
  data: Data;
  conn: Conn | null;
  type: string;
  copyId: number;
  onSaved: (r: { id: number; message: string; next: string; number: string }) => void;
  nav: Nav;
}) {
  const { t } = useMail();
  const rest = useRest();
  const save = useFlxMutation(FlxMailConnectionSave);
  const def = data.types.find((x) => x.type === typeIn) ?? data.types.find((x) => x.type === 'evolution') ?? data.types[0];
  const type = def?.type ?? typeIn;
  const evo = !!def?.evo;
  const copyRow = evo && !conn && copyId ? data.items.find((x) => x.databaseId === copyId && x.type === type) : undefined;
  const short = def?.name ?? type;
  // Saved servers of this type (new number): one is picked from the list; the last one is preselected.
  const servers = useMemo(() => {
    if (!evo || conn || copyRow) return [] as { id: number; host: string; n: number }[];
    const m = new Map<string, { id: number; host: string; n: number }>();
    data.items.forEach((o) => {
      const k = String(obj(o.config).base_url ?? '').replace(/\/+$/, '');
      if (o.type === type && k) m.set(k, { id: o.databaseId, host: o.host || k, n: (m.get(k)?.n ?? 0) + 1 });
    });
    return [...m.values()];
  }, [evo, conn, copyRow, data.items, type]);
  const [serverPick, setServerPick] = useState<string>(servers.length ? String(servers[servers.length - 1]!.id) : '');
  const initial = useMemo(() => {
    const v: Record<string, Val> = {};
    const cfg = obj(conn?.config);
    (def?.fields ?? []).forEach((f) => {
      if (f.type === 'heading' || f.type === 'password') return;
      const d = f.default;
      const start = typeof d === 'string' || typeof d === 'number' || typeof d === 'boolean' ? d : '';
      v[f.key] = conn ? (cfg[f.key] ?? start) : start;
    });
    return v;
  }, [def, conn]);
  const [vals, setVals] = useState<Record<string, Val>>(initial);
  const [pass, setPass] = useState<Record<string, string>>({});
  const [name, setName] = useState(conn?.name ?? (copyRow ? '' : short));
  const [active, setActive] = useState(conn ? conn.active : true);
  const [waNumber, setWaNumber] = useState('');
  const [box, setBox] = useState<Status>(NO_STATUS);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const passed = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  if (!def) return <Note kind="bad">{t('Unknown connection type.')}</Note>;

  const secrets = obj(conn?.secrets);
  const sameServer = !!copyRow || serverPick !== '';
  const serverKey = (k: string) => evo && (k === 'base_url' || k === 'api_key');
  /** Another server or key has to be tried again before it is saved. */
  const untested = () => {
    passed.current = false;
    setBox(NO_STATUS);
  };
  const set = (k: string, v: Val) => {
    if (serverKey(k)) untested();
    setVals((o) => ({ ...o, [k]: v }));
  };

  const render = (f: TypeField): ReactNode => {
    if (f.type === 'heading')
      return (
        <div key={f.key} className="flxpt-group">
          <h3>{f.label}</h3>
          {f.help ? <p className="flxpt-muted">{f.help}</p> : null}
        </div>
      );
    if (f.type === 'checkbox')
      return (
        <Check key={f.key} switch checked={!!vals[f.key] && vals[f.key] !== '0'} onChange={(on) => set(f.key, on ? 1 : 0)} note={f.help || undefined}>
          {f.label}
        </Check>
      );
    // The address and the key of a saved server are not asked again.
    if (serverKey(f.key) && sameServer) return null;
    const about = { label: f.label, help: f.help || undefined, required: f.required };
    if (f.type === 'select')
      return (
        <Field key={f.key} {...about}>
          <SelectField value={String(vals[f.key] ?? '')} onValueChange={(v) => set(f.key, v)}>
            {f.options.map((o) => (
              <SelectOption key={o.value} value={o.value}>
                {o.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
      );
    if (f.type === 'password') {
      const mask = String(secrets[f.key] ?? '');
      return (
        <Field key={f.key} {...about}>
          <Input
            type="password"
            value={pass[f.key] ?? ''}
            autoComplete="new-password"
            placeholder={mask ? mask + ' · ' + t('type to change') : ''}
            required={f.required && !mask}
            onChange={(e) => {
              if (serverKey(f.key)) untested();
              setPass((o) => ({ ...o, [f.key]: e.target.value }));
            }}
          />
        </Field>
      );
    }
    return (
      <Field key={f.key} {...about}>
        <Input
          type={f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'}
          value={String(vals[f.key] ?? '')}
          placeholder={f.placeholder}
          required={f.required}
          onChange={(e) => set(f.key, e.target.value)}
        />
      </Field>
    );
  };

  const main: ReactNode[] = [];
  const vis: ReactNode[] = [];
  const adv: ReactNode[] = [];
  def.fields.forEach((f) => {
    if (copyRow && serverKey(f.key)) return;
    if (f.required || (evo && !conn && f.key === 'instance')) {
      main.push(render(f));
      if (f.key === 'instance')
        main.push(
          <Field key="wa_number" label={t('Phone number (optional)')} help={t('Leave empty to scan the QR. If you enter it, a pairing code is shown next to the QR.')}>
            <Input type="tel" value={waNumber} placeholder="905301234567" autoComplete="off" onChange={(e) => setWaNumber(e.target.value)} />
          </Field>,
        );
    } else if (conn && (f.key === 'crm_heading' || f.key === 'crm_import')) vis.push(render(f));
    else adv.push(render(f));
  });
  if (conn)
    adv.push(
      <Check key="__active" switch checked={active} onChange={setActive}>
        {t('Active')}
      </Check>,
    );

  const tests = evo && !copyRow;
  const action = conn ? (tests ? t('Test and save') : t('Save')) : tests ? t('Test and continue') : evo ? t('Continue') : t('Save');
  const copyFrom = copyRow ? copyRow.databaseId : serverPick ? Number(serverPick) : 0;

  const doSave = async () => {
    setBusy(true);
    setErr('');
    const config: Record<string, Val> = { ...vals };
    Object.entries(pass).forEach(([k, v]) => (config[k] = v));
    try {
      const r = await save.mutateAsync({
        input: { id: conn?.databaseId ?? 0, type, name, config, active, copyFrom, waNumber: waNumber.replace(/\D/g, '') },
      });
      const p = r.flxMailConnectionSave;
      const e = payloadError(p?.errors);
      if (e || !p) {
        setErr(e ?? t('Something went wrong.'));
        setBusy(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      onSaved({ id: p.id ?? 0, message: p.message ?? '', next: p.next ?? 'list', number: p.number ?? '' });
    } catch (x) {
      setErr(errorText(x, t('Something went wrong.')));
      setBusy(false);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (formRef.current && !formRef.current.reportValidity()) return;
    // Server types: the address and API key are tried first; the form is saved only when they work.
    const hasServer = evo && def.fields.some((f) => f.key === 'base_url') && def.fields.some((f) => f.key === 'api_key') && !copyFrom;
    if (!hasServer || passed.current) return void doSave();
    setBusy(true);
    setBox({ text: t('Testing the server…'), kind: '' });
    try {
      const r = await rest<{ ok: boolean; error?: string; accounts?: number }>('wa-server-test', { base_url: String(vals.base_url ?? ''), api_key: pass.api_key ?? '', id: conn?.databaseId ?? 0 });
      if (!r.ok) {
        setBox({ text: r.error || t('Server unreachable'), kind: 'err' });
        setBusy(false);
        return;
      }
      passed.current = true;
      setBox({ text: t('Server and key work. Accounts on the server: %d.').replace('%d', String(r.accounts ?? 0)), kind: 'ok' });
      window.setTimeout(() => void doSave(), 700);
    } catch (x) {
      setBox({ text: errorText(x, t('Server unreachable')), kind: 'err' });
      setBusy(false);
    }
  };

  return (
    <>
      <BackLink nav={nav} />
      {err ? <Note kind="bad">{err}</Note> : null}
      {conn ? null : <Steps items={evo ? [t('Type'), t('Server and account'), t('Scan QR')] : [t('Type'), t('Details')]} current={1} />}
      <Section title={short} description={def.help} className="flxmail-narrow">
        <form ref={formRef} className="flxpt-stack" autoComplete="off" onSubmit={(e) => void onSubmit(e)}>
          {type === 'wacloud' ? <CloudLimits /> : null}
          <Field label={t('Connection name')}>
            <Input type="text" value={name} placeholder={short} onChange={(e) => setName(e.target.value)} />
          </Field>
          {servers.length ? (
            <Field label={t('Server')}>
              <SelectField
                value={serverPick}
                onValueChange={(v) => {
                  setServerPick(v);
                  untested();
                }}
              >
                {servers.map((sv) => (
                  <SelectOption key={sv.id} value={String(sv.id)}>
                    {t('%1$s · %2$d connection(s)').replace('%1$s', sv.host).replace('%2$d', String(sv.n))}
                  </SelectOption>
                ))}
                <SelectOption value="">{t('+ Add a new server')}</SelectOption>
              </SelectField>
            </Field>
          ) : null}
          {copyRow ? <Note>{t('Same server: %s. The address and API key are not asked again; the next step picks or creates the account.').replace('%s', copyRow.host)}</Note> : null}
          {main}
          {vis}
          {evo && box.text ? <Note kind={box.kind === 'ok' ? 'ok' : box.kind === 'err' ? 'bad' : 'info'}>{box.text}</Note> : null}
          {adv.length ? (
            <details className="flxmail-more">
              <summary>{t('Advanced settings')}</summary>
              <div className="flxpt-stack">{adv}</div>
            </details>
          ) : null}
          <div className="flxpt-row">
            <Button type="submit" disabled={busy}>
              {action}
            </Button>
            <Button variant="outline" type="button" onClick={() => nav(conn ? undefined : { edit: 'new' })}>
              {conn ? t('Cancel') : t('Back')}
            </Button>
          </div>
        </form>
      </Section>
    </>
  );
}
