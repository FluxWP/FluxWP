// System check (page-system.php): the plugin's own checks by heading, and the repair of missing certificate files.
import { useState } from 'react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxCertificateRenderMissing, FlxCertificateSystem } from '@fluxwp/graphql/operations';
import type { FlxCertificateCheckStatus, FlxCertificateSystemQuery } from '@fluxwp/graphql/types';
import { useHost } from '../host';
import { msg, type Translate } from './i18n';
import { pathOf } from './routing';
import { HeadActions, Link, LoadError, Skeleton, errText, useHead, useShell, type Notice } from './shared';

type Check = FlxCertificateSystemQuery['flxCertificateSystem']['checks'][number];
const ORDER: FlxCertificateCheckStatus[] = ['ERROR', 'WARNING', 'OK', 'INFO'];
const NAME: Record<FlxCertificateCheckStatus, string> = { OK: msg('OK'), WARNING: msg('Warning'), ERROR: msg('Error'), INFO: msg('Info') };
const ICON: Record<FlxCertificateCheckStatus, string> = { OK: '✓', WARNING: '!', ERROR: '✕', INFO: 'i' };

export function System({ t, onNotice }: { t: Translate; onNotice: (n: Notice | null) => void }) {
  const host = useHost();
  const shell = useShell();
  const q = useFlxQuery(FlxCertificateSystem, {}, { staleTime: 0, refetchOnMount: 'always' });
  const render = useFlxMutation(FlxCertificateRenderMissing);
  const [busy, setBusy] = useState('');
  useHead(t('System check'), t('Whether setup, cron and sending are in place. Checked again each time this page opens. WhatsApp/SMS connections and tests live in Flux Mail.'));
  const data = q.data?.flxCertificateSystem;
  const checks = data?.checks ?? [];
  const groups = [...new Set(checks.map((c) => c.group))];

  // The server makes a few certificates per call; go on while it gets somewhere.
  const repair = async () => {
    let created = 0;
    let failed = 0;
    onNotice(null);
    setBusy(t('Creating files…'));
    try {
      for (;;) {
        const r = (await render.mutateAsync({ input: {} })).flxCertificateRenderMissing;
        if (!r || r.errors.length) {
          onNotice({ kind: 'err', text: errText(r?.errors) || t('Something went wrong.') });
          break;
        }
        created += r.created ?? 0;
        failed += r.failed ?? 0;
        if (r.queued) {
          onNotice({ kind: 'ok', text: t('Queued') + ': ' + r.queued });
          break;
        }
        if (!r.left || !r.created) {
          onNotice({ kind: failed ? 'err' : 'ok', text: t('Files created for %1$d certificates, %2$d errors.', created, failed) });
          break;
        }
        setBusy(t('Creating files… %d left', r.left));
      }
    } catch (e) {
      onNotice({ kind: 'err', text: e instanceof Error ? e.message : t('Something went wrong.') });
    }
    setBusy('');
    void q.refetch();
  };

  const action = (c: Check) => {
    if (c.key === 'flxs_render' && data?.missingFiles)
      return (
        <button type="button" className="button button-small" disabled={!!busy} onClick={() => void repair()}>
          {busy || t('Create missing files')}
        </button>
      );
    if (!c.actionUrl) return null;
    const path = host.mode === 'wp' ? pathOf(c.actionUrl) : null;
    if (path)
      return (
        <Link to={path} className="button button-small">
          {c.actionLabel}
        </Link>
      );
    return (
      <a className="button button-small" href={c.actionUrl}>
        {c.actionLabel}
      </a>
    );
  };

  return (
    <>
      <HeadActions>
        <button type="button" className="button" disabled={q.isFetching} onClick={() => void q.refetch()}>
          {q.isFetching ? t('Checking…') : t('Check again')}
        </button>
      </HeadActions>
      {q.isError ? <LoadError t={t} error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.isLoading ? <Skeleton t={t} rows={6} /> : null}
      {checks.length || shell?.connectionsUrl ? (
        <div className="flxs-sys__bar">
          {ORDER.map((s) => {
            const n = checks.filter((c) => c.status === s).length;
            return n ? (
              <span key={s} className={'flxs-sys__pill flxs-sys__pill--' + s.toLowerCase()}>
                {n} {t(NAME[s])}
              </span>
            ) : null;
          })}
          {shell?.connectionsUrl ? (
            <span className="flxs-sys__test">
              <a className="button" href={shell.connectionsUrl}>
                {t('Test WhatsApp/SMS connections')}
              </a>
            </span>
          ) : null}
        </div>
      ) : null}
      {groups.map((g) => (
        <div className="flxs-card flxs-sys" key={g}>
          <h2 className="flxs-card__title">{g}</h2>
          <ul className="flxs-sys__list">
            {checks
              .filter((c) => c.group === g)
              .map((c) => (
                <li key={c.key} className={'flxs-sys__item is-' + c.status.toLowerCase()}>
                  <span className="flxs-sys__ico" role="img" aria-label={t(NAME[c.status])}>
                    {ICON[c.status]}
                  </span>
                  <div className="flxs-sys__body">
                    <strong>{c.label}</strong>
                    <p>{c.message}</p>
                  </div>
                  {action(c)}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </>
  );
}
