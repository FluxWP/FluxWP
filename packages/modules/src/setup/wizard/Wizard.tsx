// Setup wizard: what the site is for, which packages, how it looks; then everything is installed in small steps.
// Opens once after FluxWP Panel is activated and from FluxWP Panel › Setup wizard at any time.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSetupWizard } from '@fluxwp/graphql/operations';
import { Alert, AlertAction, AlertDescription, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Progress, Skeleton } from '@fluxwp/ui/reui';
import { ArrowLeft, ArrowRight, CircleX } from 'lucide-react';
import { useHost } from '../../host';
import { errorText, SetupProvider, useSetup } from '../shared';
import { UpdateGate } from './Gate';
import { Done, Install, type Outcome } from './Install';
import { Look } from './Look';
import { firstChoices, groupPackages, iconOf, presetOf, stepsOf, styleOf, tabsOf, type Choices, type LookTab, type StepId, type WizardData } from './model';
import { useFunnel, useWork } from './run';
import { Base, Group, Icon, Intro } from './Steps';
import './wizard.css';

/** Set while FluxWP Panel updates itself: after the reload the wizard goes on with the remaining updates. */
const RESUME = 'flxkResume';
/** Set by the page that prepares Flux GraphQL (includes/onboarding-prepare.php); this screen is its proof. */
const PREPARED = 'flxkPrepared';
const session = {
  has: (key: string): boolean => {
    try {
      return window.sessionStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  },
  set: (key: string, on: boolean) => {
    try {
      if (on) window.sessionStorage.setItem(key, '1');
      else window.sessionStorage.removeItem(key);
    } catch {
      /* Private mode: the wizard starts from the beginning after a self update. */
    }
  },
};

export function WizardScreen() {
  return (
    <SetupProvider>
      <Loader />
    </SetupProvider>
  );
}

function Loader() {
  const { t } = useSetup();
  const { adminUrl } = useHost();
  const q = useFlxQuery(FlxSetupWizard, {}, { staleTime: Infinity });
  const data = q.data?.flxSetupWizard;
  // The choices start from the first answer; a later refetch must not reset a wizard in use.
  const [kept, setKept] = useState<WizardData | null>(data ?? null);
  useEffect(() => {
    session.set(PREPARED, false);
  }, []);
  useEffect(() => {
    if (data) setKept((old) => old ?? data);
  }, [data]);
  if (kept) return <Flow d={kept} />;
  return (
    <div className="flxkw flx-reui">
      <div className="flxkw-center" aria-busy={!q.error}>
        {q.error ? (
          <Alert variant="destructive">
            <CircleX />
            <AlertDescription>{errorText(q.error, t('Could not reach the server. Check your connection and try again.'))}</AlertDescription>
            <AlertAction>
              <Button type="button" size="sm" variant="outline" onClick={() => void q.refetch()}>
                {t('Try again')}
              </Button>
              <Button asChild size="sm" variant="ghost">
                <a href={(adminUrl ?? '') + 'admin.php?page=flx-setup'}>{t('Packages')}</a>
              </Button>
            </AlertAction>
          </Alert>
        ) : (
          <Skeleton style={{ height: 320 }} />
        )}
      </div>
    </div>
  );
}

function Flow({ d }: { d: WizardData }) {
  const { t } = useSetup();
  const work = useWork();
  const steps = useMemo(() => stepsOf(d), [d]);
  const tabs = useMemo(() => tabsOf(d), [d]);
  const [first] = useState(() => firstChoices(d));
  const [c, setChoices] = useState<Choices>(first);
  const [at, setAt] = useState<StepId>('intro');
  const [tab, setTab] = useState<LookTab>('identity');
  const [usage, setUsage] = useState(d.usageData);
  const [gate, setGate] = useState(() => d.termsAccepted && session.has(RESUME));
  const [skipping, setSkipping] = useState<'' | 'ask' | 'busy'>('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [round, setRound] = useState(0);
  const report = useFunnel(d, steps, first);
  const main = useRef<HTMLElement>(null);
  const index = steps.indexOf(at);
  const choosing = index > 0 && index <= steps.indexOf('appearance');

  const set = useCallback((patch: Partial<Choices>) => setChoices((old) => ({ ...old, ...patch })), []);
  const go = (step: StepId | undefined, choices = c) => {
    if (!step) return;
    setAt(step);
    report(step, choices, usage, step === 'done' ? 'DONE' : 'LEFT');
  };
  // A new step starts at its top and is announced by its heading.
  const place = at + tab + round;
  const last = useRef(place);
  useEffect(() => {
    if (last.current === place) return;
    last.current = place;
    main.current?.scrollTo?.({ top: 0 });
    main.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [place]);

  const start = async () => {
    report('intro', c, usage);
    // The consent is saved before anything else. A failed save does not stop the setup.
    await work.step('CONSENT', usage ? '1' : '0').catch(() => undefined);
    setGate(true);
  };
  const skip = async () => {
    setSkipping('busy');
    report(at, c, usage, 'SKIP');
    await work.step('SKIP').catch(() => undefined);
    window.location.assign(d.packagesUrl);
  };
  const next = () => {
    const following = tabs[tabs.indexOf(tab) + 1];
    if (at === 'appearance' && following) setTab(following);
    else go(steps[index + 1]);
  };
  const back = () => {
    const before = tabs[tabs.indexOf(tab) - 1];
    if (at === 'appearance' && before) setTab(before);
    else go(steps[index - 1]);
  };

  if (gate) {
    return (
      <div className="flxkw flx-reui">
        <UpdateGate
          d={d}
          onSelfUpdate={() => session.set(RESUME, true)}
          onReady={() => {
            session.set(RESUME, false);
            setGate(false);
            go(steps[1]);
          }}
        />
      </div>
    );
  }

  const group = d.groups.find((g) => at === `group:${g.key}`);
  const groups = d.groups.filter((g) => groupPackages(d, g.key).length);
  const preset = presetOf(d, c.preset);
  const style = styleOf(d, c.style);
  const count = d.hasTheme ? t('%s plugins + FluxWP theme', c.picked.size) : t('%s plugins', c.picked.size);
  const icons = [...(d.hasTheme ? ['fluxwp'] : []), ...d.packages.filter((p) => c.picked.has(p.slug)).map((p) => p.slug)].slice(0, 8);

  return (
    <div className="flxkw flx-reui">
      <header className="flxkw-top">
        <img className="flxkw-logo" src={d.logo} alt="FluxWP" />
        {index > 0 && at !== 'done' && (
          <div className="flxkw-progress">
            <span>{t('Step %1$s of %2$s', index, steps.length - 1)}</span>
            <Progress value={index} max={steps.length - 1} aria-label={t('Setup progress')} />
          </div>
        )}
        {choosing && (
          <Button type="button" variant="ghost" onClick={() => setSkipping('ask')}>
            {t('Skip')}
          </Button>
        )}
      </header>
      <main ref={main} className="flxkw-main" data-step={at.split(':')[0]}>
        {at === 'intro' && <Intro d={d} usage={usage} setUsage={setUsage} onStart={start} onSkip={() => setSkipping('ask')} />}
        {at === 'base' && (
          <Base
            d={d}
            picked={c.picked}
            onPick={(picked) => set({ picked })}
            onNone={(picked) => {
              set({ picked });
              go(steps[index + 1], { ...c, picked });
            }}
          />
        )}
        {group && <Group key={group.key} d={d} group={group} place={[groups.indexOf(group) + 1, groups.length]} picked={c.picked} onPick={(picked) => set({ picked })} />}
        {at === 'appearance' && <Look d={d} c={c} set={set} tab={tab} tabs={tabs} setTab={setTab} />}
        {at === 'install' && (
          <Install
            key={round}
            d={d}
            c={c}
            before={outcome}
            onDone={(o) => {
              setOutcome(o);
              go('done');
            }}
          />
        )}
        {at === 'done' && outcome && (
          <Done
            d={d}
            c={c}
            outcome={outcome}
            onRetry={() => {
              setRound(round + 1);
              setAt('install');
            }}
          />
        )}
      </main>
      {choosing && (
        <footer className="flxkw-bar">
          <div className="flxkw-bar__info">
            <span className="flxkw-stack" aria-hidden="true">
              {icons.map((s) => (
                <Icon key={s} src={iconOf(d, s)} fallback={d.setupIcon} />
              ))}
            </span>
            <span>
              {at === 'appearance' && [preset?.name, d.hasTheme ? style?.name : ''].filter(Boolean).join(' · ') + ' · '}
              <strong>{count}</strong>
            </span>
          </div>
          <Button type="button" variant="outline" size="lg" onClick={back}>
            <ArrowLeft />
            {t('Back')}
          </Button>
          <Button type="button" size="lg" onClick={next}>
            {at === 'appearance' && tab === tabs[tabs.length - 1] ? t('Install') : t('Continue')}
            <ArrowRight />
          </Button>
        </footer>
      )}
      <Dialog open={!!skipping} onOpenChange={(open) => !open && skipping !== 'busy' && setSkipping('')}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('Skip setup?')}</DialogTitle>
            <DialogDescription>{t('Nothing is installed. You can open the wizard later from FluxWP Panel › Setup wizard.')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={skipping === 'busy'} onClick={() => setSkipping('')}>
              {t('Cancel')}
            </Button>
            <Button type="button" disabled={skipping === 'busy'} onClick={() => void skip()}>
              {t('Skip')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
