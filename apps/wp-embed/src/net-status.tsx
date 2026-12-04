// Read errors as a notice at the top of the screen, never as a broken screen.
//
// A query that fails (the site in maintenance during a plugin update, a dropped connection, a proxy
// timeout) leaves the screen as it is: what was already read stays on screen and this bar says what is
// going on. Transient errors are retried by React Query (flxQueryRetry); while it retries the bar says so,
// and when the retries run out the bar keeps trying in the background and offers "Try again".
// A query can opt out with `meta: { silent: true }` (it shows its own error).
import { useEffect, useRef, useState } from 'react';
import { useQueryClient, type Query, type QueryClient } from '@tanstack/react-query';
import { isFlxExpectedError, isFlxGraphQLError, isFlxTransientError } from '@fluxwp/graphql';
import type { createI18n } from '@fluxwp/core';

type I18n = ReturnType<typeof createI18n>;

/** Background retry of failed transient reads after React Query gave up. */
const AUTO_RETRY_MS = 20_000;

interface Status {
  kind: 'retrying' | 'failed' | null;
  /** Error of the first failed read (for the message). */
  error?: unknown;
  /** Whether every failed read is transient (retried in the background). */
  transient?: boolean;
}

const watched = (q: Query) => q.getObserversCount() > 0 && !(q.meta as { silent?: boolean } | undefined)?.silent;

/** Reads on screen that failed with an error the screen does not handle itself. */
export function failedReads(qc: QueryClient): Query[] {
  return qc
    .getQueryCache()
    .getAll()
    .filter((q) => watched(q) && q.state.status === 'error' && q.state.fetchStatus === 'idle' && !isFlxExpectedError(q.state.error));
}

function compute(qc: QueryClient): Status {
  const qs = qc.getQueryCache().getAll().filter(watched);
  const retrying = qs.find((q) => q.state.fetchStatus === 'fetching' && q.state.fetchFailureCount > 0 && !isFlxExpectedError(q.state.fetchFailureReason));
  if (retrying) return { kind: 'retrying', error: retrying.state.fetchFailureReason, transient: true };
  const failed = failedReads(qc);
  if (failed.length) return { kind: 'failed', error: failed[0]!.state.error, transient: failed.every((q) => isFlxTransientError(q.state.error)) };
  return { kind: null };
}

/** Refetches the failed reads on screen. */
export function retryFailed(qc: QueryClient, onlyTransient = false): Promise<void> {
  const keys = new Set(failedReads(qc).filter((q) => !onlyTransient || isFlxTransientError(q.state.error)).map((q) => q.queryHash));
  if (!keys.size) return Promise.resolve();
  return qc.refetchQueries({ predicate: (q) => keys.has(q.queryHash) }).catch(() => undefined);
}

function message(t: I18n['t'], s: Status): string {
  const e = s.error;
  const code = isFlxGraphQLError(e) ? e.code : '';
  if (s.kind === 'retrying') return code === 'NETWORK' ? t('netStatus.offlineRetrying') : t('netStatus.retrying');
  if (code === 'UNAVAILABLE') return t('netStatus.unavailable');
  if (code === 'NETWORK') return t('netStatus.offline');
  if (code === 'UNAUTHENTICATED') return t('netStatus.signedOut');
  const detail = e instanceof Error && e.message ? e.message : '';
  return detail ? t('netStatus.failedDetail', { message: detail }) : t('netStatus.failed');
}

export function NetStatus({ i18n }: { i18n: I18n }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<Status>(() => compute(qc));
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const last = useRef<Status['kind']>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const s = compute(qc);
      // A new episode (from nothing to an error) shows the bar again after it was closed.
      if (s.kind && !last.current) setDismissed(false);
      last.current = s.kind;
      setStatus((old) => (old.kind === s.kind && old.error === s.error && old.transient === s.transient ? old : s));
    };
    const unsub = qc.getQueryCache().subscribe(() => {
      if (!raf) raf = requestAnimationFrame(update);
    });
    update();
    return () => {
      unsub();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [qc]);

  // After React Query gives up, failed transient reads are still retried now and then, and at once when the
  // connection or the tab comes back. The site leaves maintenance within a minute or two.
  useEffect(() => {
    if (status.kind !== 'failed' || !status.transient) return;
    const again = () => void retryFailed(qc, true);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') again();
    }, AUTO_RETRY_MS);
    const onVisible = () => document.visibilityState === 'visible' && again();
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', again);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [qc, status.kind, status.transient]);

  if (!status.kind || dismissed) return null;
  const { t } = i18n;
  const retry = () => {
    setBusy(true);
    void retryFailed(qc).finally(() => setBusy(false));
  };
  return (
    <div className={`flux-netbar flux-netbar--${status.kind === 'retrying' ? 'info' : 'error'}`} role={status.kind === 'failed' ? 'alert' : 'status'} aria-live="polite">
      {status.kind === 'retrying' && <span className="flux-netbar__spin" aria-hidden="true" />}
      <span className="flux-netbar__text">{message(t, status)}</span>
      {status.kind === 'failed' && (
        <button type="button" className="flux-netbar__btn" onClick={retry} disabled={busy}>
          {t('netStatus.retry')}
        </button>
      )}
      <button type="button" className="flux-netbar__close" onClick={() => setDismissed(true)} aria-label={t('netStatus.close')}>
        ×
      </button>
    </div>
  );
}
