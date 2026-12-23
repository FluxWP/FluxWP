// Before anything new is installed, the packages already on the site are brought up to date. FluxWP Panel itself goes
// first and alone: the page then reloads and its new version does the rest.
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlxSetupWizardUpdates } from '@fluxwp/graphql/operations';
import type { FlxSetupWizardUpdatesMutation } from '@fluxwp/graphql/types';
import { Alert, AlertDescription, Button } from '@fluxwp/ui/reui';
import { CircleX } from 'lucide-react';
import { guardNavigation } from '../../leaveGuard';
import { errorText, useSetup } from '../shared';
import { useSend } from '../presets/shared';
import type { RowStatus, WizardData } from './model';
import { Spinner } from './parts';
import { useWork } from './run';
import { Head, Icon } from './Steps';

type Update = NonNullable<NonNullable<FlxSetupWizardUpdatesMutation['flxSetupWizardUpdates']>['items']>[number];

export function UpdateGate({ d, onReady, onSelfUpdate }: { d: WizardData; onReady: () => void; onSelfUpdate: () => void }) {
  const { t } = useSetup();
  const send = useSend();
  const work = useWork();
  const [items, setItems] = useState<Update[] | null>(null);
  const [status, setStatus] = useState<Record<string, RowStatus>>({});
  const [error, setError] = useState('');
  const [reopening, setReopening] = useState(false);
  const running = useRef(false);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setItems(null);
    setStatus({});
    setError('');
    const release = guardNavigation();
    try {
      const r = await send(FlxSetupWizardUpdates, {}, (x) => x.flxSetupWizardUpdates);
      if (!r.ok) throw new Error(r.error || t('Unknown error.'));
      const all = r.items ?? [];
      const self = all.filter((i) => i.self);
      const todo = self.length ? self : all;
      if (todo.length) {
        setItems(todo);
        for (const s of await work.plan(
          todo.map((i) => i.slug),
          false,
        )) {
          setStatus((old) => ({ ...old, [s.slug]: 'working' }));
          const answer = await work.run({ type: 'package', kind: s.kind, slug: s.slug }, () => undefined);
          setStatus((old) => ({ ...old, [s.slug]: answer.ok ? 'done' : 'failed' }));
          if (!answer.ok) throw new Error(s.name + ': ' + (answer.lines.find((l) => !l.ok)?.text ?? t('Unknown error.')));
        }
      }
      release();
      if (self.length) {
        onSelfUpdate();
        setReopening(true);
        setTimeout(() => window.location.reload(), 900);
      } else {
        onReady();
      }
    } catch (e) {
      release();
      setError(errorText(e, t('Unknown error.')));
    } finally {
      running.current = false;
    }
  }, [send, work, t, onReady, onSelfUpdate]);

  const start = useRef(run);
  useEffect(() => void start.current(), []);

  const label: Record<RowStatus, string> = { waiting: t('queued'), working: t('updating'), done: t('updated'), failed: t('error') };
  return (
    <div className="flxkw-center">
      <img className="flxkw-logo" src={d.logo} alt="FluxWP" />
      <Head title={t('Updates first')} lead={t('Your installed apps are being updated before setup, so everything is installed on the latest version.')} />
      {items && (
        <ul className="flxkw-queue is-list">
          {items.map((i) => {
            const s = status[i.slug] ?? 'waiting';
            return (
              <li key={i.slug} data-status={s}>
                <Icon src={i.icon} fallback={d.setupIcon} />
                <span>
                  <strong>{i.name}</strong>
                  <small>
                    {i.from} → {i.to}
                  </small>
                </span>
                <em>
                  {s === 'working' && <Spinner />}
                  {label[s]}
                </em>
              </li>
            );
          })}
        </ul>
      )}
      {error ? (
        <>
          <Alert variant="destructive">
            <CircleX />
            <AlertDescription>{t('Updates could not be completed: %s Setup does not continue until the updates are done.', error)}</AlertDescription>
          </Alert>
          <div className="flxkw-acts">
            <Button type="button" size="lg" onClick={() => void run()}>
              {t('Try again')}
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href={d.packagesUrl}>{t('Go to Packages')}</a>
            </Button>
          </div>
        </>
      ) : (
        (!items || reopening) && (
          <p className="flxkw-busy" role="status">
            <Spinner />
            {reopening ? t('FluxWP Panel was updated. Reopening the wizard on the new version…') : t('Checking for updates…')}
          </p>
        )
      )}
    </div>
  );
}
