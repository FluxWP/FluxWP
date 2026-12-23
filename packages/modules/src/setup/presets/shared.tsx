// Pieces of the presets panels: what every panel gets, requests with their error text, and running package steps.
import { createContext, useCallback, useContext, useState } from 'react';
import type { FlxOperation } from '@fluxwp/graphql';
import { FlxSetupPlan, FlxSetupPresetContinue, FlxSetupStepRun } from '@fluxwp/graphql/operations';
import type { FlxSetupPlanQuery, FlxSetupPresetContinueMutation } from '@fluxwp/graphql/types';
import type { Toast } from '@fluxwp/ui/reui';
import { errorText, useSetup } from '../shared';

export interface PresetsContext {
  go: (hash: string) => void;
  toast: Toast;
}
const Ctx = createContext<PresetsContext | null>(null);
export const PresetsProvider = Ctx.Provider;

export function usePresets() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('PresetsProvider missing');
  return { ...ctx, ...useSetup() };
}

interface Failure {
  message: string;
  field?: string | null;
}
export interface Answer {
  errors: ReadonlyArray<Failure>;
}

/** First error of a mutation as an exception, so a refused write and a lost connection are handled in one place. */
export class Refused extends Error {
  constructor(
    message: string,
    readonly field: string,
  ) {
    super(message);
  }
}

/** Sends a mutation; resolves to its payload or throws what to show. */
export function useSend() {
  const { client, t } = useSetup();
  return useCallback(
    async <R, V, P extends Answer>(op: FlxOperation<R, V>, variables: V, pick: (r: R) => P | null | undefined): Promise<P> => {
      const send = client.request as (o: FlxOperation<R, V>, v: V) => Promise<R>;
      const payload = pick(await send(op, variables));
      const wrong = payload?.errors[0];
      if (!payload || wrong) throw new Refused(wrong?.message || t('The action could not be completed.'), wrong?.field ?? '');
      return payload;
    },
    [client, t],
  );
}

export type RunAnswer = NonNullable<FlxSetupPresetContinueMutation['flxSetupPresetContinue']>;
export interface RunState {
  done: number;
  total: number;
}

/** Follows a change that needs several requests (a shared host stops long ones) until its last step is done. */
export function useFollow(): [RunState | null, (first: () => Promise<RunAnswer>) => Promise<RunAnswer>] {
  const send = useSend();
  const { t } = useSetup();
  const [state, setState] = useState<RunState | null>(null);
  const follow = useCallback(
    async (first: () => Promise<RunAnswer>) => {
      setState({ done: 0, total: 0 });
      try {
        let r = await first();
        let idle = 0;
        while (r.finished === false && r.run) {
          const run = r.run;
          const done = r.done ?? 0;
          setState({ done, total: r.total ?? 0 });
          r = await send(FlxSetupPresetContinue, { input: { run } }, (x) => x.flxSetupPresetContinue);
          idle = r.finished === false && (r.done ?? 0) <= done ? idle + 1 : 0;
          if (idle > 3) throw new Refused(t('The change does not get any further. Undo it and try again.'), '');
        }
        return r;
      } finally {
        setState(null);
      }
    },
    [send, t],
  );
  return [state, follow];
}

type PlanStep = FlxSetupPlanQuery['flxSetupPlan'][number];
export interface StepsState {
  done: number;
  total: number;
  /** Package being worked on. */
  name: string;
}

/**
 * Installs and activates packages one small request at a time (a shared host stops long ones). Resolves to the
 * failures, as text.
 */
export function useInstall(): [StepsState | null, (slugs: string[]) => Promise<string[]>] {
  const { client, t } = useSetup();
  const [state, setState] = useState<StepsState | null>(null);
  const install = useCallback(
    async (slugs: string[]) => {
      const failed: string[] = [];
      setState({ done: 0, total: 0, name: '' });
      try {
        const plan: readonly PlanStep[] = (await client.request(FlxSetupPlan, { slugs, wpKeys: null, all: null, activate: true })).flxSetupPlan;
        for (const [i, s] of plan.entries()) {
          setState({ done: i, total: plan.length, name: s.name });
          try {
            const r = (await client.request(FlxSetupStepRun, { input: { kind: s.kind, slug: s.slug, id: s.id || null, version: s.version || null } })).flxSetupStepRun;
            const why = [...(r?.errors ?? []).map((e) => e.message), ...(r?.lines ?? []).filter((l) => !l.ok).map((l) => l.text)];
            if (!r?.ok) failed.push(s.name + ': ' + (why.join(' ') || t('The action could not be completed.')));
          } catch (e) {
            failed.push(s.name + ': ' + errorText(e, t('The action could not be completed.')));
          }
        }
      } finally {
        setState(null);
      }
      return failed;
    },
    [client, t],
  );
  return [state, install];
}
