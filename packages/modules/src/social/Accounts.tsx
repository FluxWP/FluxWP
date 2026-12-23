// Accounts: connect (OAuth stays on REST, the browser comes back here), pick step, WhatsApp targets,
// rename, switch off, reconnect, refresh, reorder and remove.
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxSocialAccountDelete,
  FlxSocialAccountRefresh,
  FlxSocialAccountReorder,
  FlxSocialAccountUpdate,
  FlxSocialConnectUrl,
  FlxSocialSettings,
  FlxSocialWhatsAppAdd,
  FlxSocialWhatsAppTargets,
} from '@fluxwp/graphql/operations';
import { ArrowDown, ArrowUp, ExternalLink, KeyRound, Pencil, PlugZap, Plus, RefreshCw, Trash2, Users, X } from 'lucide-react';
import { Check, Loading } from '@fluxwp/ui';
import { Button, Card, Field, Input } from '@fluxwp/ui/reui';
import { createPortal } from 'react-dom';
import { useHost } from '../host';
import { Avatar, NetDot, errorText, payloadError, useSocial, type Account, type Query } from './common';
import { Blank, Note, Win } from './parts';

interface PickItem {
  id: string;
  provider: string;
  network: string;
  name: string;
  username: string;
  avatar: string;
  kind: string;
}

