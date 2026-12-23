// Shared pieces of the Ad conversions screen: what every page gets (texts, numbers, notices, questions), the mutation
// helper, the filter of the report pages and the ad networks. Cards, dialogs and notes are in ../parts.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import type { FlxOperation } from '@fluxwp/graphql';
import { flxQueryKey, useFlxMutation, useGraphQL } from '@fluxwp/graphql/react';
import type { FlxAdsContextFragment, FlxAdsFilterInput } from '@fluxwp/graphql/types';
import { DatePicker } from '@fluxwp/ui';
import { Button, Field, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Note, StatusBadge, type Tone } from '../parts';
import type { translator } from './i18n';

export interface Question {
  text: string;
  /** Title and button of the question. */
  ok: string;
  danger?: boolean;
  run: () => void;
}

export interface Env extends ReturnType<typeof translator> {
  locale: string;
  /** Number in the screen language. */
  num: (n: number, digits?: number) => string;
  /** A share given in percent, written in the screen language. */
  pct: (n: number, digits?: number) => string;
  /** Return on ad spend: "3.2x". */
  roas: (v: number | null | undefined) => string;
  ctx: FlxAdsContextFragment;
  /** Query of the address: what another page asked for. */
  q: URLSearchParams;
  notify: (kind: 'ok' | 'bad', text: string) => void;
  fail: (e: unknown) => void;
  ask: (q: Question) => void;
  go: (path: string) => void;
}

export const EnvContext = createContext<Env | null>(null);

export function useEnv(): Env {
  const e = useContext(EnvContext);
  if (!e) throw new Error('Ads environment missing');
  return e;
}

type Payload = { errors: ReadonlyArray<{ message: string }> } | null | undefined;

/** One write: payload errors become a notice, success a notice and a refresh of the listed queries. */
export function useAct<R, V>(
  op: FlxOperation<R, V>,
  pick: (r: R) => Payload,
  done: string | ((r: R) => string),
  refresh: ReadonlyArray<{ name: string }>,
  after?: (r: R) => void,
) {
  const env = useEnv();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  return useFlxMutation(op, {
    onSuccess: (r) => {
      const p = pick(r);
      if (!p) return env.fail(null);
      if (p.errors.length) return env.notify('bad', p.errors.map((e) => e.message).join(' '));
      env.notify('ok', typeof done === 'function' ? done(r) : done);
      for (const o of refresh) void qc.invalidateQueries({ queryKey: flxQueryKey(scope, o) });
      after?.(r);
    },
    onError: env.fail,
  });
}

/** Error state of a query. */
export function Failed({ q, t }: { q: { error: Error | null; refetch?: () => unknown }; t: Env['t'] }) {
  return (
    <Note kind="bad">
      <div className="flxpt-row">
        {q.error?.message || t('The action could not be completed.')}
        {q.refetch && (
          <Button type="button" variant="outline" size="sm" onClick={() => void q.refetch?.()}>
            {t('Try again')}
          </Button>
        )}
      </div>
    </Note>
  );
}

/** Something this page needs is not set up yet. */
export function SetupNote({ children }: { children: ReactNode }) {
  const { t, ctx, go } = useEnv();
  return (
    <Note kind="warn">
      <div className="flxpt-stack">
        <p>{children}</p>
        {ctx.canManage && (
          <div>
            <Button type="button" variant="outline" size="sm" onClick={() => go('settings')}>
              {t('Settings')}
            </Button>
          </div>
        )}
      </div>
    </Note>
  );
}

/** A name with the colour of its ad network. */
export const Channel = ({ ch, children }: { ch: string; children: ReactNode }) => (
  <span className="flxads-channel">
    <i className={'flxads-dot is-' + (ch || 'none')} aria-hidden="true" />
    <span className="flxpt-cell">{children}</span>
  </span>
);

export const Dash = ({ children = '—' }: { children?: ReactNode }) => <span className="flxpt-muted">{children}</span>;

const LEVELS: Record<string, Tone> = { good: 'ok', mid: 'warn', bad: 'bad' };
export function Roas({ v, level }: { v: number | null | undefined; level: string }) {
  const { roas } = useEnv();
  return v == null ? <Dash /> : <StatusBadge tone={LEVELS[level]}>{roas(v)}</StatusBadge>;
}

