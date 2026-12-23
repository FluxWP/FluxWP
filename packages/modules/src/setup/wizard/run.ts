// Talking to the server for the wizard: one small request per piece of work, so a shared host never stops a long one.
import { useCallback, useRef } from 'react';
import { FlxSetupPlan, FlxSetupStepRun, FlxSetupWizardReport, FlxSetupWizardStep } from '@fluxwp/graphql/operations';
import type { FlxSetupWizardOutcome, FlxSetupWizardStepKind } from '@fluxwp/graphql/types';
import { useSetup } from '../shared';
import { useSend } from '../presets/shared';
import { cardOn, coreCards, isBusyAnswer, type Choices, type Job, type PlanStep, type StepId, type WizardData } from './model';

export interface Answer {
  ok: boolean;
  lines: { ok: boolean; text: string }[];
  pages: number | null;
}
const RETRY_AFTER = [20_000, 45_000];
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function useWork() {
  const { client } = useSetup();
  const send = useSend();
  const plan = useCallback(
    async (slugs: string[], activate: boolean): Promise<readonly PlanStep[]> => (slugs.length ? (await client.request(FlxSetupPlan, { slugs, wpKeys: null, all: null, activate })).flxSetupPlan : []),
    [client],
  );
  const step = useCallback((kind: FlxSetupWizardStepKind, value = '') => send(FlxSetupWizardStep, { input: { kind, value: value || null } }, (r) => r.flxSetupWizardStep), [send]);
  /** Runs one piece of work; `onWait` tells that the server asked for a pause. */
  const run = useCallback(
    async (job: Job, onWait: () => void): Promise<Answer> => {
      for (let tries = 0; ; tries++) {
        const r =
          job.type === 'package'
            ? { ...(await send(FlxSetupStepRun, { input: { kind: job.kind, slug: job.slug, id: null, version: null } }, (x) => x.flxSetupStepRun)), pages: null }
            : await step(job.kind, job.value);
        const lines = [...(r.lines ?? [])];
        const pause = RETRY_AFTER[tries];
        if (!r.ok && job.type === 'package' && job.kind !== 'ACTIVATE' && pause && isBusyAnswer(lines.filter((l) => !l.ok).map((l) => l.text))) {
          onWait();
          await wait(pause);
          continue;
        }
        return { ok: !!r.ok, lines, pages: r.pages ?? null };
      }
    },
    [send, step],
  );
  return { plan, step, run };
}

/** Keys of the usage summary: a card of the first choice is "core:<key>", a package its slug. */
function keysOf(d: WizardData, picked: ReadonlySet<string>): string[] {
  const cards = coreCards(d)
    .filter((c) => cardOn(d, picked, c))
    .map((c) => 'core:' + c.key);
  return [...cards, ...d.packages.filter((p) => !p.core && picked.has(p.slug)).map((p) => p.slug)];
}

/**
 * Anonymous summary of the run, only with the usage data consent. It goes out at every new step (a page that is
 * closed cannot send reliably); the server keeps the latest one and counts the run once.
 */
export function useFunnel(d: WizardData, steps: readonly StepId[], first: Choices) {
  const { client } = useSetup();
  const seen = useRef({ start: Date.now(), path: [] as string[], furthest: 0, first: keysOf(d, first.picked), ever: new Set(keysOf(d, first.picked)), sent: false });
  return useCallback(
    (step: StepId, c: Choices, consent: boolean, outcome: FlxSetupWizardOutcome = 'LEFT') => {
      const s = seen.current;
      const on = keysOf(d, c.picked);
      on.forEach((k) => s.ever.add(k));
      if (s.path[s.path.length - 1] !== step) s.path.push(step);
      s.furthest = Math.max(s.furthest, steps.indexOf(step));
      if (!consent) return;
      const input = {
        outcome,
        furthest: s.furthest,
        total: steps.length,
        furthestStep: steps[s.furthest] ?? step,
        path: s.path.slice(0, 30),
        picked: on.slice(0, 60),
        dropped: [...s.ever].filter((k) => !on.includes(k)).slice(0, 60),
        recommendedOff: s.first.filter((k) => !on.includes(k)).slice(0, 60),
        preset: c.preset || null,
        style: c.style || null,
        seconds: Math.round((Date.now() - s.start) / 10_000) * 10,
        again: s.sent,
      };
      s.sent = true;
      // Statistics never get in the way of the setup.
      client.request(FlxSetupWizardReport, { input }).catch(() => undefined);
    },
    [client, d, steps],
  );
}
