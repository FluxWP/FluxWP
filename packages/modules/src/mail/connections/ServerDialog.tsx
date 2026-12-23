// Flux WPAPI: the state of the bridge, its public address, keep-alive and where it stores its data.
import { useEffect, useState, type FormEvent } from 'react';
import { Check, Loading } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ConfirmDialog, FieldGroup, FormDialog, Note } from '../../parts';
import { errorText, useMail } from '../common';
import { NO_STATUS, StatusText, useRest, type Conn, type Status } from './common';

interface ServerData {
  version?: string;
  baileys?: string;
  node?: string;
  store?: string;
  storeError?: string;
  lastKeepAlive?: string | number;
  keepAliveState?: { ok?: boolean; error?: string };
  ffmpeg?: boolean;
  publicUrl?: string;
  keepAlive?: boolean;
  db?: { driver?: string; host?: string; port?: number | string; database?: string; user?: string; passwordSet?: boolean; prefix?: string };
  locked?: { db?: boolean };
}

export function ServerDialog({ conn, onClose }: { conn: Conn; onClose: () => void }) {
  const { t, lang } = useMail();
  const rest = useRest();
  const [j, setJ] = useState<ServerData | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [st, setSt] = useState<Status>(NO_STATUS);
  const [f, setF] = useState({ publicUrl: '', keepAlive: false, driver: 'file', host: 'localhost', port: '3306', database: '', user: '', password: '', prefix: 'flxw_' });
  const take = (d: ServerData) => {
    setJ(d);
    const db = d.db ?? {};
    setF({
      publicUrl: d.publicUrl ?? '',
      keepAlive: !!d.keepAlive,
      driver: db.driver === 'mysql' ? 'mysql' : 'file',
      host: db.host || 'localhost',
      port: String(db.port || 3306),
      database: db.database ?? '',
      user: db.user ?? '',
      password: '',
      prefix: db.prefix || 'flxw_',
    });
  };
  useEffect(() => {
    rest<ServerData>('wa/' + conn.databaseId + '/server')
      .then(take)
      .catch((e) => setLoadErr(errorText(e, t('Error'))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const lock = !!j?.locked?.db;
  const was = j?.db?.driver || 'file';
  const payload = () => {
    const d: Record<string, unknown> = { publicUrl: f.publicUrl, keepAlive: f.keepAlive };
    if (!lock && (f.driver !== was || f.driver === 'mysql')) d.db = { driver: f.driver, host: f.host, port: f.port, database: f.database, user: f.user, password: f.password, prefix: f.prefix };
    return d;
  };
  // Confirm exactly the submitted settings, even if the parent dialog renders again.
  const [pendingStore, setPendingStore] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (saving || pendingStore) return;
    const d = payload();
    if (d.db && f.driver !== was) setPendingStore(d);
    else saveServer(d);
  };
  const saveServer = (d: Record<string, unknown>) => {
    setPendingStore(null);
    setSaving(true);
    setSt({ text: t('Please wait…'), kind: '' });
    rest<ServerData>('wa/' + conn.databaseId + '/server', d)
      .then((j2) => {
        take(j2);
        setSt({ text: t('OK'), kind: 'ok' });
      })
      .catch((er) => setSt({ text: t('Error') + ': ' + errorText(er, ''), kind: 'err' }))
      .finally(() => setSaving(false));
  };
  const testDb = () => {
    const d = payload();
    d.db = d.db ?? { driver: f.driver };
    d.test = true;
    setSt({ text: t('Trying…'), kind: '' });
    rest<{ ok: boolean; error?: string }>('wa/' + conn.databaseId + '/server', d)
      .then((r) => setSt(r.ok ? { text: t('Success'), kind: 'ok' } : { text: t('Error') + ': ' + (r.error ?? ''), kind: 'err' }))
      .catch((er) => setSt({ text: t('Error') + ': ' + errorText(er, ''), kind: 'err' }));
  };
  const field = (k: 'host' | 'port' | 'database' | 'user' | 'password' | 'prefix', label: string, type = 'text') => (
    <Field label={label}>
      <Input
        type={type}
        value={f[k]}
        disabled={lock}
        autoComplete={type === 'password' ? 'new-password' : 'off'}
        placeholder={k === 'password' && j?.db?.passwordSet ? t('Saved · type to change') : undefined}
        onChange={(e) => setF({ ...f, [k]: e.target.value })}
      />
    </Field>
  );
  const ka = j?.keepAliveState ?? {};
  const kaText = j?.lastKeepAlive ? new Date(j.lastKeepAlive).toLocaleString(lang) + (ka.ok === false ? ' · ' + (ka.error || t('Error')) : '') : t('none yet');
  return (
    <>
      <FormDialog title={t('Flux WPAPI server')} size="md" onClose={onClose}>
        {loadErr ? <Note kind="bad">{loadErr}</Note> : null}
        {!j && !loadErr ? <Loading /> : null}
        {j ? (
          <>
            <dl className="flxmail-dl">
              <dt>{t('Version')}</dt>
              <dd>{(j.version || '?') + ' · Baileys ' + (j.baileys || '?') + ' · Node ' + (j.node || '?')}</dd>
              <dt>{t('Data store')}</dt>
              <dd>
                {j.store === 'mysql' ? 'MySQL' : t('File')}
                {j.storeError ? (
                  <>
                    {' · '}
                    <span className="flxmail-bad">{j.storeError}</span>
                  </>
                ) : null}
              </dd>
              <dt>{t('Last keep-alive')}</dt>
              <dd>{kaText}</dd>
              <dt>{t('Voice message converter')}</dt>
              <dd>{j.ffmpeg ? t('Yes') : t('None')}</dd>
            </dl>
            <form className="flxpt-stack" onSubmit={submit}>
              <Field label={t('Bridge public address')} help={t('Keep-alive sends requests to this address. E.g. https://example.org')}>
                <Input type="url" value={f.publicUrl} placeholder="https://wa.ornek.com" onChange={(e) => setF({ ...f, publicUrl: e.target.value })} />
              </Field>
              <Check switch checked={f.keepAlive} onChange={(v) => setF({ ...f, keepAlive: v })}>
                {t("Keep awake (so Hostinger doesn't put the app to sleep)")}
              </Check>
              <FieldGroup title={t('Database')}>
                {lock ? <Note>{t("The database comes from the bridge's environment variables; it can't be changed here.")}</Note> : null}
                <Field label={t('Store')}>
                  <SelectField value={f.driver} disabled={lock} onValueChange={(next) => setF({ ...f, driver: next })}>
                    <SelectOption value="file">{t('File')}</SelectOption>
                    <SelectOption value="mysql">MySQL</SelectOption>
                  </SelectField>
                </Field>
                {f.driver === 'mysql' ? (
                  <div className="flxpt-fields">
                    {field('host', t('Server'))}
                    {field('port', t('Port'), 'number')}
                    {field('database', t('Database name'))}
                    {field('user', t('User'))}
                    {field('password', t('Password'), 'password')}
                    {field('prefix', t('Table prefix'))}
                  </div>
                ) : null}
                <p className="flxpt-muted">{t("The password is only sent to the bridge; it isn't stored in WordPress.")}</p>
              </FieldGroup>
              <div className="flxpt-row">
                <Button type="submit" disabled={saving}>
                  {t('Save')}
                </Button>
                <Button variant="outline" type="button" disabled={lock || saving} onClick={testDb}>
                  {t('Test database')}
                </Button>
                <StatusText s={st} />
              </div>
            </form>
          </>
        ) : null}
      </FormDialog>
      {pendingStore ? (
        <ConfirmDialog
          title={t('Store')}
          text={t("Changing the store closes the numbers' connections and they need a new QR scan. Continue?")}
          cancel={t('Cancel')}
          action={t('Save')}
          onConfirm={() => saveServer(pendingStore)}
          onClose={() => setPendingStore(null)}
        />
      ) : null}
    </>
  );
}