/** Tones as the server names them: ok, warn, bad, or the state of a sending (sent, pending, failed). */
const TONES: Record<string, Tone> = { ok: 'ok', good: 'ok', sent: 'ok', warn: 'warn', pending: 'warn', bad: 'bad', failed: 'bad', info: 'info' };
export const toneOf = (name: string): Tone | undefined => TONES[name];

export function DeleteButton({ name, disabled, onClick }: { name: string; disabled?: boolean; onClick: () => void }) {
  const { t } = useEnv();
  return (
    <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} title={t('Delete')} aria-label={t('Delete') + ' · ' + name} onClick={onClick}>
      <Trash2 aria-hidden="true" />
    </Button>
  );
}

/** Report filter; `kind` and `by` are the fields "Show" and "Group by". */
export interface Filter {
  range: string;
  from: string;
  to: string;
  kind: string;
  by: string;
  channel: string;
}

export const toVars = (f: Filter): FlxAdsFilterInput => ({
  range: f.range,
  from: f.range === 'custom' ? f.from : undefined,
  to: f.range === 'custom' ? f.to : undefined,
  kind: f.kind,
  by: f.by || undefined,
  channel: f.channel || undefined,
});

/** The bar edits a draft; the report follows once it is applied. */
export function useFilter(init: Partial<Filter> = {}) {
  const [draft, setDraft] = useState<Filter>({ range: '30', from: '', to: '', kind: 'all', by: 'channel', channel: '', ...init });
  const [applied, setApplied] = useState<Filter>(draft);
  return {
    draft,
    applied,
    patch: (p: Partial<Filter>) => setDraft((d) => ({ ...d, ...p })),
    apply: () => setApplied(draft),
    /** Changes the report at once, without the bar. */
    jump: (p: Partial<Filter>) => {
      setDraft({ ...applied, ...p });
      setApplied({ ...applied, ...p });
    },
  };
}

/** Period / show / group-by bar of the report-like pages. */
export function FilterBar({ f, dims, ranges, periodLabel, from, to, showKind = true }: {
  f: ReturnType<typeof useFilter>;
  dims?: ReadonlyArray<{ key: string; label: string }>;
  ranges: ReadonlyArray<'7' | '30' | '90' | '365' | 'custom'>;
  periodLabel?: string;
  from: string;
  to: string;
  showKind?: boolean;
}) {
  const { t } = useEnv();
  const names = { '7': t('Last 7 days'), '30': t('Last 30 days'), '90': t('Last 90 days'), '365': t('Last 12 months'), custom: t('Custom') };
  const d = f.draft;
  return (
    <form
      className="flxads-filters"
      onSubmit={(e) => {
        e.preventDefault();
        f.apply();
      }}
    >
      <Field label={periodLabel ?? t('Period')}>
        <SelectField value={d.range} onValueChange={(range) => f.patch({ range, from: d.from || from, to: d.to || to })}>
          {ranges.map((k) => (
            <SelectOption key={k} value={k}>
              {names[k]}
            </SelectOption>
          ))}
        </SelectField>
      </Field>
      {d.range === 'custom' && (
        <>
          <Field label={t('From')}>
            <DatePicker value={d.from || from} onChange={(v) => f.patch({ from: v })} />
          </Field>
          <Field label={t('To')}>
            <DatePicker value={d.to || to} onChange={(v) => f.patch({ to: v })} />
          </Field>
        </>
      )}
      {showKind && (
        <Field label={t('Show')}>
          <SelectField value={d.kind} onValueChange={(kind) => f.patch({ kind })}>
            <SelectOption value="all">{t('Donations and orders')}</SelectOption>
            <SelectOption value="donations">{t('Donations')}</SelectOption>
            <SelectOption value="orders">{t('Shop orders')}</SelectOption>
          </SelectField>
        </Field>
      )}
      {dims && (
        <Field label={t('Group by')}>
          <SelectField value={d.by} onValueChange={(by) => f.patch({ by })}>
            {dims.map((o) => (
              <SelectOption key={o.key} value={o.key}>
                {o.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
      )}
      <Button type="submit" variant="outline">
        {t('Apply')}
      </Button>
    </form>
  );
}

/** Opens Studio with the brief and the dates of a season filled in. */
export const draftPath = (o: { brief: string; start: string; end: string }) => 'studio?' + new URLSearchParams({ brief: o.brief, start: o.start, end: o.end }).toString();
