// Fetches new mail while the screen is open: at once, every two minutes, and every ten seconds while older mail is
// still coming in. Nothing runs while the browser tab is hidden.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxMailMailboxSync } from '@fluxwp/graphql/operations';
import { errorText, payloadError, useVisible } from '../mail/common';
import type { MailboxStatus } from './ui';

const EVERY = 120_000;
const MORE = 10_000;
/** Rounds of older mail in a row; the server's own schedule does the rest. */
const ROUNDS = 30;

export function useSync({ on, setStatus, onNew, onError }: { on: boolean; setStatus: (s: MailboxStatus | null | undefined) => void; onNew: () => void; onError: (text: string) => void }) {
  const run = useFlxMutation(FlxMailMailboxSync).mutateAsync;
  const [busy, setBusy] = useState(false);
  const visible = useVisible();
  const going = useRef(false);
  const alive = useRef(true);
  const last = useRef(0);
  const rounds = useRef(0);
  const more = useRef(false);
  const unread = useRef(-1);
  const calls = useRef({ setStatus, onNew, onError });
  calls.current = { setStatus, onNew, onError };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const sync = useCallback(
    async (manual: boolean) => {
      if (going.current) return;
      going.current = true;
      setBusy(true);
      try {
        const r = (await run({ input: {} })).flxMailMailboxSync;
        if (!alive.current) return;
        const failed = payloadError(r?.errors) ?? r?.error ?? null;
        more.current = Boolean(r?.more) && !failed;
        calls.current.setStatus(r?.status);
        // Mail the server's schedule fetched meanwhile shows in the counter only.
        const count = r?.status?.unread ?? -1;
        if (r?.added || (unread.current >= 0 && count > unread.current)) calls.current.onNew();
        unread.current = count;
        if (failed && manual) calls.current.onError(failed);
      } catch (e) {
        more.current = false;
        if (manual && alive.current) calls.current.onError(errorText(e, ''));
      } finally {
        last.current = Date.now();
        going.current = false;
        if (alive.current) setBusy(false);
      }
    },
    [run],
  );
  useEffect(() => {
    if (!on || !visible) return;
    const tick = () => {
      const quick = more.current && rounds.current < ROUNDS;
      if (going.current || Date.now() - last.current < (quick ? MORE : EVERY)) return;
      rounds.current = quick ? rounds.current + 1 : 0;
      void sync(false);
    };
    tick();
    const id = window.setInterval(tick, 5000);
    return () => window.clearInterval(id);
  }, [on, visible, sync]);
  return { busy, now: () => void sync(true) };
}