export function AccountsPage({ query }: { query: Query }) {
  const s = useSocial();
  const { t, accounts, boot } = s;
  const cfg = boot.flxSocialConfig;
  const host = useHost();
  const { client } = useGraphQL();
  const qc = useQueryClient();
  const [rename, setRename] = useState<Account | null>(null);
  const [wa, setWa] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const apps = useFlxQuery(FlxSocialSettings, {}, { enabled: cfg.canManage });

  // The OAuth callback returns here with #/accounts?added=1|updated=N|pick=KEY|error=…
  useEffect(() => {
    if (query.error) setNotice({ text: query.error, kind: 'error' });
    else if (query.pick) setPick(query.pick);
    else if (query.added || query.updated) {
      setNotice({ text: query.updated && !query.added ? t('{n} accounts updated.', { n: Number(query.updated) || 1 }) : t('Account connected.'), kind: 'ok' });
      s.reloadBoot();
    }
    if (query.error || query.pick || query.added || query.updated) s.go('accounts');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const done = () => {
    s.reloadBoot();
    void qc.invalidateQueries({ queryKey: [host.scope, 'gql', 'FlxSocialAccounts'] });
  };
  const fail = (e: unknown) => s.toast(errorText(e, t('Something went wrong.')), 'error');
  const upd = useFlxMutation(FlxSocialAccountUpdate, {
    onSuccess: (r) => {
      const err = payloadError(r.flxSocialAccountUpdate?.errors);
      if (err) s.toast(err, 'error');
      else done();
    },
    onError: fail,
  });
  const del = useFlxMutation(FlxSocialAccountDelete, { onSuccess: done, onError: fail });
  const refresh = useFlxMutation(FlxSocialAccountRefresh, {
    onSuccess: (r) => {
      const a = r.flxSocialAccountRefresh?.account;
      const err = payloadError(r.flxSocialAccountRefresh?.errors);
      if (err) s.toast(err, 'error');
      else s.toast(a?.status === 'EXPIRED' ? t('The connection expired; connect again.') : t('Connection works.'), a?.status === 'EXPIRED' ? 'error' : 'ok');
      done();
      setBusy(null);
    },
    onError: (e) => {
      setBusy(null);
      fail(e);
    },
  });
  const order = useFlxMutation(FlxSocialAccountReorder, { onSuccess: done, onError: fail });

  const connect = async (forKey: string, provider: string, local: boolean) => {
    if (local || provider === 'whatsapp') {
      setWa(true);
      return;
    }
    try {
      const r = await client.request(FlxSocialConnectUrl, { for: forKey });
      const url = r.flxSocialConnectUrl;
      if (!url) throw new Error(t('Something went wrong.'));
      if (s.appMode) s.openUrl(url);
      else window.location.href = url;
    } catch (e) {
      fail(e);
    }
  };

  const move = (i: number, d: number) => {
    const ids = accounts.map((a) => a.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    order.mutate({ input: { ids } });
  };

  const [connOpen, setConnOpen] = useState(false);
  const head =
    cfg.canManage && s.topSlot
      ? createPortal(
          <Button type="button" onClick={() => setConnOpen(true)}>
            <Plus /> {t('Connect account')}
          </Button>,
          s.topSlot,
        )
      : null;

  return (
    <div className="flxsm-accounts">
      {notice && (
        <Note
          kind={notice.kind}
          action={
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Close')} onClick={() => setNotice(null)}>
              <X />
            </Button>
          }
        >
          {notice.text}
        </Note>
      )}
      {head}
      {connOpen && (
        <Win title={t('Connect account')} onClose={() => setConnOpen(false)} size="md">
          <p className="flxsm-muted">{t('The network sign-in page opens; after you allow access you come back here. If there are several pages or channels you choose which to add.')}</p>
          {apps.isLoading ? (
            <Loading />
          ) : (
            <div className="flxsm-connect">
              {(apps.data?.flxSocialApps ?? []).flatMap((app) =>
                app.connect.map((c) => (
                  <Button
                    key={app.id + c.for}
                    type="button"
                    variant="outline"
                    size={null}
                    className={'flxsm-conn' + (app.ready ? '' : ' is-off')}
                    onClick={() => {
                      setConnOpen(false);
                      if (!app.ready) s.go('settings', { tab: 'apps' });
                      else void connect(c.for, c.provider, c.local);
                    }}
                  >
                    <NetDot provider={c.provider} size={30} plain />
                    <span className="flxsm-conn-l">
                      <strong>{c.label}</strong>
                      <small>{app.ready ? app.label : t('Enter the keys first: {app}', { app: app.label })}</small>
                    </span>
                    {app.ready ? <ExternalLink /> : <KeyRound />}
                  </Button>
                )),
              )}
            </div>
          )}
        </Win>
      )}

      {!accounts.length ? (
        <Blank
          icon={<Users size={30} aria-hidden="true" />}
          title={t('No accounts yet')}
          text={cfg.canManage ? t('First enter the network keys in Settings › Apps, then connect the account here.') : t('Accounts are connected by an administrator.')}
        >
          {cfg.canManage && (
            <>
              <Button type="button" onClick={() => setConnOpen(true)}>
                <Plus /> {t('Connect account')}
              </Button>
              <Button type="button" variant="outline" onClick={() => s.go('settings', { tab: 'apps' })}>
                <KeyRound /> {t('App keys')}
              </Button>
            </>
          )}
        </Blank>
      ) : (
        <ul className="flxsm-acc-list">
          {accounts.map((a, i) => (
            <li key={a.id}>
              <Card size="sm" className={'flxsm-acc is-' + a.status.toLowerCase()}>
                <div className="flxsm-acc-main">
                  <span className="flxsm-acc-av">
                    <Avatar src={a.avatar} name={a.name} size={40} />
                    <NetDot provider={a.provider} size={16} plain />
                  </span>
                  <div className="flxsm-acc-t">
                    <strong>{a.name}</strong>
                    <small className="flxsm-muted">
                      {a.network}
                      {a.username ? ' · @' + a.username.replace(/^@/, '') : ''}
                      {a.kind ? ' · ' + a.kind : ''}
                      {a.via && a.via !== a.provider ? ' · ' + a.via : ''}
                    </small>
                    {a.status === 'EXPIRED' && <small className="flxsm-bad">{t('The connection expired; connect again.')}</small>}
                    {a.status === 'DISABLED' && <small className="flxsm-muted">{t('Switched off')}</small>}
                    {a.lastError && a.status !== 'EXPIRED' && <small className="flxsm-bad">{a.lastError}</small>}
                    {a.expires?.timestamp ? <small className="flxsm-muted">{t('Connection valid until {date}', { date: s.fmt(a.expires.timestamp, 'date') })}</small> : null}
                  </div>
                </div>
                <div className="flxsm-acc-act">
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Move up') + ': ' + a.name} title={t('Move up')} disabled={i === 0 || order.isPending} onClick={() => move(i, -1)}>
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('Move down') + ': ' + a.name}
                    title={t('Move down')}
                    disabled={i === accounts.length - 1 || order.isPending}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setRename(a)}>
                    <Pencil /> {t('Rename')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy === a.id}
                    onClick={() => {
                      setBusy(a.id);
                      refresh.mutate({ input: { id: a.id } });
                    }}
                  >
                    <PlugZap /> {busy === a.id ? t('Checking…') : t('Test connection')}
                  </Button>
                  {cfg.canManage && a.status === 'EXPIRED' && (
                    <Button type="button" size="sm" onClick={() => void connect(a.via || a.provider, a.provider, a.provider === 'whatsapp')}>
                      <RefreshCw /> {t('Reconnect')}
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={() => upd.mutate({ input: { id: a.id, disabled: a.status !== 'DISABLED' } })}>
                    {a.status === 'DISABLED' ? t('Switch on') : t('Switch off')}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() =>
                      s.confirm({
                        title: t('Remove account'),
                        text: t('{name} is removed from the panel. Posts already shared stay on the network.', { name: a.name }),
                        action: t('Remove'),
                        danger: true,
                        run: () => del.mutate({ input: { id: a.id } }),
                      })
                    }
                  >
                    <Trash2 /> {t('Remove')}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {rename && (
        <RenameModal
          account={rename}
          onClose={() => setRename(null)}
          onSave={(name) => {
            upd.mutate({ input: { id: rename.id, name } }, { onSuccess: () => setRename(null) });
          }}
        />
      )}
      {wa && (
        <WhatsAppModal
          onClose={() => setWa(false)}
          onAdded={() => {
            setWa(false);
            done();
          }}
        />
      )}
      {pick && (
        <PickModal
          keyId={pick}
          onClose={() => setPick(null)}
          onDone={(n) => {
            setPick(null);
            setNotice({ text: t('{n} accounts added.', { n }), kind: 'ok' });
            done();
          }}
        />
      )}
    </div>
  );
}

function RenameModal({ account, onClose, onSave }: { account: Account; onClose: () => void; onSave: (name: string) => void }) {
  const { t } = useSocial();
  const [name, setName] = useState(account.name);
  return (
    <Win
      title={t('Rename account')}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="button" disabled={!name.trim()} onClick={() => onSave(name.trim())}>
            {t('Save')}
          </Button>
        </>
      }
    >
      <Field label={t('Name')}>
        <Input type="text" value={name} autoFocus onChange={(e) => setName(e.target.value)} />
      </Field>
    </Win>
  );
}

function WhatsAppModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const s = useSocial();
  const { t } = s;
  const q = useFlxQuery(FlxSocialWhatsAppTargets, {});
  const [sel, setSel] = useState<string[]>([]);
  const add = useFlxMutation(FlxSocialWhatsAppAdd, {
    onSuccess: (r) => {
      const err = payloadError(r.flxSocialWhatsAppAdd?.errors);
      if (err) s.toast(err, 'error');
      else {
        s.toast(t('{n} accounts added.', { n: r.flxSocialWhatsAppAdd?.added ?? 0 }));
        onAdded();
      }
    },
    onError: (e) => s.toast(errorText(e, t('Something went wrong.')), 'error'),
  });
  const items = q.data?.flxSocialWhatsAppTargets ?? [];
  return (
    <Win
      title={t('Add WhatsApp groups or Status')}
      onClose={onClose}
      size="md"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            type="button"
            disabled={!sel.length || add.isPending}
            onClick={() => add.mutate({ input: { items: items.filter((i) => sel.includes(i.extId)).map((i) => ({ extId: i.extId, name: i.name, kind: i.kind, avatar: i.avatar })) } })}
          >
            {t('Add')}
          </Button>
        </>
      }
    >
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <Note kind="error">{errorText(q.error, t('Something went wrong.'))}</Note>
      ) : !items.length ? (
        <p className="flxsm-muted">{t('No WhatsApp groups found. Check the WhatsApp connection in Settings.')}</p>
      ) : (
        <ul className="flxsm-pick">
          {items.map((i) => (
            <li key={i.extId}>
              <Check disabled={i.exists} checked={i.exists || sel.includes(i.extId)} onChange={(on) => setSel(on ? [...sel, i.extId] : sel.filter((x) => x !== i.extId))} note={i.exists ? t('Added') : undefined}>
                <span className="flxsm-pick-i">
                  <Avatar src={i.avatar} name={i.name} size={28} />
                  {i.name}
                </span>
              </Check>
            </li>
          ))}
        </ul>
      )}
    </Win>
  );
}

/** Pages / channels the network returned after OAuth (REST: the list lives in a short-lived server transient). */
function PickModal({ keyId, onClose, onDone }: { keyId: string; onClose: () => void; onDone: (n: number) => void }) {
  const s = useSocial();
  const { t } = s;
  const host = useHost();
  const [items, setItems] = useState<PickItem[] | null>(null);
  const [err, setErr] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    host
      .client<{ items: PickItem[] }>('flx-social/v1/oauth/pick/' + encodeURIComponent(keyId))
      .then((r) => {
        setItems(r.items);
        setSel(r.items.map((i) => i.id));
      })
      .catch((e: unknown) => setErr(errorText(e, t('The selection list expired; please reconnect.'))));
  }, [keyId]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    setBusy(true);
    host
      .client<{ added: number }>('flx-social/v1/oauth/pick/' + encodeURIComponent(keyId), { method: 'POST', body: { ids: sel } })
      .then((r) => onDone(r.added))
      .catch((e: unknown) => {
        setBusy(false);
        s.toast(errorText(e, t('Something went wrong.')), 'error');
      });
  };
  return (
    <Win
      title={t('Choose accounts to add')}
      onClose={onClose}
      size="md"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="button" disabled={!sel.length || busy} onClick={save}>
            {t('Add')}
          </Button>
        </>
      }
    >
      {err ? (
        <Note kind="error">{err}</Note>
      ) : !items ? (
        <Loading />
      ) : (
        <ul className="flxsm-pick">
          {items.map((i) => (
            <li key={i.id}>
              <Check
                checked={sel.includes(i.id)}
                onChange={(on) => setSel(on ? [...sel, i.id] : sel.filter((x) => x !== i.id))}
                note={[i.network, i.username ? '@' + i.username.replace(/^@/, '') : '', i.kind].filter(Boolean).join(' · ')}
              >
                <span className="flxsm-pick-i">
                  <Avatar src={i.avatar} name={i.name} size={28} />
                  {i.name}
                </span>
              </Check>
            </li>
          ))}
        </ul>
      )}
    </Win>
  );
}
