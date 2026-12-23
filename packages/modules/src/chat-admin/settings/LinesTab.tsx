// Connections tab: WhatsApp lines, their checks and actions, merged accounts, setup steps.
// The webhook address carries the line's secret, so it is read only when "Show" is pressed; it never enters the cache.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useFlxMutation, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxChatConnectionArchive, FlxChatConnectionImport, FlxChatConnectionQr, FlxChatConnectionStatus, FlxChatConnectionTest, FlxChatConnectionUnarchive,
  FlxChatConnectionWebhook, FlxChatWebhookUrlReveal,
} from '@fluxwp/graphql/operations';
import type { FlxChatConnectionTestMutation } from '@fluxwp/graphql/types';
import { Check, confirmDialog, Empty } from '@fluxwp/ui';
import { Badge, Button, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Copy, Eye, KeyRound, Plus, Trash2 } from 'lucide-react';
import { Block, errorText, Field, Note, payloadError, useVisible, type Notice, type T } from '../common';
import { useForm, type LineDraft } from './form';

type TestResult = NonNullable<NonNullable<FlxChatConnectionTestMutation['flxChatConnectionTest']>['result']>;

const QR_POLL = 10_000;
/** Before 2.3 replies to hidden numbers fail on Evolution API. */
const isOldEvolution = (v: string): boolean => {
  const [major = 0, minor = 0] = v.split('.').map((x) => Number.parseInt(x, 10) || 0);
  return major < 2 || (major === 2 && minor < 3);
};

export function LinesTab() {
  const { t, s, ctx, lines, setLines } = useForm();
  const { client } = useGraphQL();
  const [states, setStates] = useState<Record<string, string>>({});
  const ids = s.connections.map((c) => c.id).join(' ');
  // The saved state is shown first; every line is asked once when the tab opens.
  useEffect(() => {
    let on = true;
    for (const id of ids.split(' ').filter(Boolean)) {
      client.request(FlxChatConnectionStatus, { input: { id } }).then(
        (r) => {
          const state = r.flxChatConnectionStatus?.state;
          if (on && state) setStates((all) => ({ ...all, [id]: state }));
        },
        () => undefined, // The saved state stays.
      );
    }
    return () => {
      on = false;
    };
  }, [client, ids]);
  const add = () => setLines((all) => [...all, { uid: 'n' + Date.now(), id: '', label: '', source: ctx.newSource, baseUrl: '', instance: '', apiKey: '', selfChat: false, saved: null }]);
  return (
    <>
      <Block
        title={t('WhatsApp lines')}
        lead={
          ctx.mailOn ? (
            <>
              {t('Messages are sent and received through Evolution API. WhatsApp connections are managed in Flux Mail; choose which one to use here. The URL and API key stay there, so you do not need to update them here when they change.')} <a href={ctx.connectionsUrl}>{t('Communication › Connections')} →</a>
            </>
          ) : (
            t('Messages are sent and received via Evolution API. If an Evolution provider is set up in Flux Certificates, you can pick the same connection; the URL and API key stay there.')
          )
        }
      >
        {lines.length ? (
          <div className="flxca-lines">
            {lines.map((l) => <LineCard key={l.uid} line={l} state={states[l.id] ?? l.saved?.state ?? ''} onState={(v) => setStates((all) => ({ ...all, [l.id]: v }))} />)}
          </div>
        ) : (
          <Empty title={t('No WhatsApp line yet')} />
        )}
        <Archived />
        <Button type="button" variant="outline" onClick={add}>
          <Plus size={16} />
          {t('Add line')}
        </Button>
      </Block>
      <Block title={t('Setup steps')}>
        <ol className="flxca-steps">
          <li>{t('Add the line and save.')}</li>
          <li>{t('Use "Test connection" to see that Evolution is reachable. If the line is not linked, choose "Connect with QR" and scan it from the phone.')}</li>
          <li>{t('Press "Set up webhook". Incoming messages, and messages sent from the phone and from Flux Certificates, then appear here live.')}</li>
          <li>{t('Optionally bring in past messages with "Import recent chats".')}</li>
        </ol>
      </Block>
    </>
  );
}

