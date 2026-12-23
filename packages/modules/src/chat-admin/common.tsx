// Shared parts of the Flux Chat admin screens (settings, reports, assistant): GraphQL provider, texts, address, plain tables.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider } from '@fluxwp/graphql/react';
import { Field, SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { loadTexts, translator, useTextsVersion } from './i18n';
import './chat-admin.css';

export function ChatAdminRoot({ children }: { children: ReactNode }) {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      {children}
    </FlxGraphQLProvider>
  );
}

/** Texts and number formats in the reader's language. */
export function useTexts() {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const version = useTextsVersion();
  useEffect(() => void loadTexts(lang), [lang]);
  return useMemo(() => {
    const { t, tn } = translator(lang);
    const num = (v: number, max = 0, min = 0) => new Intl.NumberFormat(lang, { maximumFractionDigits: max, minimumFractionDigits: min }).format(v);
    return { t, tn, lang, num };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, version]);
}
export type Texts = ReturnType<typeof useTexts>;
export type T = Texts['t'];

/** wp-admin page address. */
export function useAdminUrl(): (page: string) => string {
  const { adminUrl } = useHost();
  return (page) => (adminUrl ?? '/wp-admin/') + 'admin.php?page=' + page;
}

export function errorText(e: unknown, t: T): string {
  return e instanceof Error && e.message ? e.message : t('Something went wrong.');
}

/** The first problem of a mutation payload, or '' when it worked. */
export function payloadError(p: { errors: ReadonlyArray<{ message: string }> } | null | undefined, t: T): string {
  if (!p) return t('Something went wrong.');
  return p.errors.map((e) => e.message).join(' ');
}

/** Is the browser tab visible? Polling stops while it is not. */
export function useVisible(): boolean {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible;
}

/** The open tab, kept in the address as ?tab= so a reload and a shared link open the same one. Old #tab links work too. */
export function useTab<Id extends string>(ids: readonly Id[], fallback: Id): [Id, (id: Id) => void] {
  const host = useHost();
  const known = (v: string | null | undefined): Id | undefined => ids.find((x) => x === v);
  const [tab, setTab] = useState<Id>(() => known(host.startPage) ?? known(window.location.hash.slice(1)) ?? fallback);
  const change = (next: Id) => {
    setTab(next);
    if (host.mode !== 'wp') return;
    const url = new URL(window.location.href);
    url.searchParams.set('tab', next);
    url.hash = '';
    for (const k of ['groups', 'saved', 'err']) url.searchParams.delete(k);
    window.history.replaceState(window.history.state, '', url.toString());
  };
  return [tab, change];
}

/** A labelled select with typed values. */
export function Choice<V extends string>({ label, disabled, value, options, onChange }: { label: string; disabled?: boolean; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <Field label={label}>
      <SelectField
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          const hit = options.find(([v]) => v === next);
          if (hit) onChange(hit[0]);
        }}
      >
        {options.map(([v, text]) => (
          <SelectOption key={v} value={v}>{text}</SelectOption>
        ))}
      </SelectField>
    </Field>
  );
}

export interface TableLine {
  key: string | number;
  cells: ReactNode[];
}
/** A plain table that scrolls sideways when it does not fit. */
export function DataRows({ head, lines, label }: { head: ReactNode[]; lines: TableLine[]; label: string }) {
  return (
    <div className="flxca-table" tabIndex={0} role="region" aria-label={label}>
      <Table>
        <TableHeader>
          <TableRow>
            {head.map((x, i) => (
              <TableHead key={i}>{x}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((l) => (
            <TableRow key={l.key}>
              {l.cells.map((x, i) => (
                <TableCell key={i}>{x}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
