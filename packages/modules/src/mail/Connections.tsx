// Communication › Connections: WhatsApp (Evolution, Flux WPAPI, OpenWA, GOWA, Cloud API) and SMS (Netgsm).
// The classic PHP page (1.34.4) and its admin.js dialogs, one to one: list grouped by server, type picker,
// add/edit form, QR / status, test, provider and server settings, Cloud API setup and delete. The list comes
// from GraphQL (preloaded by PHP); the dialogs use the flxi/v1 REST routes the classic page used.
// Routes (hash, the tab stays): connections, ?edit=new, ?edit=new&type=…(&copy=ID), ?edit=ID. Old links:
// ?wa_connect=ID(&wa_number=…) opens the QR dialog, ?wac_setup=ID the Cloud API setup.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxMailConnectionDefault, FlxMailConnectionDelete, FlxMailConnectionSave, FlxMailConnections } from '@fluxwp/graphql/operations';
import type { FlxMailConnectionsQuery } from '@fluxwp/graphql/types';
import { Check, Loading, Select } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Button, Card, CardHeader, CardTitle, Input, Label, NativeSelect, NativeSelectOption, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { errorText, MailDialog, payloadError, useMail } from './common';
import type { Translate } from './i18n';

type Data = FlxMailConnectionsQuery['flxMailConnections'];
type Conn = Data['items'][number];
type ConnType = Data['types'][number];
type Field = ConnType['fields'][number];
type Val = string | number | boolean;
interface WaState {
  state: string;
  me?: string;
  name?: string;
  error?: string;
}
type Kind = '' | 'ok' | 'err';
interface Status {
  text: string;
  kind: Kind;
}
const NO_STATUS: Status = { text: '', kind: '' };

type Open =
  | { kind: 'wa'; id: number; name: string; pick: boolean; number: string }
  | { kind: 'test'; conn: Conn }
  | { kind: 'prov'; conn: Conn }
  | { kind: 'server'; conn: Conn }
  | { kind: 'wac'; id: number; name: string }
  | { kind: 'del'; conn: Conn }
  | null;

/** JSON object from the FlxJSON scalar (PHP sends [] for an empty map). */
function obj(v: unknown): Record<string, Val> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, Val>) : {};
}

const isEvo = (type: string) => ['evolution', 'flxwpapi', 'openwa', 'gowa'].includes(type);

function stateLabel(t: Translate, s: WaState): string {
  const m: Record<string, string> = {
    open: t('Connected'),
    connecting: t('Waiting for QR'),
    close: t('Not connected'),
    missing: t('Not on the server'),
    error: t('Server unreachable'),
    new: t('No account yet'),
  };
  const label = m[s.state] ?? t('Status unknown');
  return s.state === 'open' && s.me ? label + ' · ' + s.me : label;
}

const WA_ICON = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"
    />
  </svg>
);
const SMS_ICON = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12a8 8 0 0 1-11.7 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12Z" />
    <path d="M8.5 11h7M8.5 14h4" />
  </svg>
);
const SCEN_ICON: Record<string, ReactNode> = {
  text: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 5h16v11H8l-4 4z" />
    </svg>
  ),
  image: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="M4 18l5-5 4 4 3-3 4 4" />
    </svg>
  ),
  audio: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  ),
  document: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
    </svg>
  ),
  template: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </svg>
  ),
};

function StatusText({ s, className = '' }: { s: Status; className?: string }) {
  return (
    <span className={'flxi-status' + (s.kind ? ' is-' + s.kind : '') + (className ? ' ' + className : '')} aria-live="polite">
      {s.text}
    </span>
  );
}

/** REST call of the classic page (flxi/v1); the host client adds the nonce (wp-admin) or the token (app). */
function useRest() {
  const host = useHost();
  return useCallback(
    <T,>(path: string, body?: unknown): Promise<T> => {
      const [p = '', q = ''] = path.split('?');
      const query: Record<string, string> = {};
      new URLSearchParams(q).forEach((v, k) => (query[k] = v));
      return host.client<T>('flxi/v1/' + p, body === undefined ? { method: 'GET', query } : { method: 'POST', body, query });
    },
    [host.client],
  );
}

