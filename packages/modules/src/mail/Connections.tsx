// Communication › Connections: WhatsApp (Evolution, Flux WPAPI, OpenWA, GOWA, Cloud API) and SMS (Netgsm).
// This file owns the routes and which dialog is open; the list, the form and each dialog are in connections/.
// The list comes from GraphQL (preloaded by PHP); the dialogs use the flxi/v1 REST routes.
// Routes (hash, the tab stays): connections, ?edit=new, ?edit=new&type=…(&copy=ID), ?edit=ID. Old links:
// ?wa_connect=ID(&wa_number=…) opens the QR dialog, ?wac_setup=ID the Cloud API setup.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxMailConnections } from '@fluxwp/graphql/operations';
import { Loading } from '@fluxwp/ui';
import { Note } from '../parts';
import { LoadError, useMail } from './common';
import { isEvo, NO_STATUS, useRest, type Conn, type Open, type Status, type WaState } from './connections/common';
import { CloudDialog } from './connections/CloudDialog';
import { DeleteDialog } from './connections/DeleteDialog';
import { ConnForm, TypePicker } from './connections/Form';
import { LinkDialog } from './connections/LinkDialog';
import { List } from './connections/List';
import { ProviderDialog } from './connections/ProviderDialog';
import { ServerDialog } from './connections/ServerDialog';
import { TestDialog } from './connections/TestDialog';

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

  if (q.isError && !q.data) return <LoadError error={q.error} retry={() => void q.refetch()} />;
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
    if (edit !== 'new' && !conn) body = <Note kind="bad">{t('Connection not found.')}</Note>;
    else body = <ConnForm key={qs} data={data} conn={conn} type={conn ? conn.type : type} copyId={Number(params.get('copy') ?? 0)} onSaved={onSaved} nav={nav} />;
  } else {
    body = <List data={data} live={live} setOpen={setOpen} setState={setState} reload={reload} flash={flash} setFlash={setFlash} nav={nav} />;
  }

  const close = () => setOpen(null);
  const liveOf = (id: number, c?: Conn): WaState => live[id] ?? { state: c?.state ?? '', me: '' };
  return (
    <>
      {body}
      {open?.kind === 'wa' ? (
        <LinkDialog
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
      {open?.kind === 'wac' ? <CloudDialog key={open.id} id={open.id} name={open.name || (data.items.find((x) => x.databaseId === open.id)?.name ?? '')} onClose={close} onState={(s) => setState(open.id, s)} /> : null}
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
    </>
  );
}