function StateBadge({ state, t }: { state: string; t: T }) {
  const names: Record<string, string> = { open: t('connected'), connecting: t('connecting'), close: t('not connected'), missing: t('not on server'), error: t('unreachable') };
  const name = names[state];
  if (!name) return null;
  return <Badge variant={state === 'open' ? 'success-light' : state === 'connecting' ? 'warning-light' : 'destructive-light'}>{name}</Badge>;
}

type Action = 'test' | 'qr' | 'webhook' | 'import' | 'merge' | 'url';

function LineCard({ line: l, state, onState }: { line: LineDraft; state: string; onState: (state: string) => void }) {
  const f = useForm();
  const { t, ctx, num } = f;
  const [busy, setBusy] = useState<Action | ''>('');
  const [out, setOut] = useState<Notice | null>(null);
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [into, setInto] = useState('');
  const [qr, setQr] = useState(false);
  const label = useRef<HTMLInputElement>(null);
  const isNew = !l.id;
  useEffect(() => {
    if (isNew) label.current?.focus();
  }, [isNew]);

  const test = useFlxMutation(FlxChatConnectionTest);
  const hook = useFlxMutation(FlxChatConnectionWebhook);
  const pair = useFlxMutation(FlxChatConnectionQr);
  const load = useFlxMutation(FlxChatConnectionImport);
  const archive = useFlxMutation(FlxChatConnectionArchive);
  const reveal = useFlxMutation(FlxChatWebhookUrlReveal);

  const edit = (change: Partial<LineDraft>) => f.setLines((all) => all.map((x) => (x.uid === l.uid ? { ...x, ...change } : x)));
  const input = { id: l.id };
  const own = l.source === 'own';
  const fromMail = l.source.startsWith('flxi:');
  const saved = l.saved;
  const unsaved = !saved || l.source !== saved.source || l.baseUrl !== saved.baseUrl || l.instance !== saved.instance || l.apiKey !== '';
  const sources = saved?.sources ?? ctx.newSources;
  const others = f.s.connections.filter((c) => c.id !== l.id && !c.virtual);
  const fail = (text: string) => setOut({ kind: 'destructive', text: t('Error:') + ' ' + text });

  /** Runs an action of the saved line and shows what came back. */
  const run = async (action: Action, wait: string, work: () => Promise<Notice | null>) => {
    if (unsaved) return setOut({ kind: 'warning', text: t('Save the settings first.') });
    setBusy(action);
    setQr(false);
    setOut(wait ? { kind: 'info', text: wait } : null);
    try {
      setOut(await work());
    } catch (e) {
      fail(errorText(e, t));
    }
    setBusy('');
  };
  const answer = (problem: string, ok: ReactNode): Notice => (problem ? { kind: 'destructive', text: t('Error:') + ' ' + problem } : { kind: 'success', text: ok });

  const runTest = () =>
    run('test', t('Checking…'), async () => {
      const p = (await test.mutateAsync({ input })).flxChatConnectionTest;
      const r = p?.result;
      if (!r) return answer(payloadError(p, t) || t('Something went wrong.'), '');
      onState(r.state);
      return { kind: r.state === 'open' && r.webhookOk ? 'success' : 'warning', text: <TestReport r={r} t={t} /> };
    });
  const runQr = () =>
    run('qr', t('Checking…'), async () => {
      const r = (await pair.mutateAsync({ input })).flxChatConnectionQr;
      if (r?.state === 'open') {
        onState('open');
        return { kind: 'success', text: t('This line is already connected ✓') };
      }
      const problem = payloadError(r, t) || (!r?.ok ? (r?.error ?? '') : '');
      if (problem || !r) return answer(problem, '');
      setQr(true);
      return {
        kind: 'info',
        text: (
          <div className="flxca-qr">
            {r.qr && <img src={r.qr.startsWith('data:') ? r.qr : 'data:image/png;base64,' + r.qr} alt="QR" />}
            <p>{t('Scan this code via WhatsApp › Linked devices › Link a device.')}</p>
            {r.code && <p><strong>{t('Pairing code:')} {r.code}</strong></p>}
          </div>
        ),
      };
    });
  const runWebhook = () =>
    run('webhook', t('Checking…'), async () => {
      const r = (await hook.mutateAsync({ input })).flxChatConnectionWebhook;
      return answer(payloadError(r, t) || (r?.ok ? '' : r?.error || t('Something went wrong.')), t('Webhook set up ✓ Incoming messages will now arrive here.'));
    });
  const runImport = () =>
    run('import', t('Importing recent chats, this may take a while…'), async () => {
      const r = (await load.mutateAsync({ input: { ...input, chats: 30 } })).flxChatConnectionImport;
      return answer(payloadError(r, t) || (r?.ok ? '' : r?.error || t('Something went wrong.')), t('%1$s chats, %2$s messages imported ✓', num(r?.chats ?? 0), num(r?.messages ?? 0)));
    });
  const showUrl = async (renew: boolean) => {
    if (renew && !(await confirmDialog(t('Make a new secret key? The current webhook address stops working; press "Set up webhook" afterwards.'), true))) return;
    setBusy('url');
    try {
      const r = (await reveal.mutateAsync({ input: { ...input, renew } })).flxChatWebhookUrlReveal;
      const problem = payloadError(r, t);
      if (problem || !r?.url) fail(problem);
      else setUrl(r.url);
      setCopied(false);
    } catch (e) {
      fail(errorText(e, t));
    }
    setBusy('');
  };
  const merge = async (target: string) => {
    const name = others.find((c) => c.id === target)?.label ?? '';
    const text = target ? t('Move this account\'s chats into %s? The same person\'s chats become one chat; history is kept and this account is no longer shown separately. Replies go from %s.', name, name) : t('Add this account to the general inbox? History is kept, chats with the same number become one chat and this account is no longer shown separately. Replies go from a connected account.');
    if (!(await confirmDialog(text))) return;
    setBusy('merge');
    setOut({ kind: 'info', text: t('Merging…') });
    try {
      const r = (await archive.mutateAsync({ input: { ...input, into: target } })).flxChatConnectionArchive;
      const problem = payloadError(r, t);
      if (problem || !r?.settings) fail(problem);
      else f.store(r.settings);
    } catch (e) {
      fail(errorText(e, t));
    }
    setBusy('');
  };
  const remove = async () => {
    if (l.id && !(await confirmDialog(t('Delete this connection? Chat history is kept.'), true))) return;
    f.setLines((all) => all.filter((x) => x.uid !== l.uid));
  };
  const copy = () => {
    void navigator.clipboard?.writeText(url).then(() => setCopied(true));
  };

  return (
    <div className="flxca-line">
      <div className="flxca-line__head">
        <Input ref={label} value={l.label} placeholder={t('Line name (e.g. Main line)')} aria-label={t('Line name (e.g. Main line)')} onChange={(e) => edit({ label: e.target.value })} />
        {saved?.typeLabel && <Badge variant="secondary">{saved.typeLabel}</Badge>}
        <StateBadge state={state} t={t} />
        <Button type="button" variant="ghost" size="icon" aria-label={t('Delete') + ' ' + l.label} title={t('Delete')} onClick={() => void remove()}>
          <Trash2 size={16} />
        </Button>
      </div>
      <Field label={t('Connection details')}>
        {(id) => (
          <SelectField id={id} value={l.source} onValueChange={(source) => edit({ source })}>
            {sources.map((c) => <SelectOption key={c.value} value={c.value}>{c.label}</SelectOption>)}
          </SelectField>
        )}
      </Field>
      {own && (
        <div className="flxca-grid">
          <Field label={t('API URL')}>{(id) => <Input id={id} type="url" value={l.baseUrl} placeholder="https://wa.example.com" onChange={(e) => edit({ baseUrl: e.target.value })} />}</Field>
          <Field label={t('Instance name')}>{(id) => <Input id={id} value={l.instance} onChange={(e) => edit({ instance: e.target.value })} />}</Field>
          <Field label={t('API key (apikey)')} className="is-wide">
            {(id) => <Input id={id} type="password" autoComplete="new-password" value={l.apiKey} placeholder={saved?.hasApiKey ? t('•••••••• (saved; type to change)') : ''} onChange={(e) => edit({ apiKey: e.target.value })} />}
          </Field>
        </div>
      )}
      <Check checked={l.selfChat} note={t('Off by default. When on, messages you write to your own number (WhatsApp "Message yourself") are handled like incoming messages, so you can try the assistant, registration and other flows with one phone. The assistant never answers its own replies. Turn it off on a live number.')} onChange={(selfChat) => edit({ selfChat })}>
        {t('Reply to messages written to my own number (test)')}
      </Check>
      {saved ? (
        <>
          <div className="flxca-hook">
            <span>{t('Webhook URL')}</span>
            {url ? (
              <>
                <code>{url}</code>
                <Button type="button" variant="outline" size="sm" onClick={copy}>
                  <Copy size={14} />
                  {copied ? t('Copied') : t('Copy')}
                </Button>
              </>
            ) : (
              <Button type="button" variant="outline" size="sm" disabled={busy !== ''} onClick={() => void showUrl(false)}>
                <Eye size={14} />
                {t('Show')}
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" disabled={busy !== ''} onClick={() => void showUrl(true)}>
              <KeyRound size={14} />
              {t('Regenerate secret key')}
            </Button>
          </div>
          <p className="flxca-small">{saved.lastWebhookAt ? t('Last webhook: %s', saved.lastWebhookAt.relative) : t('No webhook received yet. No message or event may have happened yet; press "Test connection" to see whether the provider delivers.')}</p>
          <div className="flxca-actions">
            <Button type="button" variant="outline" disabled={busy !== ''} onClick={() => void runTest()}>{t('Test connection')}</Button>
            {!fromMail && <Button type="button" variant="outline" disabled={busy !== ''} onClick={() => void runQr()}>{t('Connect with QR')}</Button>}
            <Button type="button" variant="outline" disabled={busy !== ''} onClick={() => void runWebhook()}>{t('Set up webhook')}</Button>
            <Button type="button" variant="outline" disabled={busy !== ''} onClick={() => void runImport()}>{t('Import recent chats')}</Button>
            {fromMail && ctx.mailOn && <a href={ctx.connectionsUrl}>{t('QR, status and accounts: Communication › Connections')} →</a>}
          </div>
          <div aria-live="polite">{out && <Note kind={out.kind}>{out.text}</Note>}</div>
          {qr && (
            <QrWatch
              id={l.id}
              onOpen={() => {
                setQr(false);
                onState('open');
                setOut({ kind: 'success', text: t('Connected ✓') });
              }}
            />
          )}
          {!saved.virtual && (
            <details className="flxca-details">
              <summary>{t('Merge this account')}</summary>
              <p className="flxca-small">{t('Use this when the line is gone (provider removed, number changed). This account has %s chats. History is kept; chats with the same number become one chat and this account is no longer shown separately.', num(saved.chats))}</p>
              <div className="flxca-actions">
                {others.length > 0 && (
                  <>
                    <SelectField value={into || (others[0]?.id ?? '')} aria-label={t('Account to merge into')} onValueChange={setInto}>
                      {others.map((c) => <SelectOption key={c.id} value={c.id}>{c.label + (c.usable ? '' : ' (' + t('not connected') + ')')}</SelectOption>)}
                    </SelectField>
                    <Button type="button" variant="outline" disabled={busy !== ''} onClick={() => void merge(into || (others[0]?.id ?? ''))}>{t('Merge into')}</Button>
                  </>
                )}
                <Button type="button" variant="outline" disabled={busy !== ''} onClick={() => void merge('')}>{t('Add to general inbox')}</Button>
              </div>
            </details>
          )}
        </>
      ) : (
        <p className="flxca-small">{t('The webhook URL and test buttons appear after saving.')}</p>
      )}
    </div>
  );
}

function TestReport({ r, t }: { r: TestResult; t: T }) {
  const rows = [
    r.state === 'open' ? t('Connected ✓') : r.error ? t('Error:') + ' ' + r.error : t('Not connected (state: %s). Connect with QR.', r.state || '?'),
    r.webhookOk ? t('Webhook points to this site ✓') : t('The webhook is not pointed at this site. Press "Set up webhook".'),
  ];
  const evolution = !r.label || r.provider === 'evolution';
  if (r.bridge) rows.push(t('Provider: %1$s (Flux bridge %2$s)', r.label, r.bridge));
  else if (!evolution) rows.push(t('Provider: %s', r.label));
  if (r.hookKnown) {
    const last = r.hookError ? t('Bridge could not deliver the webhook: %s', r.hookError) : r.hookAgo ? t('Bridge delivered the last webhook %s.', r.hookAgo) : t('Bridge has not sent any webhook yet (no message or event happened).');
    rows.push(last + (r.hookPending ? ' ' + t('%d waiting in queue.', r.hookPending) : ''));
  }
  if (r.version && !r.bridge && evolution) rows.push(t('Evolution API version: %s', r.version) + (isOldEvolution(r.version) ? ' ' + t('(old: replies to hidden-number (@lid) contacts may fail, update to 2.3 or later)') : ''));
  return (
    <>
      {rows.map((text) => <div key={text}>{text}</div>)}
    </>
  );
}

/** While a QR code is on screen, asks every 10 seconds whether the phone scanned it. Stops when the browser tab is hidden. */
function QrWatch({ id, onOpen }: { id: string; onOpen: () => void }) {
  const { client } = useGraphQL();
  const visible = useVisible();
  const done = useRef(onOpen);
  done.current = onOpen;
  useEffect(() => {
    if (!visible) return;
    let on = true;
    const timer = window.setInterval(() => {
      client.request(FlxChatConnectionStatus, { input: { id } }).then(
        (r) => {
          if (on && r.flxChatConnectionStatus?.state === 'open') done.current();
        },
        () => undefined,
      );
    }, QR_POLL);
    return () => {
      on = false;
      window.clearInterval(timer);
    };
  }, [client, id, visible]);
  return null;
}

function Archived() {
  const f = useForm();
  const { t, s } = f;
  const [error, setError] = useState('');
  const back = useFlxMutation(FlxChatConnectionUnarchive, {
    onMutate: () => setError(''),
    onSuccess: ({ flxChatConnectionUnarchive: r }) => {
      if (r?.settings) f.store(r.settings);
      setError(payloadError(r, t));
    },
    onError: (e) => setError(errorText(e, t)),
  });
  if (!s.archived.length) return null;
  return (
    <div className="flxca-archived">
      <h3>{t('Merged accounts')}</h3>
      <p className="flxca-small">{t('Their history is kept in the chats; they are not shown, synced or sent from.')}</p>
      <ul>
        {s.archived.map((c) => (
          <li key={c.id}>
            <strong>{c.label}</strong>
            <span className="flxca-small">{c.into ? t('merged into %1$s · %2$s', c.into, c.archivedAt?.label ?? '') : t('in the general inbox · %s', c.archivedAt?.label ?? '')}</span>
            <Button type="button" variant="link" size="sm" disabled={back.isPending} onClick={() => back.mutate({ input: { id: c.id } })}>
              {t('Show separately again')}
            </Button>
          </li>
        ))}
      </ul>
      {error && <Note kind="destructive">{t('Error:')} {error}</Note>}
    </div>
  );
}