export function ConnectionsPage({ qs }: { qs: string }) {
  const { t, go } = useMail();
  const rest = useRest();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxMailConnections, {});
  const params = useMemo(() => new URLSearchParams(qs), [qs]);
  const [live, setLive] = useState<Record<number, WaState>>({});
  const [open, setOpen] = useState<Open>(null);
  const [flash, setFlash] = useState<Status>(NO_STATUS);
  const data = q.data?.flxMailConnections;

  const reload = useCallback(() => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxMailConnections) }), [qc, scope]);
  const nav = useCallback((query?: Record<string, string>) => go('connections', query), [go]);
  const setState = useCallback((id: number, s: WaState) => setLive((m) => ({ ...m, [id]: s })), []);

  // Old addresses (?page=flxi-baglantilar&edit=…, &wa_connect=…) are read once; the address bar is cleaned so a reload does not repeat them.
  useEffect(() => {
    const u = new URL(window.location.href);
    let dirty = false;
    ['edit', 'type', 'copy', 'wa_connect', 'wa_number', 'wac_setup'].forEach((k) => {
      if (u.searchParams.has(k)) {
        u.searchParams.delete(k);
        dirty = true;
      }
    });
    if (dirty) window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
  }, []);

  // QR / setup asked by the route (after saving, from Flux Chat's line health, a notice link).
  const waAuto = params.get('wa_connect');
  const wacAuto = params.get('wac_setup');
  useEffect(() => {
    if (!data || (!waAuto && !wacAuto)) return;
    const id = Number(waAuto || wacAuto);
    const c = data.items.find((x) => x.databaseId === id);
    if (c && waAuto) setOpen({ kind: 'wa', id, name: c.name, pick: c.noInstance, number: (params.get('wa_number') ?? '').replace(/\D/g, '') });
    if (c && wacAuto) setOpen({ kind: 'wac', id, name: c.name });
    nav();
  }, [data, waAuto, wacAuto, params, nav]);

  // When the list opens, refresh the states once, one after another (Hostinger rate limit).
  const ids = useMemo(() => (data?.items ?? []).filter((c) => isEvo(c.type) || c.type === 'wacloud').map((c) => c.databaseId), [data]);
  const idsKey = ids.join(',');
  useEffect(() => {
    if (!idsKey) return;
    let alive = true;
    void ids.reduce(
      (p, id) =>
        p.then(() =>
          alive
            ? rest<WaState>('wa/' + id + '/state?fresh=1')
                .then((s) => alive && setState(id, s))
                .catch(() => {})
            : undefined,
        ),
      Promise.resolve() as Promise<unknown>,
    );
    return () => {
      alive = false;
    };
  }, [idsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (q.isError) return <p className="flxi-err">{errorText(q.error, t('Something went wrong.'))}</p>;
  if (!data) return <Loading />;

  const edit = params.get('edit') ?? '';
  const type = params.get('type') ?? '';
  const onSaved = (r: { id: number; message: string; next: string; number: string }) => {
    void reload();
    setFlash({ text: r.message, kind: 'ok' });
    nav();
    if (r.next === 'connect') {
      const c = data.items.find((x) => x.databaseId === r.id);
      setOpen({ kind: 'wa', id: r.id, name: c?.name ?? '', pick: !c || c.noInstance, number: r.number });
    } else if (r.next === 'wacSetup') setOpen({ kind: 'wac', id: r.id, name: '' });
  };

  let body: ReactNode;
  if (edit === 'new' && !type) body = <TypePicker data={data} onPick={(tp) => nav({ edit: 'new', type: tp })} onCancel={() => nav()} />;
  else if (edit) {
    const conn = edit === 'new' ? null : (data.items.find((c) => String(c.databaseId) === edit) ?? null);
    if (edit !== 'new' && !conn) body = <p className="flxi-err">{t('Connection not found.')}</p>;
    else body = <ConnForm key={qs} data={data} conn={conn} type={conn ? conn.type : type} copyId={Number(params.get('copy') ?? 0)} onSaved={onSaved} nav={nav} />;
  } else {
    body = <List data={data} live={live} setOpen={setOpen} setState={setState} reload={reload} flash={flash} setFlash={setFlash} nav={nav} />;
  }

  const close = () => setOpen(null);
  const liveOf = (id: number, c?: Conn): WaState => live[id] ?? { state: c?.state ?? '', me: '' };
  return (
    <div className="flxi-conns-page">
      {body}
      {open?.kind === 'wa' ? (
        <WaDialog
          key={open.id + (open.pick ? 'p' : '')}
          {...open}
          onClose={close}
          onState={(s) => setState(open.id, s)}
          onLinked={() => void reload()}
          onTest={() => {
            const c = data.items.find((x) => x.databaseId === open.id);
            setOpen(c ? { kind: 'test', conn: c } : null);
          }}
        />
      ) : null}
      {open?.kind === 'test' ? (
        <TestDialog conn={open.conn} label={data.types.find((x) => x.type === open.conn.type)?.label ?? open.conn.type} data={data} state={liveOf(open.conn.databaseId, open.conn).state} onClose={close} />
      ) : null}
      {open?.kind === 'prov' ? <ProviderDialog conn={open.conn} onClose={close} /> : null}
      {open?.kind === 'server' ? <ServerDialog key={open.conn.databaseId} conn={open.conn} onClose={close} /> : null}
      {open?.kind === 'wac' ? <WacDialog key={open.id} id={open.id} name={open.name || (data.items.find((x) => x.databaseId === open.id)?.name ?? '')} onClose={close} onState={(s) => setState(open.id, s)} /> : null}
      {open?.kind === 'del' ? (
        <DeleteDialog
          conn={open.conn}
          onClose={close}
          onDone={(msg, ok) => {
            close();
            setFlash({ text: msg, kind: ok ? 'ok' : 'err' });
            if (ok) void reload();
          }}
        />
      ) : null}
    </div>
  );
}

/* ---------------- List ---------------- */

function List({
  data,
  live,
  setOpen,
  setState,
  reload,
  flash,
  setFlash,
  nav,
}: {
  data: Data;
  live: Record<number, WaState>;
  setOpen: (o: Open) => void;
  setState: (id: number, s: WaState) => void;
  reload: () => Promise<unknown>;
  flash: Status;
  setFlash: (s: Status) => void;
  nav: (q?: Record<string, string>) => void;
}) {
  const { t } = useMail();
  const types = useMemo(() => Object.fromEntries(data.types.map((x) => [x.type, x])), [data.types]);
  const channels: [string, string][] = [
    ['whatsapp', 'WhatsApp'],
    ['sms', 'SMS'],
  ];
  return (
    <>
      {flash.text ? (
        <Alert className="flxi-notice" variant={flash.kind === 'err' ? 'destructive' : 'success'}>
          <AlertDescription>{flash.text}</AlertDescription>
          <Button variant="ghost" size="icon-sm" type="button" className="flxi-dismiss" aria-label={t('Close')} onClick={() => setFlash(NO_STATUS)}>
            <span aria-hidden="true">×</span>
          </Button>
        </Alert>
      ) : null}
      <div className="flxi-conn-top">
        <p className="flxi-muted">{t('Each row is one line. Press "Connect" to link a WhatsApp number or see its status.')}</p>
        <Button type="button" onClick={() => nav({ edit: 'new' })}>
          + {t('Add connection')}
        </Button>
      </div>
      {!data.items.length ? (
        <Card className="flxi-card flxi-empty">
          <CardTitle role="heading" aria-level={2} className="flxi-card__title">{t('No connections yet')}</CardTitle>
          <p className="flxi-muted">{t('Add a WhatsApp server or an SMS account to start sending.')}</p>
          <Button size="lg" type="button" onClick={() => nav({ edit: 'new' })}>
            + {t('Add connection')}
          </Button>
        </Card>
      ) : null}
      {channels.map(([ch, chLabel]) => {
        const list = data.items.filter((c) => c.channel === ch);
        if (!list.length) return null;
        // WhatsApp: grouped by server (numbers on the same server together).
        const groups = new Map<string, Conn[]>();
        list.forEach((c) => {
          const key = ch === 'whatsapp' ? (c.host ? c.type + '|' + c.host : c.type) : 'sms';
          groups.set(key, [...(groups.get(key) ?? []), c]);
        });
        return (
          <Card key={ch} className="flxi-card flxi-conns">
            <CardHeader className="flxi-card__head">
              <CardTitle role="heading" aria-level={2} className="flxi-card__title">
                {chLabel} <Badge radius="full" variant="secondary">{list.length}</Badge>
              </CardTitle>
            </CardHeader>
            {[...groups.entries()].map(([key, rows]) => {
              const first = rows[0]!;
              const evo = isEvo(first.type);
              const ul = (
                <ul className="flxi-list flxi-clist">
                  {rows.map((c) => (
                    <Row key={c.databaseId} c={c} label={types[c.type]?.label ?? c.type} live={live[c.databaseId]} setOpen={setOpen} setState={setState} reload={reload} setFlash={setFlash} nav={nav} />
                  ))}
                </ul>
              );
              if (ch !== 'whatsapp') return <Fragment key={key}>{ul}</Fragment>;
              return (
                <div key={key} className="flxi-server">
                  <div className="flxi-server__head">
                    <div>
                      <strong>{first.host || types[first.type]?.label || first.type}</strong> <span className="flxi-muted">{types[first.type]?.name ?? first.type}</span>
                    </div>
                    {evo ? (
                      <Button variant="link" size="sm" type="button" onClick={() => nav({ edit: 'new', type: first.type, copy: String(first.databaseId) })}>
                        + {t('Add account on this server')}
                      </Button>
                    ) : null}
                  </div>
                  {ul}
                </div>
              );
            })}
          </Card>
        );
      })}
      {data.certificates ? <p className="flxi-muted">{t('Flux Certificates sends WhatsApp and SMS through the active connections here; certificate emails use the corporate template.')}</p> : null}
    </>
  );
}

function Row({
  c,
  label,
  live,
  setOpen,
  setState,
  reload,
  setFlash,
  nav,
}: {
  c: Conn;
  label: string;
  live: WaState | undefined;
  setOpen: (o: Open) => void;
  setState: (id: number, s: WaState) => void;
  reload: () => Promise<unknown>;
  setFlash: (s: Status) => void;
  nav: (q?: Record<string, string>) => void;
}) {
  const { t } = useMail();
  const rest = useRest();
  const makeDefault = useFlxMutation(FlxMailConnectionDefault);
  const [menu, setMenu] = useState(false);
  const [st, setSt] = useState<Status>(NO_STATUS);
  const menuRef = useRef<HTMLDivElement>(null);
  const evo = isEvo(c.type);
  const cloud = c.type === 'wacloud';
  const state = live ?? { state: c.state, me: '' };
  const isOpen = state.state === 'open';

  useEffect(() => {
    if (!menu) return;
    const off = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('mousedown', off);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', off);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);

  const pick = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };
  const [confirmLogout, setConfirmLogout] = useState(false);
  const waAct = async (path: 'restart' | 'logout') => {
    setMenu(false);
    setConfirmLogout(false);
    setSt({ text: t('Please wait…'), kind: '' });
    try {
      const s = await rest<WaState>('wa/' + c.databaseId + '/' + path, {});
      setState(c.databaseId, s);
      setSt({ text: t('OK'), kind: 'ok' });
    } catch (e) {
      setSt({ text: t('Error') + ': ' + errorText(e, ''), kind: 'err' });
    }
  };
  const openWa = (forcePick: boolean) => setOpen({ kind: 'wa', id: c.databaseId, name: c.name, pick: forcePick || c.noInstance, number: '' });

  return (
    <li className={'flxi-row flxi-row--conn' + (c.active ? '' : ' is-off')}>
      <div className="flxi-row__main">
        <strong className="flxi-row__title">{c.name}</strong> {c.isDefault ? <Badge radius="full" variant="success-light">{t('Default')}</Badge> : null}
        {!c.active ? <Badge radius="full" variant="outline">{t('Disabled')}</Badge> : null}
        {evo || cloud ? (
          <Badge radius="full" variant={state.state === 'open' ? 'success-light' : state.state === 'connecting' ? 'warning-light' : ['error', 'missing'].includes(state.state) ? 'destructive-light' : 'secondary'} data-state={state.state} title={state.error || state.name || ''}>
            {live ? stateLabel(t, live) : c.stateLabel}
          </Badge>
        ) : null}
        {cloud && c.appSecretMissing ? (
          <>
            {' '}
            <Badge radius="full" variant="warning-light">{t('App Secret missing · webhook off')}</Badge>
          </>
        ) : null}
        <div className="flxi-row__desc">
          {c.detail}
          {c.testOk !== null ? (
            <>
              {' · '}
              <span className={c.testOk ? 'flxi-ok' : 'flxi-err'}>{c.testOk ? t('Test successful') : c.testError}</span>
            </>
          ) : null}
          {c.origin ? (
            <>
              {' · '}
              <span className="flxi-muted">{t('Migrated from Flux Certificates')}</span>
            </>
          ) : null}
        </div>
      </div>
      <div className="flxi-row__actions flxi-conn-test">
        {cloud ? (
          <Button type="button" onClick={() => setOpen({ kind: 'wac', id: c.databaseId, name: c.name })}>
            {t('Setup')}
          </Button>
        ) : null}
        {evo && !isOpen ? (
          <Button type="button" className="flxi-wa-connect-main" onClick={() => openWa(false)}>
            {t('Connect')}
          </Button>
        ) : null}
        <Button variant={(evo && isOpen) || !evo ? 'default' : 'outline'} type="button" className="flxi-test-open" onClick={() => setOpen({ kind: 'test', conn: c })}>
          {t('Test')}
        </Button>
        <div className="flxi-more" ref={menuRef}>
          <Button variant="outline" size="icon" type="button" aria-label={t('More actions')} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            ⋯
          </Button>
          {menu ? (
            <div className="flxi-more__menu" role="menu">
              <Button variant="ghost" size="sm" type="button" role="menuitem" onClick={pick(() => nav({ edit: String(c.databaseId) }))}>
                {t('Edit')}
              </Button>
              {evo ? (
                <>
                  <Button variant="ghost" size="sm" type="button" role="menuitem" onClick={pick(() => openWa(false))}>
                    {t('Status / reconnect (QR)')}
                  </Button>
                  <Button variant="ghost" size="sm" type="button" role="menuitem" onClick={pick(() => openWa(true))}>
                    {t('Change account (server list / new)')}
                  </Button>
                  {!c.noInstance ? (
                    <Button variant="ghost" size="sm" type="button" role="menuitem" onClick={pick(() => setOpen({ kind: 'prov', conn: c }))}>
                      {t('Provider settings')}
                    </Button>
                  ) : null}
                  <Button variant="ghost" size="sm" type="button" role="menuitem" onClick={() => void waAct('restart')}>
                    {t('Restart')}
                  </Button>
                  <Button variant="ghost" size="sm" type="button" role="menuitem" onClick={pick(() => setConfirmLogout(true))}>
                    {t('Log the number out')}
                  </Button>
                  {c.type === 'flxwpapi' ? (
                    <Button variant="ghost" size="sm" type="button" role="menuitem" onClick={pick(() => setOpen({ kind: 'server', conn: c }))}>
                      {t('Server settings')}
                    </Button>
                  ) : null}
                </>
              ) : null}
              {!c.isDefault ? (
                <Button variant="ghost" size="sm"
                  type="button"
                  role="menuitem"
                  onClick={pick(async () => {
                    try {
                      const r = await makeDefault.mutateAsync({ input: { id: c.databaseId } });
                      const err = payloadError(r.flxMailConnectionDefault?.errors);
                      setFlash(err ? { text: err, kind: 'err' } : { text: r.flxMailConnectionDefault?.message ?? '', kind: 'ok' });
                      void reload();
                    } catch (e) {
                      setFlash({ text: errorText(e, t('Something went wrong.')), kind: 'err' });
                    }
                  })}
                >
                  {t('Make default')}
                </Button>
              ) : null}
              <hr />
              <Button variant="ghost" size="sm" type="button" role="menuitem" className="flxi-danger" onClick={pick(() => setOpen({ kind: 'del', conn: c }))}>
                {t('Delete…')}
              </Button>
            </div>
          ) : null}
        </div>
        <StatusText s={st} />
      </div>
      {confirmLogout ? (
        <MailDialog className="flxi-confirm-dialog" title={t('Log the number out')} onClose={() => setConfirmLogout(false)}>
          <p>{t("Log the number out? Messages won't arrive; reconnecting needs a QR scan.")}</p>
          <div className="flxi-actions">
            <Button type="button" variant="outline" onClick={() => setConfirmLogout(false)}>{t('Cancel')}</Button>
            <Button type="button" variant="destructive" onClick={() => void waAct('logout')}>{t('Log the number out')}</Button>
          </div>
        </MailDialog>
      ) : null}
    </li>
  );
}

/* ---------------- Add: step 1, type ---------------- */

function Steps({ items }: { items: { label: string; state: 'done' | 'on' | '' }[] }) {
  return (
    <ol className="flxi-steps">
      {items.map((s, i) => (
        <li key={i} className={s.state === 'done' ? 'is-done' : s.state === 'on' ? 'is-on' : undefined}>
          <span>{s.state === 'done' ? '✓' : i + 1}</span> {s.label}
        </li>
      ))}
    </ol>
  );
}

function BackLink({ nav }: { nav: (q?: Record<string, string>) => void }) {
  const { t } = useMail();
  return (
    <p className="flxi-back">
      <Button variant="outline" type="button" onClick={() => nav()}>
        ← {t('Connections')}
      </Button>
    </p>
  );
}

function TypePicker({ data, onPick, onCancel }: { data: Data; onPick: (type: string) => void; onCancel: () => void }) {
  const { t } = useMail();
  const channels: [string, string][] = [
    ['whatsapp', 'WhatsApp'],
    ['sms', 'SMS'],
  ];
  return (
    <>
      <BackLink nav={onCancel} />
      <div className="flxi-wiz">
        <Steps
          items={[
            { label: t('Type'), state: 'on' },
            { label: t('Server and account'), state: '' },
            { label: t('Scan QR'), state: '' },
          ]}
        />
        {channels.map(([ch, chLabel]) => (
          <div key={ch}>
            <CardTitle role="heading" aria-level={2} className="flxi-card__title flxi-pick-h">{chLabel}</CardTitle>
            <div className="flxi-pick">
              {data.types
                .filter((x) => x.channel === ch)
                .map((x) => (
                  <Button key={x.type} variant="outline" className="flxi-pick__card" asChild>
                    <a
                      href={'#/connections?edit=new&type=' + encodeURIComponent(x.type)}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey) return;
                        e.preventDefault();
                        onPick(x.type);
                      }}
                    >
                      <span className={'flxi-pick__ic flxi-pick__ic--' + ch}>{ch === 'sms' ? SMS_ICON : WA_ICON}</span>
                      <span className="flxi-pick__txt">
                        <strong>{x.name}</strong>
                        <small>{x.desc}</small>
                        {x.countAll ? (
                          <Badge radius="full" variant={x.countOn ? 'success-light' : 'secondary'}>
                            {x.countOn ? t('Connected: %d').replace('%d', String(x.countOn)) : t('Not connected: %d').replace('%d', String(x.countAll))}
                          </Badge>
                        ) : null}
                      </span>
                    </a>
                  </Button>
                ))}
            </div>
          </div>
        ))}
        <p>
          <Button variant="outline" type="button" onClick={onCancel}>
            {t('Cancel')}
          </Button>
        </p>
      </div>
    </>
  );
}

