// System check (page-system.php): the plugin's own checks by heading, and the repair of missing certificate files.
import { useState } from 'react';
import { Button } from '@fluxwp/ui/reui';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxCertificateRenderMissing, FlxCertificateSystem } from '@fluxwp/graphql/operations';
import type { FlxCertificateCheckStatus, FlxCertificateSystemQuery } from '@fluxwp/graphql/types';
import { useHost } from '../host';
import { msg, type Translate } from './i18n';
import { pathOf } from './routing';
import { HeadActions, Link, LoadError, Section, Skeleton, State, errText, useHead, useShell, type Notice } from './shared';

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
        <Button variant="outline" size="sm" type="button" disabled={!!busy} onClick={() => void repair()}>
          {busy || t('Create missing files')}
        </Button>
      );
    if (!c.actionUrl) return null;
    const path = host.mode === 'wp' ? pathOf(c.actionUrl) : null;
    if (path)
      return (
        <Link variant="outline" size="sm" to={path}>
          {c.actionLabel}
        </Link>
      );
    return (
      <Button asChild variant="outline" size="sm">
        <a href={c.actionUrl}>{c.actionLabel}</a>
      </Button>
    );
  };

  return (
    <>
      <HeadActions>
        <Button variant="outline" type="button" disabled={q.isFetching} onClick={() => void q.refetch()}>
          {q.isFetching ? t('Checking…') : t('Check again')}
        </Button>
      </HeadActions>
      {q.isError ? <LoadError t={t} error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.isLoading ? <Skeleton t={t} rows={6} /> : null}
      {checks.length || shell?.connectionsUrl ? (
        <div className="flxs-sys__bar">
          {ORDER.map((s) => {
            const n = checks.filter((c) => c.status === s).length;
            return n ? (
              <State key={s} of={s.toLowerCase()} size="lg">
                {n} {t(NAME[s])}
              </State>
            ) : null;
          })}
          {shell?.connectionsUrl ? (
            <span className="flxs-sys__test">
              <Button asChild variant="outline">
                <a href={shell.connectionsUrl}>{t('Test WhatsApp/SMS connections')}</a>
              </Button>
            </span>
          ) : null}
        </div>
      ) : null}
      {groups.map((g) => (
        <Section className="flxs-sys" key={g} title={g}>
          <ul className="flxs-sys__list">
            {checks
              .filter((c) => c.group === g)
              .map((c) => (
                <li key={c.key} className={'flxs-sys__item is-' + c.status.toLowerCase()}>
                  <State of={c.status.toLowerCase()} className="flxs-sys__ico" role="img" aria-label={t(NAME[c.status])}>
                    {ICON[c.status]}
                  </State>
                  <div className="flxs-sys__body">
                    <strong>{c.label}</strong>
                    <p>{c.message}</p>
                  </div>
                  {action(c)}
                </li>
              ))}
          </ul>
        </Section>
      ))}
    </>
  );
}
