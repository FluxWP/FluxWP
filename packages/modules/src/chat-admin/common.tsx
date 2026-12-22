// Shared parts of the Flux Chat admin screens (settings, reports, assistant): GraphQL provider, texts, notices, layout.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider } from '@fluxwp/graphql/react';
import { useOverlay } from '@fluxwp/ui';
import { Alert, AlertDescription, Button, Dialog, DialogContent, DialogHeader, DialogTitle, SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { X } from 'lucide-react';
import { useHost } from '../host';
import { loadTexts, translator, useTextsVersion } from './i18n';
import './chat-admin.css';

export type Notice = { kind: 'success' | 'warning' | 'destructive' | 'info'; text: ReactNode };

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

export function NoticeBar({ notice, onClose }: { notice: Notice | null; onClose?: () => void }) {
  const { t } = useTexts();
  if (!notice) return null;
  return (
    <Alert variant={notice.kind} className="flxca-notice" role={notice.kind === 'destructive' ? 'alert' : 'status'}>
      <AlertDescription>{notice.text}</AlertDescription>
      {onClose && (
        <Button type="button" variant="ghost" size="icon-xs" className="flxca-notice__x" aria-label={t('Close')} onClick={onClose}>
          <X size={14} />
        </Button>
      )}
    </Alert>
  );
}

/** A note inside a card. */
export function Note({ kind = 'info', children }: { kind?: Notice['kind']; children: ReactNode }) {
  return (
    <Alert variant={kind} role="note" className="flxca-note">
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

export function Block({ title, id, lead, actions, children, className }: { title?: ReactNode; id?: string; lead?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={'flxca-card' + (className ? ' ' + className : '')} id={id}>
      {(title || actions) && (
        <div className="flxca-card__head">
          {title && <h2>{title}</h2>}
          {actions}
        </div>
      )}
      {lead && <p className="flxca-lead">{lead}</p>}
      {children}
    </section>
  );
}

/** Label, control and help line. The control gets the id. */
export function Field({ label, note, className, children }: { label?: ReactNode; note?: ReactNode; className?: string; children: (id: string, noteId: string | undefined) => ReactNode }) {
  const id = useId();
  return (
    <div className={'flxca-field' + (className ? ' ' + className : '')}>
      {label && <label htmlFor={id}>{label}</label>}
      {children(id, note ? id + '-n' : undefined)}
      {note && <small id={id + '-n'}>{note}</small>}
    </div>
  );
}

/** A labelled select with typed values. */
export function Choice<V extends string>({ label, note, disabled, value, options, onChange }: { label: string; note?: ReactNode; disabled?: boolean; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <Field label={label} note={note}>
      {(id) => (
        <SelectField
          id={id}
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
      )}
    </Field>
  );
}

/** A dialog that gives the focus back to the control it was opened from. */
export function ChatDialog({ title, className = '', onClose, children }: { title: string; className?: string; onClose: () => void; children: ReactNode }) {
  const trigger = useRef<HTMLElement | null>(null);
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={'flxca-dialog ' + className}
        aria-describedby={undefined}
        onOpenAutoFocus={() => {
          trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(e) => {
          if (trigger.current?.isConnected) {
            e.preventDefault();
            trigger.current.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Save bar: always reachable at the bottom of the screen. */
export function SaveBar({ dirty, busy, onSave, onReset }: { dirty: boolean; busy: boolean; onSave: () => void; onReset: () => void }) {
  const { t } = useTexts();
  return (
    <div className={'flxca-save' + (dirty ? ' is-dirty' : '')}>
      {dirty && <span className="flxca-save__text">{t('You have unsaved changes')}</span>}
      {dirty && (
        <Button type="button" variant="ghost" disabled={busy} onClick={onReset}>
          {t('Undo')}
        </Button>
      )}
      <Button type="button" disabled={busy || !dirty} aria-busy={busy} onClick={onSave}>
        {busy ? t('Saving…') : t('Save')}
      </Button>
    </div>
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
