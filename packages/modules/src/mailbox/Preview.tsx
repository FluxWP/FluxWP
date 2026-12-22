// The email as it will be sent, next to what is being written: desktop, phone or dark.
import { useEffect, useRef, useState } from 'react';
import { Monitor, Moon, Smartphone } from 'lucide-react';
import { useGraphQL } from '@fluxwp/graphql/react';
import { FlxMailDraftPreview } from '@fluxwp/graphql/operations';
import type { FlxMailDraftPreviewInput } from '@fluxwp/graphql/types';
import { Button } from '@fluxwp/ui/reui';
import { darkHtml } from '../mail/Preview';
import { useMailbox } from './ui';

type Device = 'desktop' | 'phone' | 'dark';

export function LivePreview({ input, wait = 900, shown = true }: { input: FlxMailDraftPreviewInput; wait?: number; shown?: boolean }) {
  const { t } = useMailbox();
  const { client } = useGraphQL();
  const box = useRef<HTMLElement>(null);
  const [html, setHtml] = useState('');
  const [device, setDevice] = useState<Device>('desktop');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const first = useRef(true);
  const key = JSON.stringify(input);
  useEffect(() => {
    const abort = new AbortController();
    const id = window.setTimeout(
      () => {
        if (!box.current?.offsetParent) return; // Not on screen: no request.
        first.current = false;
        setBusy(true);
        client
          .request(FlxMailDraftPreview, { input: JSON.parse(key) as FlxMailDraftPreviewInput }, { signal: abort.signal })
          .then((r) => {
            setHtml(r.flxMailDraftPreview?.html ?? '');
            setFailed(false);
          })
          .catch(() => {
            if (!abort.signal.aborted) setFailed(true);
          })
          .finally(() => {
            if (!abort.signal.aborted) setBusy(false);
          });
      },
      first.current ? 0 : wait,
    );
    return () => {
      window.clearTimeout(id);
      abort.abort();
    };
  }, [client, key, wait, shown]);

  const devices = [
    ['desktop', t('Desktop'), <Monitor key="i" />],
    ['phone', t('Phone'), <Smartphone key="i" />],
    ['dark', t('Dark'), <Moon key="i" />],
  ] as const;
  return (
    <aside ref={box} className="flxm-pv" aria-label={t('Preview')} aria-busy={busy}>
      <div className="flxm-pv__bar">
        <strong>{t('Preview')}</strong>
        <div role="group" aria-label={t('Preview')}>
          {devices.map(([id, label, icon]) => (
            <Button key={id} type="button" variant="ghost" size="icon-sm" title={label} aria-label={label} aria-pressed={device === id} onClick={() => setDevice(id)}>
              {icon}
            </Button>
          ))}
        </div>
      </div>
      {failed ? (
        <p className="flxm-err" role="alert">
          {t('The preview could not be loaded.')}
        </p>
      ) : null}
      <div className={'flxm-pv__stage is-' + device}>
        <iframe title={t('Preview')} sandbox="allow-same-origin" srcDoc={device === 'dark' ? darkHtml(html) : html} />
      </div>
    </aside>
  );
}
