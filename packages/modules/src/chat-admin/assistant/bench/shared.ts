// Texts and types used by the benchmark views.
import { createContext, useContext } from 'react';
import type { FlxChatBenchQuery, FlxChatBenchRunFieldsFragment, FlxChatBenchRunStartInput } from '@fluxwp/graphql/types';
import type { T } from '../../common';
import type { BadgeKind } from '../parts';

export type Bench = FlxChatBenchQuery['flxChatBench'];
export type Scenario = Bench['scenarios'][number];
export type Run = FlxChatBenchRunFieldsFragment;
/** Choices of the "new run" form; "run only this" of a scenario uses them too. */
export interface RunConfig {
  model: string;
  judge: string;
  prompt: string;
  limit: string;
  cache: string;
  /** Groups left out of the run. */
  skipped: string[];
}
export const firstConfig: RunConfig = { model: '', judge: '', prompt: 'live', limit: '0.50', cache: '', skipped: [] };
export const limitOf = (c: RunConfig): number => Number.parseFloat(c.limit) || 0.5;
export const startInput = (c: RunConfig, scenarios: string[]): FlxChatBenchRunStartInput => ({ model: c.model, judge: c.judge, prompt: c.prompt, limit: limitOf(c), cache: c.cache, scenarios });

export interface BenchActions {
  bench: Bench;
  setScenarios: (list: Scenario[]) => void;
  groupName: (id: string) => string;
  config: RunConfig;
  setConfig: (change: Partial<RunConfig>) => void;
  start: (scenarios: string[]) => Promise<void>;
  stop: (r: Run) => Promise<void>;
  resume: (r: Run) => void;
  report: (r: Run, json?: boolean) => Promise<void>;
  open: (id: number) => void;
  busy: boolean;
}
export const BenchContext = createContext<BenchActions | null>(null);
export function useBench(): BenchActions {
  const b = useContext(BenchContext);
  if (!b) throw new Error('BenchContext missing');
  return b;
}

export const percent = (part: number, all: number): string => (all ? Math.round((100 * part) / all) + '%' : '–');
export const tone = (part: number, all: number): 'success' | 'warning' | 'danger' => (all && part / all >= 0.8 ? 'success' : all && part / all >= 0.5 ? 'warning' : 'danger');

export function runStatus(status: string, t: T): [string, BadgeKind] {
  switch (status) {
    case 'running': return [t('Running'), 'info-light'];
    case 'done': return [t('Finished'), 'success-light'];
    case 'stopped': return [t('Stopped'), 'warning-light'];
    case 'limit': return [t('Cost limit reached'), 'warning-light'];
    case 'paused': return [t('Stopped: AI account'), 'warning-light'];
    default: return [status, 'secondary'];
  }
}

export function checkName(key: string, t: T): string {
  switch (key) {
    case 'handoff': return t('Handoff to the team');
    case 'donation': return t('Donation record');
    case 'price_list': return t('Price list');
    case 'order_qty': return t('Quantity');
    case 'contains': return t('Must contain');
    case 'not_contains': return t('Must not contain');
    case 'judge': return t('Judge');
    case 'tools': return t('Tool must be called');
    case 'no_tools': return t('Tool must not be called');
    case 'state': return t('Status');
    case 'outbox': return t('Outgoing message');
    default: return key;
  }
}

/** Rows of one group next to each other, in the order the groups first appear. */
export function byGroup<X extends { group: string }>(list: readonly X[]): [string, X[]][] {
  const map = new Map<string, X[]>();
  for (const x of list) {
    const rows = map.get(x.group);
    if (rows) rows.push(x);
    else map.set(x.group, [x]);
  }
  return [...map];
}