/* ---------------- Add / edit: step 2, form ---------------- */

function CloudLimits() {
  const { t } = useMail();
  return (
    <Alert variant="info" role="note" className="flxmail-note">
      <strong>{t("What's different in Cloud API")}</strong>
      <ul>
        <li>{t("24-hour rule: if the person hasn't written in the last 24 hours, only a Meta-approved template can be sent.")}</li>
        <li>{t("No group messages: Call Center's team group mirror doesn't work on this line.")}</li>
        <li>{t("Sent messages can't be edited; past chats can't be imported.")}</li>
        <li>{t('"Typing…" only shows while replying to an incoming message.')}</li>
        <li>{t('Cost: template messages and replies beyond 1000 a month are charged by Meta.')}</li>
        <li>{t('No ban risk; the number can stay in the WhatsApp Business app on the phone too (coexistence).')}</li>
      </ul>
    </Alert>
  );
}

function ConnForm({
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
  nav: (q?: Record<string, string>) => void;
}) {
  const { t } = useMail();
  const rest = useRest();
  const save = useFlxMutation(FlxMailConnectionSave);
  const def = data.types.find((x) => x.type === typeIn) ?? data.types.find((x) => x.type === 'evolution') ?? data.types[0];
  const type = def?.type ?? typeIn;
  const evo = !!def?.evo;
  const copyRow = evo && !conn && copyId ? data.items.find((x) => x.databaseId === copyId && x.type === type) : undefined;
  const short = def?.name ?? type;
  // Saved servers of this type (new number): the select picks one; the last one is preselected, as the classic select did.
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
      v[f.key] = conn ? (cfg[f.key] ?? (typeof d === 'string' || typeof d === 'number' || typeof d === 'boolean' ? d : '')) : typeof d === 'string' || typeof d === 'number' || typeof d === 'boolean' ? d : '';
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
  if (!def) return <p className="flxi-err">{t('Unknown connection type.')}</p>;

  const secrets = obj(conn?.secrets);
  const sameServer = !!copyRow || serverPick !== '';
  const serverKey = (k: string) => evo && (k === 'base_url' || k === 'api_key');
  const set = (k: string, v: Val) => {
    if (serverKey(k)) {
      passed.current = false;
      setBox(NO_STATUS);
    }
    setVals((o) => ({ ...o, [k]: v }));
  };

  const render = (f: Field): ReactNode => {
    if (f.type === 'heading')
      return (
        <div key={f.key}>
          <h3 className="flxi-form-sub">{f.label}</h3>
          {f.help ? <p className="flxi-muted">{f.help}</p> : null}
        </div>
      );
    if (f.type === 'checkbox')
      return (
        <div key={f.key} className="flxi-field">
          <Check switch checked={!!vals[f.key] && vals[f.key] !== '0'} onChange={(on) => set(f.key, on ? 1 : 0)} note={f.help || undefined}>
            {f.label}
          </Check>
        </div>
      );
    const hide = serverKey(f.key) && sameServer;
    const head = (
      <span>
        {f.label}
        {f.required ? (
          <>
            {' '}
            <em aria-hidden="true">*</em>
          </>
        ) : null}
      </span>
    );
    let input: ReactNode;
    if (f.type === 'select') {
      input = <Select value={String(vals[f.key] ?? '')} onChange={(v) => set(f.key, v)} options={f.options.map((o) => ({ value: o.value, label: o.label }))} aria-label={f.label} />;
      return (
        <div key={f.key} className="flxi-field" hidden={hide}>
          {head}
          {input}
          {f.help ? <small>{f.help}</small> : null}
        </div>
      );
    }
    if (f.type === 'password') {
      const mask = String(secrets[f.key] ?? '');
      input = (
        <Input
          type="password"
          value={pass[f.key] ?? ''}
          autoComplete="new-password"
          placeholder={mask ? mask + ' · ' + t('type to change') : ''}
          required={f.required && !mask && !hide}
          onChange={(e) => {
            if (serverKey(f.key)) {
              passed.current = false;
              setBox(NO_STATUS);
            }
            setPass((o) => ({ ...o, [f.key]: e.target.value }));
          }}
        />
      );
    } else {
      input = (
        <Input
          type={f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'}
          value={String(vals[f.key] ?? '')}
          placeholder={f.placeholder}
          required={f.required && !hide}
          onChange={(e) => set(f.key, e.target.value)}
        />
      );
    }
    return (
      <Label key={f.key} className="flxi-field" hidden={hide}>
        {head}
        {input}
        {f.help ? <small>{f.help}</small> : null}
      </Label>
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
          <Label key="wa_number" className="flxi-field">
            <span>{t('Phone number (optional)')}</span>
            <Input type="tel" value={waNumber} placeholder="905301234567" autoComplete="off" onChange={(e) => setWaNumber(e.target.value)} />
            <small>{t('Leave empty to scan the QR. If you enter it, a pairing code is shown next to the QR.')}</small>
          </Label>,
        );
    } else if (conn && (f.key === 'crm_heading' || f.key === 'crm_import')) vis.push(render(f));
    else adv.push(render(f));
  });
  if (conn)
    adv.push(
      <div key="__active" className="flxi-field">
        <Check switch checked={active} onChange={setActive}>
          {t('Active')}
        </Check>
      </div>,
    );

  const go = !evo || copyRow ? (conn ? t('Save') : evo ? t('Continue') : t('Save')) : conn ? t('Test and save') : t('Test and continue');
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
      {err ? (
        <Alert variant="destructive" className="flxi-notice">
          <AlertDescription>{err}</AlertDescription>
        </Alert>
      ) : null}
      {!conn ? (
        <div className="flxi-wiz">
          <Steps items={[{ label: t('Type'), state: 'done' }, { label: evo ? t('Server and account') : t('Details'), state: 'on' }, ...(evo ? [{ label: t('Scan QR'), state: '' as const }] : [])]} />
        </div>
      ) : null}
      <Card className="flxi-card flxi-narrow">
        <form ref={formRef} className="flxi-connform" autoComplete="off" onSubmit={(e) => void onSubmit(e)} noValidate={false}>
          <CardTitle role="heading" aria-level={2} className="flxi-card__title">{short}</CardTitle>
          <p className="flxi-muted">{def.help}</p>
          {type === 'wacloud' ? <CloudLimits /> : null}
          <Label className="flxi-field">
            <span>{t('Connection name')}</span>
            <Input type="text" value={name} placeholder={short} onChange={(e) => setName(e.target.value)} />
          </Label>
          {servers.length ? (
            <div className="flxi-field">
              <span>{t('Server')}</span>
              <Select
                value={serverPick}
                onChange={(v) => {
                  setServerPick(v);
                  passed.current = false;
                  setBox(NO_STATUS);
                }}
                options={[...servers.map((sv) => ({ value: String(sv.id), label: t('%1$s · %2$d connection(s)').replace('%1$s', sv.host).replace('%2$d', String(sv.n)) })), { value: '', label: t('+ Add a new server') }]}
                aria-label={t('Server')}
              />
            </div>
          ) : null}
          {copyRow ? <Alert variant="info" role="note" className="flxmail-note">{t('Same server: %s. The address and API key are not asked again; the next step picks or creates the account.').replace('%s', copyRow.host)}</Alert> : null}
          {main}
          {vis}
          {evo && box.text ? (
            <div className={'flxi-testbox' + (box.kind === 'ok' ? ' is-ok' : box.kind === 'err' ? ' is-err' : '')} aria-live="polite">
              {box.text}
            </div>
          ) : null}
          {adv.length ? (
            <details className="flxi-adv">
              <summary>{t('Advanced settings')}</summary>
              <div className="flxi-adv__body">{adv}</div>
            </details>
          ) : null}
          <div className="flxi-actions">
            <Button size="lg" type="submit" disabled={busy}>
              {go}
            </Button>{' '}
            <Button variant="outline" size="lg" type="button" onClick={() => nav(conn ? undefined : { edit: 'new' })}>
              {conn ? t('Cancel') : t('Back')}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}

