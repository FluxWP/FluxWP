// Shared pieces of the Performance screen: translator hook, formats, tables, facts, questions.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { FlxSpeedConfigQuery, FlxSpeedRecordRowFragment } from '@fluxwp/graphql/types';
import { Empty } from '@fluxwp/ui';
import { Button, DialogFooter, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { Note, Section } from '../parts';
import { Window } from '../window';
import { translator, type Translate } from './i18n';

export { Note, Section };

export type Config = FlxSpeedConfigQuery['flxSpeedConfig'];
export type RecordRow = FlxSpeedRecordRowFragment;
export type Tone = 'NONE' | 'WARNING' | 'ERROR';

export interface RecordFilter {
  hours: string;
  flag: string;
  type: string;
  q: string;
  slow: boolean;
}
export const emptyFilter: RecordFilter = { hours: '', flag: '', type: '', q: '', slow: false };

export interface SpeedCtx {
  config: Config;
  /** Opens a tab (and optionally a record or a record filter). */
  go: (tab: string, extra?: { id?: number; filter?: Partial<RecordFilter>; hours?: number }) => void;
  notify: (kind: 'success' | 'error', text: string) => void;
  /** Summary period in hours, shared between the Summary links and the Records filter. */
  hours: number;
  setHours: (h: number) => void;
}

const Ctx = createContext<SpeedCtx | null>(null);
export const SpeedProvider = Ctx.Provider;

export function useSpeed(): SpeedCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('SpeedProvider missing');
  return c;
}

export function useT() {
  const { i18n } = useTranslation();
  return useMemo(() => ({ ...translator(i18n.language), lang: i18n.language }), [i18n.language]);
}

export type Tr = Translate;

export const num = (n: number, lang: string, digits = 0): string => n.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const fmtMs = (ms: number, lang: string): string => (ms >= 1000 ? num(ms / 1000, lang, 2) + ' s' : num(Math.round(ms), lang) + ' ms');
export const fmtKb = (kb: number, lang: string): string => (kb >= 1024 ? num(kb / 1024, lang, 1) + ' MB' : num(kb, lang) + ' KB');
export const fmtBytes = (b: number, lang: string): string => {
  if (!b || b <= 0) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = b;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return num(v, lang, i ? 1 : 0) + ' ' + u[i];
};

const TONES: Record<string, 'default' | 'warning' | 'danger'> = { NONE: 'default', WARNING: 'warning', ERROR: 'danger' };
/** The server's judgement of a value as the colour of a Stat. */
export const statTone = (tone: Tone | string) => TONES[tone] ?? 'default';

/** Rows of values; on a phone every row is a card with the names next to the values. */
export function DataList({ label, head, rows, empty, numeric = [] }: { label: string; head: string[]; rows: ReactNode[][]; empty: string; numeric?: number[] }) {
  if (rows.length === 0) return <Empty title={empty} />;
  return (
    <Table className="flxpf-list" aria-label={label}>
      <TableHeader>
        <TableRow>
          {head.map((h, i) => (
            <TableHead key={i} scope="col" className={numeric.includes(i) ? 'flxpf-num' : undefined}>
              {h}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}>
            {r.map((c, j) => (
              <TableCell key={j} data-label={head[j]} data-empty={c === '' || undefined} className={numeric.includes(j) ? 'flxpf-num' : undefined}>
                <div>{c}</div>
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** A titled card of names and values (server, database, resources). */
export function Facts({ title, rows }: { title: string; rows: { label: string; value: string }[] }) {
  return (
    <Section title={title}>
      <dl className="flxpf-facts">
        {rows.map((r, i) => (
          <div key={i}>
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

/** Asks before something runs. */
export function Ask({ title, text, action, danger, onClose, onYes }: { title: string; text: string; action: string; danger?: boolean; onClose: () => void; onYes: () => void }) {
  const { t } = useT();
  return (
    <Window title={title} text={text} onClose={onClose}>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button
          type="button"
          variant={danger ? 'destructive' : 'default'}
          onClick={() => {
            onYes();
            onClose();
          }}
        >
          {action}
        </Button>
      </DialogFooter>
    </Window>
  );
}

export function Failed({ error }: { error: unknown }) {
  const { t } = useT();
  return <Note tone="destructive">{errorText(error, t('The action could not be completed.'))}</Note>;
}

export function errorText(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}