/* ---------------- QR / status / account picker ---------------- */

interface ConnectResult extends WaState {
  qr?: string;
  pairing?: string;
}

function WaDialog({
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
  const [rows, setRows] = useState<{ name: string; me?: string; state?: string; used?: number }[] | null>(null);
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
    rest<{ name: string; me?: string; state?: string; used?: number }[]>('wa/' + id + '/instances')
      .then((r) => {
        if (!alive.current) return;
        setMsg(NO_STATUS);
        setRows(r);
      })
      .catch(fail);
  }, [rest, id, fail, t]);
  const link = (nm: string, number: string) => {
    setMsg({ text: t('Please wait…'), kind: '' });
    rest('wa/' + id + '/instance', { name: nm, number })
      .then(() => {
        if (!alive.current) return;
        num.current = number;
        onLinked();
        start();
      })
      .catch(fail);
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
    <MailDialog title={name || 'WhatsApp'} onClose={onClose}>
      <div className="flxi-wa">
        <p className={'flxi-wa__state' + (msg.kind === 'ok' ? ' is-ok' : msg.kind === 'err' ? ' is-err' : '')} aria-live="polite">
          {msg.text}
        </p>
        {picking ? (
          <div className="flxi-wa__pick">
            <p className="flxi-muted">{t('Which WhatsApp account on the server should this connection use?')}</p>
            <ul className="flxi-wa__list">
              {rows && !rows.length ? <li className="flxi-muted">{t('No accounts on the server yet. Create a new one below.')}</li> : null}
              {(rows ?? []).map((row) => (
                <li key={row.name}>
                  <span>{row.name + (row.me ? ' · ' + row.me : '') + (row.state ? ' · ' + stateLabel(t, { state: row.state === 'connected' ? 'open' : row.state }) : '')}</span>
                  {row.used && row.used !== id ? (
                    <small className="flxi-muted"> ({t('used by another connection')})</small>
                  ) : row.used === id ? (
                    <small className="flxi-muted"> ({t('current')})</small>
                  ) : (
                    <Button variant="outline" type="button" onClick={() => link(row.name, '')}>
                      {t('Use')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            <fieldset className="flxi-wa__new">
              <legend>{t('New account')}</legend>
              <Label className="flxi-field">
                <span>{t('Account name (optional)')}</span>
                <Input ref={newRef} type="text" value={newName} pattern="[A-Za-z0-9][A-Za-z0-9_.\-]{0,63}" placeholder={t('created automatically')} onChange={(e) => setNewName(e.target.value)} />
              </Label>
              <Button
                type="button"
                onClick={() => {
                  if (newName && newRef.current && !newRef.current.checkValidity()) {
                    newRef.current.reportValidity();
                    return;
                  }
                  link(newName.trim(), '');
                }}
              >
                {t('Create and connect')}
              </Button>
            </fieldset>
          </div>
        ) : null}
        <div className="flxi-wa__qr">
          {qr && !picking ? <img src={qr} alt={t('WhatsApp QR code')} width={264} height={264} /> : null}
          {pairing && !picking ? <div className="flxi-wa__code">{pairing.replace(/^(.{4})(.{4})$/, '$1-$2')}</div> : null}
        </div>
        {done ? (
          <div className="flxi-wa__done">
            <p>
              <strong>{t('Setup complete')}</strong>
              <br />
              <span className="flxi-muted">{t('The number is connected. You can send a test message now or finish.')}</span>
            </p>
            <div className="flxi-actions">
              <Button variant="outline" type="button" onClick={onTest}>
                {t('Test')}
              </Button>{' '}
              <Button type="button" onClick={onClose}>
                {t('Finish')}
              </Button>
            </div>
          </div>
        ) : null}
        {qr && !picking && !done ? (
          <ol className="flxi-wa__steps">
            <li>{t('Open WhatsApp on the phone.')}</li>
            <li>{t('Settings › Linked devices › Link a device.')}</li>
            <li>{t('Scan this QR. The code refreshes by itself.')}</li>
          </ol>
        ) : null}
        {!picking && !done ? (
          <details className="flxi-wa__pair" open={pairOpen} onToggle={(e) => setPairOpen((e.target as HTMLDetailsElement).open)}>
            <summary>{t('Link with a code instead (phone number)')}</summary>
            <div className="flxi-wa__pairrow">
              <Input type="tel" value={pairNum} placeholder="905301234567" aria-label={t('Phone number')} onChange={(e) => setPairNum(e.target.value)} />
              <Button variant="outline"
                type="button"
                onClick={() => {
                  const n = pairNum.replace(/\D/g, '');
                  if (!n) return;
                  num.current = n;
                  setMsg({ text: t('Please wait…'), kind: '' });
                  connect()
                    .then(() => poll())
                    .catch(fail);
                }}
              >
                {t('Get code')}
              </Button>
            </div>
            <small>{t('Type this code in WhatsApp › Linked devices › Link a device › "Link with phone number instead".')}</small>
          </details>
        ) : null}
      </div>
    </MailDialog>
  );
}

/* ---------------- Test ---------------- */

interface Tpl {
  name: string;
  lang: string;
  status: string;
  category?: string;
  body?: string;
  params: number;
}

const lsGet = (k: string) => {
  try {
    return localStorage.getItem(k) ?? '';
  } catch {
    return '';
  }
};
const lsSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};
const clock = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};

function TestDialog({ conn, label, data, state, onClose }: { conn: Conn; label: string; data: Data; state: string; onClose: () => void }) {
  const { t } = useMail();
  const rest = useRest();
  const scen = conn.scenarios.length ? conn.scenarios : ['text'];
  const wa = conn.type !== 'netgsm' && scen.length > 1;
  const site = data.siteName;
  const [sel, setSel] = useState<Record<string, boolean>>({ text: true });
  const [to, setTo] = useState(() => lsGet('flxi-test-to'));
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

  const bubble = (k: string) => {
    const r = res[k];
    let inner: ReactNode = null;
    if (k === 'text') inner = <div className="flxi-bubble__text">{text}</div>;
    else if (k === 'image')
      inner = (
        <>
          <img src={data.sampleImage} alt="" className="flxi-bubble__img" />
          {cap ? <div className="flxi-bubble__text">{cap}</div> : null}
        </>
      );
    else if (k === 'audio') inner = <audio controls preload="none" src={data.sampleAudio} />;
    else if (k === 'document')
      inner = (
        <>
          <div className="flxi-bubble__doc">
            {SCEN_ICON.document}
            <div>
              <strong>test-belgesi.pdf</strong>
              <small>{t('1 page · PDF')}</small>
            </div>
          </div>
          {cap ? <div className="flxi-bubble__text">{cap}</div> : null}
        </>
      );
    else if (k === 'template') inner = <div className="flxi-bubble__text">{cur ? tplText() : <em>{t('Choose a template')}</em>}</div>;
    return (
      <div key={k} className={'flxi-bubble flxi-bubble--' + k + (r?.st === 'sending' ? ' is-sending' : r?.st === 'ok' ? ' is-ok' : r?.st === 'err' ? ' is-err' : '')}>
        {inner}
        <span className="flxi-bubble__meta">
          {clock()}{' '}
          <span data-tick title={r?.st === 'ok' ? t('Sent') : r?.st === 'err' ? t('Error') : undefined}>
            {r?.st === 'sending' ? '🕓' : r?.st === 'ok' ? '✓✓' : r?.st === 'err' ? '✕' : ''}
          </span>
        </span>
        {r?.st === 'err' ? <div className="flxi-bubble__err">{r.error || t('Error')}</div> : null}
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
    lsSet('flxi-test-to', num);
    setSending(true);
    setRes({});
    let okN = 0;
    for (let i = 0; i < list.length; i++) {
      const k = list[i]!;
      setRes((m) => ({ ...m, [k]: { st: 'sending' } }));
      setSum({ text: t('Sending…') + ' ' + (i + 1) + '/' + list.length, kind: '' });
      const data: Record<string, unknown> = { id: conn.databaseId, to: num, scenario: k, text, caption: cap };
      if (k === 'template' && cur) data.template = { name: cur.name, lang: cur.lang, params: tplParams };
      const r = await rest<{ ok: boolean; error?: string }>('connection-test', data).catch((e: unknown) => ({ ok: false, error: errorText(e, t('Error')) }));
      if (r.ok) okN++;
      setRes((m) => ({ ...m, [k]: r.ok ? { st: 'ok' } : { st: 'err', error: r.error } }));
    }
    setSum({ text: t('%1$d / %2$d sent.').replace('%1$d', String(okN)).replace('%2$d', String(list.length)) + (okN ? ' ' + t('Check the phone.') : ''), kind: okN === list.length ? 'ok' : 'err' });
    setSending(false);
  };

  return (
    <MailDialog title={t('Test') + ' · ' + conn.name} className="flxi-test-dialog" onClose={onClose}>
      <div className="flxi-wa flxi-test">
        <p className="flxi-muted flxi-test__sub">{label}</p>
        <div className="flxi-test__check">
          <Button variant="outline"
            type="button"
            disabled={checking}
            onClick={() => {
              setChecking(true);
              setCheck({ text: t('Trying…'), kind: '' });
              rest<{ ok: boolean; error?: string }>('connection-test', { id: conn.databaseId, to: '' })
                .then((r) => setCheck(r.ok ? { text: t('Success'), kind: 'ok' } : { text: t('Error') + ': ' + (r.error ?? ''), kind: 'err' }))
                .catch((e) => setCheck({ text: t('Error') + ': ' + errorText(e, ''), kind: 'err' }))
                .finally(() => setChecking(false));
            }}
          >
            {t('Check connection')}
          </Button>{' '}
          <StatusText s={check} />
          <small className="flxi-muted">{t('Sends no message; only checks the connection.')}</small>
        </div>
        {wa && conn.type !== 'wacloud' && state && state !== 'open' ? (
          <Alert variant="warning" role="note" className="flxmail-note">{t('The number is not connected; messages will not go out. Scan the QR with "Connect" first.')}</Alert>
        ) : null}
        {conn.type === 'wacloud' ? (
          <Alert variant="info" role="note" className="flxmail-note">
            {t(
              '24-hour rule: if the person has not written to this line in the last 24 hours, text, image, audio and documents will not go out; only approved templates. Send a message to this line from that number first.',
            )}
          </Alert>
        ) : null}
        {!wa ? <Alert variant="info" role="note" className="flxmail-note">{t('SMS is paid; each message is deducted from the balance.')}</Alert> : null}
        <div className="flxi-test__grid">
          <div className="flxi-test__form">
            <Label className="flxi-field">
              <span>{t('Recipient number')}</span>
              <Input ref={toRef} type="tel" inputMode="tel" placeholder="905301234567" value={to} onChange={(e) => setTo(e.target.value)} />
              <small className="flxi-muted">{t('With country code, e.g. 905301234567. Messages go to this number.')}</small>
            </Label>
            {wa ? (
              <fieldset className="flxi-test__scen">
                <legend>{t('What to send?')}</legend>
                {scen.map((k) => (
                  <Label key={k} className="flxi-chip">
                    <input
                      type="checkbox"
                      value={k}
                      checked={!!sel[k]}
                      onChange={(e) => {
                        setSel((m) => ({ ...m, [k]: e.target.checked }));
                        if (k === 'template' && e.target.checked) loadTpls();
                      }}
                    />
                    {SCEN_ICON[k] ?? null}
                    <span>{{ text: t('Text'), image: t('Image'), audio: t('Voice message'), document: t('Document (PDF)'), template: t('Layout') }[k] ?? k}</span>
                  </Label>
                ))}
              </fieldset>
            ) : null}
            {sel.text ? (
              <Label className="flxi-field">
                <span>{t('Message text')}</span>
                <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
              </Label>
            ) : null}
            {sel.image || sel.document ? (
              <Label className="flxi-field">
                <span>{t('Image / document caption')}</span>
                <Input type="text" value={cap} onChange={(e) => setCap(e.target.value)} />
              </Label>
            ) : null}
            {scen.includes('template') && sel.template ? (
              <div className="flxi-field">
                <span>{t('Layout')}</span>
                {tpls && tpls.length > 8 ? (
                  <Input type="search" value={tplFilter} placeholder={t('Choose a template')} aria-label={t('Choose a template')} onChange={(e) => setTplFilter(e.target.value)} />
                ) : null}
                <NativeSelect
                  value={tpl}
                  onChange={(e) => {
                    const v = e.target.value;
                    setTpl(v);
                    const n = v === '' || !tpls ? 0 : (tpls[Number(v)]?.params ?? 0);
                    setTplParams(Array.from({ length: n }, () => ''));
                  }}
                  aria-label={t('Layout')}
                >
                  <NativeSelectOption value="">{tpls ? t('Choose a template') : t('Loading templates…')}</NativeSelectOption>
                  {(tpls ?? []).map((x, i) => String(i) === tpl || (x.name + ' ' + x.lang).toLowerCase().includes(tplFilter.trim().toLowerCase()) ? (
                    <NativeSelectOption key={i} value={String(i)}>{x.name} · {x.lang}</NativeSelectOption>
                  ) : null)}
                </NativeSelect>
                <div data-tpl-params>
                  {tplParams.map((v, i) => (
                    <Input key={i} type="text" value={v} placeholder={t('Variable {{%d}}').replace('%d', String(i + 1))} onChange={(e) => setTplParams((p) => p.map((x, j) => (j === i ? e.target.value : x)))} />
                  ))}
                </div>
                <StatusText s={tplSt} />
              </div>
            ) : null}
          </div>
          <div className="flxi-test__phone">
            <div className="flxi-test__phonehead">
              {t('Preview')}
              {wa ? '' : ' · ' + t('SMS')}
            </div>
            <div className={'flxi-test__chat' + (wa ? '' : ' is-sms')}>{list.length ? list.map(bubble) : <p className="flxi-muted">{t('Pick at least one scenario.')}</p>}</div>
          </div>
        </div>
        <div className="flxi-test__foot">
          <StatusText s={sum} />
          <Button type="button" disabled={!list.length || sending} onClick={() => void send()}>
            {list.length > 1 ? t('Send %d messages').replace('%d', String(list.length)) : t('Send')}
          </Button>
        </div>
      </div>
    </MailDialog>
  );
}

/* ---------------- Provider settings ---------------- */

const PROV_KEYS = ['rejectCall', 'groupsIgnore', 'alwaysOnline', 'readMessages', 'readStatus', 'syncFullHistory'] as const;
type ProvKey = (typeof PROV_KEYS)[number];
interface ProvData {
  settings: (Record<ProvKey, boolean> & { msgCall: string }) | null;
  webhook: { enabled: boolean; url: string; webhookByEvents: boolean; webhookBase64: boolean; events: string[] } | null;
  events: string[];
  applied?: string[] | null;
  canImport: boolean;
}

function ProviderDialog({ conn, onClose }: { conn: Conn; onClose: () => void }) {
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
  const row = (key: string, label: string, help: string, on: boolean, disabled: boolean, set: (v: boolean) => void, code = false) => (
    <div key={key} className={'flxi-prov__row' + (code ? ' flxi-prov__row--ev' : '') + (disabled ? ' is-off' : '')}>
      <Check switch checked={on} disabled={disabled} onChange={set} note={[help, disabled ? t('Not supported by this provider') : ''].filter(Boolean).join(' ') || undefined}>
        {code ? <code>{label}</code> : <strong>{label}</strong>}
      </Check>
    </div>
  );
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
  return (
    <MailDialog title={t('Provider settings') + ' · ' + conn.name} className="flxi-prov-dialog" onClose={onClose}>
      <div className="flxi-wa">
        {loadErr ? <p className="flxi-err">{loadErr}</p> : null}
        {!j && !loadErr ? <p className="flxi-muted">{t('Please wait…')}</p> : null}
        {j ? (
          <>
            <form onSubmit={submit}>
              <h3 className="flxi-prov__h">{t('Instance settings')}</h3>
              {!s ? (
                <p className="flxi-muted">{t('This server does not expose instance settings; they cannot be changed from here.')}</p>
              ) : (
                <>
                  {PROV_KEYS.map((k) => row(k, LBL[k][0], LBL[k][1], !!s[k], off(k), (v) => setS({ ...s, [k]: v })))}
                  <Label className="flxi-field">
                    <span>{t('Message sent when a call is rejected')}</span>
                    <Input type="text" value={s.msgCall ?? ''} disabled={off('rejectCall')} onChange={(e) => setS({ ...s, msgCall: e.target.value })} />
                  </Label>
                </>
              )}
              <h3 className="flxi-prov__h">{t('Webhook')}</h3>
              {!h ? (
                <p className="flxi-muted">{t('This server does not expose webhook settings.')}</p>
              ) : (
                <>
                  <Alert variant="info" role="note" className="flxmail-note">{t('Flux Chat sets this address itself; changing it or the events can stop incoming messages.')}</Alert>
                  {row('w_enabled', t('Enabled'), '', h.enabled, false, (v) => setH({ ...h, enabled: v }))}
                  <Label className="flxi-field">
                    <span>{t('URL')}</span>
                    <Input type="url" value={h.url} onChange={(e) => setH({ ...h, url: e.target.value })} />
                  </Label>
                  {row('w_byEvents', t('Webhook by events'), t('Add the event name to the end of the URL.'), h.webhookByEvents, false, (v) => setH({ ...h, webhookByEvents: v }))}
                  {row('w_base64', t('Media as base64'), t('Send media data inside the webhook.'), h.webhookBase64, false, (v) => setH({ ...h, webhookBase64: v }))}
                  <div className="flxi-prov__ev">
                    <div className="flxi-prov__evh">
                      <strong>{t('Events')}</strong>
                      <span>
                        <Button variant="outline" type="button" onClick={() => setH({ ...h, events: [...j.events] })}>
                          {t('Mark all')}
                        </Button>{' '}
                        <Button variant="outline" type="button" onClick={() => setH({ ...h, events: [] })}>
                          {t('Unmark all')}
                        </Button>
                      </span>
                    </div>
                    {j.events.map((ev) => row(ev, ev, '', h.events.includes(ev), false, (v) => setH({ ...h, events: v ? [...h.events, ev] : h.events.filter((x) => x !== ev) }), true))}
                  </div>
                </>
              )}
              <div className="flxi-actions">
                <Button type="submit" disabled={!s && !h}>
                  {t('Save')}
                </Button>{' '}
                <StatusText s={st} />
              </div>
            </form>
            <h3 className="flxi-prov__h">{t('Actions')}</h3>
            <div className="flxi-prov__row">
              <span className="flxi-prov__txt">
                <strong>{t('Import past chats')}</strong>
                <small>{j.canImport ? t('Fetches the latest chats and messages from the server into Flux Chat.') : t('Importing past chats needs Flux Chat.')}</small>
              </span>
              <Button variant="outline"
                type="button"
                disabled={!j.canImport || importing}
                onClick={() => {
                  setImporting(true);
                  setIst({ text: t('Importing… this can take a minute.'), kind: '' });
                  rest('wa/' + conn.databaseId + '/import', { chats: 50 })
                    .then(() => setIst({ text: t('Past chats imported.'), kind: 'ok' }))
                    .catch((er) => setIst({ text: t('Error') + ': ' + errorText(er, ''), kind: 'err' }))
                    .finally(() => setImporting(false));
                }}
              >
                {t('Import past chats')}
              </Button>
            </div>
            <StatusText s={ist} />
          </>
        ) : null}
      </div>
    </MailDialog>
  );
}

/* ---------------- Flux WPAPI server settings ---------------- */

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

function ServerDialog({ conn, onClose }: { conn: Conn; onClose: () => void }) {
  const { t } = useMail();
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
  const field = (k: keyof typeof f, label: string, type = 'text') => (
    <Label className="flxi-field">
      <span>{label}</span>
      <Input
        type={type}
        value={String(f[k])}
        autoComplete={type === 'password' ? 'new-password' : 'off'}
        placeholder={k === 'password' && j?.db?.passwordSet ? t('Saved · type to change') : undefined}
        onChange={(e) => setF({ ...f, [k]: e.target.value })}
      />
    </Label>
  );
  const ka = j?.keepAliveState ?? {};
  const kaText = j?.lastKeepAlive ? new Date(j.lastKeepAlive).toLocaleString() + (ka.ok === false ? ' · ' + (ka.error || t('Error')) : '') : t('none yet');
  return (
    <MailDialog title={t('Flux WPAPI server')} onClose={onClose}>
      <div className="flxi-wa">
        {loadErr ? <p className="flxi-err">{loadErr}</p> : null}
        {!j && !loadErr ? <p className="flxi-muted">{t('Please wait…')}</p> : null}
        {j ? (
          <>
            <dl className="flxi-dl flxi-wa__info">
              <dt>{t('Version')}</dt>
              <dd>{(j.version || '?') + ' · Baileys ' + (j.baileys || '?') + ' · Node ' + (j.node || '?')}</dd>
              <dt>{t('Data store')}</dt>
              <dd>
                {j.store === 'mysql' ? 'MySQL' : t('File')}
                {j.storeError ? (
                  <>
                    {' · '}
                    <span className="flxi-err">{j.storeError}</span>
                  </>
                ) : null}
              </dd>
              <dt>{t('Last keep-alive')}</dt>
              <dd>{kaText}</dd>
              <dt>{t('Voice message converter')}</dt>
              <dd>{j.ffmpeg ? t('Yes') : t('None')}</dd>
            </dl>
            <form className="flxi-wa__form" onSubmit={submit}>
              <Label className="flxi-field">
                <span>{t('Bridge public address')}</span>
                <Input type="url" value={f.publicUrl} placeholder="https://wa.ornek.com" onChange={(e) => setF({ ...f, publicUrl: e.target.value })} />
                <small>{t('Keep-alive sends requests to this address. E.g. https://example.org')}</small>
              </Label>
              <div className="flxi-field">
                <Check checked={f.keepAlive} onChange={(v) => setF({ ...f, keepAlive: v })}>
                  {t("Keep awake (so Hostinger doesn't put the app to sleep)")}
                </Check>
              </div>
              <fieldset className="flxi-wa__db" disabled={lock}>
                <legend>{t('Database')}</legend>
                {lock ? <p className="flxi-muted">{t("The database comes from the bridge's environment variables; it can't be changed here.")}</p> : null}
                <div className="flxi-field">
                  <span>{t('Store')}</span>
                  <NativeSelect value={f.driver} disabled={lock} onChange={(e) => setF({ ...f, driver: e.target.value })} aria-label={t('Store')}>
                    <NativeSelectOption value="file">{t('File')}</NativeSelectOption>
                    <NativeSelectOption value="mysql">MySQL</NativeSelectOption>
                  </NativeSelect>
                </div>
                {f.driver === 'mysql' ? (
                  <div className="flxi-grid2">
                    {field('host', t('Server'))}
                    {field('port', 'Port', 'number')}
                    {field('database', t('Database name'))}
                    {field('user', t('User'))}
                    {field('password', t('Password'), 'password')}
                    {field('prefix', t('Table prefix'))}
                  </div>
                ) : null}
                <p className="flxi-muted">{t("The password is only sent to the bridge; it isn't stored in WordPress.")}</p>
              </fieldset>
              <div className="flxi-actions">
                <Button type="submit" disabled={saving}>
                  {t('Save')}
                </Button>{' '}
                <Button variant="outline"
                  type="button"
                  disabled={lock || saving}
                  onClick={() => {
                    const d = payload();
                    d.db = d.db ?? { driver: f.driver };
                    d.test = true;
                    setSt({ text: t('Trying…'), kind: '' });
                    rest<{ ok: boolean; error?: string }>('wa/' + conn.databaseId + '/server', d)
                      .then((r) => setSt(r.ok ? { text: t('Success'), kind: 'ok' } : { text: t('Error') + ': ' + (r.error ?? ''), kind: 'err' }))
                      .catch((er) => setSt({ text: t('Error') + ': ' + errorText(er, ''), kind: 'err' }));
                  }}
                >
                  {t('Test database')}
                </Button>{' '}
                <StatusText s={st} />
              </div>
            </form>
          </>
        ) : null}
      </div>
      {pendingStore ? (
        <MailDialog className="flxi-confirm-dialog" title={t('Store')} onClose={() => setPendingStore(null)}>
          <p>{t("Changing the store closes the numbers' connections and they need a new QR scan. Continue?")}</p>
          <div className="flxi-actions">
            <Button variant="outline" type="button" onClick={() => setPendingStore(null)}>{t('Cancel')}</Button>
            <Button variant="destructive" type="button" onClick={() => saveServer(pendingStore)}>{t('Save')}</Button>
          </div>
        </MailDialog>
      ) : null}
    </MailDialog>
  );
}

/* ---------------- WhatsApp Cloud API setup ---------------- */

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

function CopyRow({ label, value }: { label: string; value: string }) {
  const { t } = useMail();
  const [done, setDone] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Label className="flxi-field">
      <span>{label}</span>
      <div className="flxi-wa__pairrow">
        <Input ref={ref} type="text" readOnly value={value} />
        <Button variant="outline"
          type="button"
          onClick={() => {
            ref.current?.select();
            (navigator.clipboard ? navigator.clipboard.writeText(value) : Promise.reject(new Error('clipboard'))).catch(() => document.execCommand('copy'));
            setDone(true);
          }}
        >
          {done ? t('Copied') : t('Copy')}
        </Button>
      </div>
    </Label>
  );
}

function WacDialog({ id, name, onClose, onState }: { id: number; name: string; onClose: () => void; onState: (s: WaState) => void }) {
  const { t } = useMail();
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
  const when = (x?: number) => (x ? new Date(x * 1000).toLocaleString() : t('none yet'));
  const i = j?.info ?? {};
  const hk = j?.hook ?? {};
  const q = { green: t('High'), yellow: t('Medium'), red: t('Low') }[String(i.quality_rating ?? '').toLowerCase()] ?? '';
  return (
    <MailDialog title={name || 'WhatsApp Cloud API'} className="flxi-wac-dialog" onClose={onClose}>
      <div className="flxi-wa">
        {loadErr ? <p className="flxi-err">{loadErr}</p> : null}
        {!j && !loadErr ? <p className="flxi-muted">{t('Please wait…')}</p> : null}
        {j ? (
          <>
            {j.error ? (
              <p className="flxi-wa__state is-err">{j.error}</p>
            ) : (
              <>
                <p className="flxi-wa__state is-ok">{t('Connected.') + ' ' + (i.display_phone_number ?? '') + (i.verified_name ? ' (' + i.verified_name + ')' : '')}</p>
                {q ? <p className="flxi-muted">{t('Number quality') + ': ' + q}</p> : null}
              </>
            )}
            <h3 className="flxi-wac__h">{t('Webhook (incoming messages)')}</h3>
            <p className="flxi-muted">
              {t('Meta for Developers › your app › WhatsApp › Configuration › Webhook: enter the address and verify token below, press "Verify and save", then subscribe to the "messages" field.')}
            </p>
            <CopyRow label={t('Callback URL')} value={j.webhook ?? ''} />
            <CopyRow label={t('Verify token')} value={j.verify ?? ''} />
            <dl className="flxi-dl flxi-wa__info">
              <dt>{t('Meta verification')}</dt>
              <dd>{when(hk.verify)}</dd>
              <dt>{t('Last incoming event')}</dt>
              <dd>{when(hk.event)}</dd>
              {hk.bad_signature ? (
                <>
                  <dt>{t('Request with a bad signature')}</dt>
                  <dd className="flxi-err">{when(hk.bad_signature)}</dd>
                </>
              ) : null}
              {hk.no_secret ? (
                <>
                  <dt>{t('Rejected (App Secret missing)')}</dt>
                  <dd className="flxi-err">{when(hk.no_secret)}</dd>
                </>
              ) : null}
              <dt>{t('Open 24-hour windows')}</dt>
              <dd>{j.open_chats ?? 0}</dd>
            </dl>
            {!j.signed ? <Alert variant="warning" role="note" className="flxmail-note">{t('App Secret not entered: incoming webhooks are rejected until it is entered. Add it under Edit.')}</Alert> : null}
            <div className="flxi-actions">
              <Button variant="outline"
                type="button"
                disabled={!j.has_waba}
                title={j.has_waba ? undefined : t('WABA ID is required for templates.')}
                onClick={() => {
                  setSt({ text: t('Please wait…'), kind: '' });
                  rest<Tpl[]>('wacloud/' + id + '/templates')
                    .then((l) => {
                      setSt(NO_STATUS);
                      setTpls(l);
                    })
                    .catch((e) => setSt({ text: t('Error') + ': ' + errorText(e, ''), kind: 'err' }));
                }}
              >
                {t('Approved templates')}
              </Button>{' '}
              <StatusText s={st} />
            </div>
            {tpls ? (
              tpls.length ? (
                <ul className="flxi-wac__tpls">
                  {tpls.map((x) => (
                    <li key={x.name + x.lang}>
                      <strong>{x.name}</strong> <span className="flxi-muted">{x.lang + ' · ' + (x.category ?? '')}</span>{' '}
                      <Badge radius="full" variant={x.status === 'approved' ? 'success-light' : x.status === 'rejected' ? 'destructive-light' : 'warning-light'} data-state={x.status === 'approved' ? 'open' : x.status === 'rejected' ? 'error' : 'connecting'}>
                        {x.status}
                      </Badge>
                      <div className="flxi-muted">{x.body}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flxi-muted">{t('No templates. Add them in WhatsApp Manager › Message templates.')}</p>
              )
            ) : null}
          </>
        ) : null}
      </div>
      <div className="flxi-wa flxi-wac-limits">
        <CloudLimits />
      </div>
    </MailDialog>
  );
}

/* ---------------- Delete ---------------- */

function DeleteDialog({ conn, onClose, onDone }: { conn: Conn; onClose: () => void; onDone: (msg: string, ok: boolean) => void }) {
  const { t } = useMail();
  const del = useFlxMutation(FlxMailConnectionDelete);
  const evo = isEvo(conn.type);
  const [remote, setRemote] = useState(false);
  const [opts, setOpts] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await del.mutateAsync({ input: { id: conn.databaseId, remote, options: opts } });
      const err = payloadError(r.flxMailConnectionDelete?.errors);
      onDone(err ?? r.flxMailConnectionDelete?.message ?? '', !err);
    } catch (x) {
      onDone(errorText(x, t('Something went wrong.')), false);
    }
  };
  return (
    <MailDialog title={t('Delete connection')} className="flxi-del-dialog" onClose={onClose}>
      <div className="flxi-wa">
        <form className="flxi-del" onSubmit={(e) => void submit(e)}>
          <p>{t('Delete the connection "%s"?').replace('%s', conn.name)}</p>
          {conn.deleteNotice ? <p className="flxi-muted">{conn.deleteNotice}</p> : null}
          {evo ? (
            <fieldset className="flxi-del__opts">
              <div className="flxi-del__opt">
                <Check radio name="remote" value="0" checked={!remote} onChange={() => setRemote(false)} note={t('The number stays on the server; you can add it again later without a QR scan.')}>
                  <strong>{t('Delete the connection only')}</strong>
                </Check>
              </div>
              <div className="flxi-del__opt">
                <Check radio name="remote" value="1" checked={remote} onChange={() => setRemote(true)} note={t('The session, message history and contacts are deleted on the server; adding it again needs a QR scan.')}>
                  <strong>{t('Also delete from the server')}</strong>
                </Check>
              </div>
            </fieldset>
          ) : null}
          {conn.deleteOptions.map((o) => (
            <div key={o.name} className="flxi-del__opt">
              <Check checked={opts.includes(o.name)} onChange={(v) => setOpts((l) => (v ? [...l, o.name] : l.filter((x) => x !== o.name)))}>
                <strong>{o.label}</strong>
              </Check>
            </div>
          ))}
          <div className="flxi-actions">
            <Button variant="outline" size="lg" type="button" onClick={onClose}>
              {t('Cancel')}
            </Button>{' '}
            <Button variant="destructive" size="lg" type="submit" className="flxi-del__go" disabled={busy}>
              {t('Delete')}
            </Button>
          </div>
        </form>
      </div>
    </MailDialog>
  );
}
