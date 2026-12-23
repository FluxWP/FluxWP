// Shared pieces of the Application settings and App access screens: translator, notices, confirm dialog,
// date formatting, and the "payload with errors" helper every mutation uses.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTable, Screen, type DataTableProps, type SectionNavigation } from '@fluxwp/ui';
import { Alert, AlertAction, AlertDescription, AlertTitle, Button, SaveBar, Textarea } from '@fluxwp/ui/reui';
import { KeyRound, X } from 'lucide-react';
import { useHost } from '../host';
import { Callout, ConfirmDialog, NoticeBar, useLeaveGuard, type PanelConfirm, type PanelNotice } from '../panelParts';
import { translator, type Translate } from './i18n';

type Tn = (single: string, plural: string, n: number, ...args: (string | number)[]) => string;

interface Ctx {
  t: Translate;
  tn: Tn;
  lang: string;
  /** Show a result line at the top of the page. */
  told: (text: string) => void;
  /** Show an error line; an unknown error becomes the generic text. */
  fail: (e: unknown) => void;
  /** Ask before a destructive action. */
  ask: (c: PanelConfirm) => void;
  /** Format a Unix time as date + time; 0 = em dash. */
  when: (ts: number) => string;
}

const ScreenContext = createContext<Ctx | null>(null);

export function useScreen(): Ctx {
  const c = useContext(ScreenContext);
  if (!c) throw new Error('ScreenProvider missing');
  return c;
}

export function ScreenProvider<T extends string>({ children, title, actions, sections, bare }: { children: ReactNode; title: string; actions?: ReactNode; sections?: SectionNavigation<T>; /** Inside another page (the profile's App access tab): no page title or frame. */ bare?: boolean }) {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t, tn } = useMemo(() => translator(i18n.language), [i18n.language]);
  const [notice, setNotice] = useState<PanelNotice | null>(null);
  const [confirm, setConfirm] = useState<PanelConfirm | null>(null);
  const value = useMemo<Ctx>(
    () => ({
      t,
      tn,
      lang: i18n.language,
      told: (text) => {
        setNotice({ kind: 'success', text });
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
      },
      fail: (e) => setNotice({ kind: 'error', text: e instanceof Error && e.message ? e.message : t('The action could not be completed.') }),
      ask: setConfirm,
      when: (ts) => (ts ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ts * 1000)) : '—'),
    }),
    [t, tn, i18n.language],
  );
  const bar = <NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />;
  const body = (
    <>
      {children}
      {confirm && (
        <ConfirmDialog
          confirm={{
            ...confirm,
            run: () => {
              confirm.run();
              setConfirm(null);
            },
          }}
          onClose={() => setConfirm(null)}
          cancelLabel={t('Cancel')}
        />
      )}
    </>
  );
  return (
    <ScreenContext.Provider value={value}>
      {bare ? (
        <div className="flxas-app flxpp-app flx-reui flxpp-stack">
          {bar}
          {actions && <div className="flxpp-row">{actions}</div>}
          {body}
        </div>
      ) : (
        <Screen<T> className="flxas-app flxpp-app flx-reui" icon={host.appIcon} title={title} actions={actions} notice={bar} {...(sections ? { sections } : {})}>
          {body}
        </Screen>
      )}
    </ScreenContext.Provider>
  );
}

/** Error messages of a mutation payload (empty = ok). */
export const payloadError = (errors: { message: string }[] | null | undefined): string => (errors ?? []).map((e) => e.message).join(' ');

/** The section could not be read. */
export function LoadError({ error }: { error: Error | null }) {
  const { t } = useScreen();
  return <Callout kind="error">{error?.message || t('The action could not be completed.')}</Callout>;
}

export function Lead({ children }: { children: ReactNode }) {
  return <p className="flxas-lead">{children}</p>;
}

/** Save at the end of a section's form; also asks before the page is left with unsaved changes. */
export function FormSave({ busy, dirty, children }: { busy: boolean; dirty: boolean; children?: ReactNode }) {
  const { t } = useScreen();
  useLeaveGuard(dirty);
  return (
    <SaveBar label={t('Save')} busy={busy} dirty={dirty} dirtyLabel={t('Unsaved changes')}>
      {children}
    </SaveBar>
  );
}

/** One of the lists of this screen: all rows are here, so there is no search or paging. */
export function List<Row>({ title, empty, ...table }: Omit<DataTableProps<Row>, 'label' | 'locale' | 'status' | 'header'> & { title: string; empty: string }) {
  const { lang } = useScreen();
  return <DataTable<Row> {...table} label={title} locale={lang} header={<h2 className="flxpp-sub">{title}</h2>} status={table.rows.length ? undefined : <p role="status">{empty}</p>} />;
}

/** Addresses and names to copy into another system. */
export function Meta({ rows }: { rows: [label: string, codes: string[]][] }) {
  return (
    <dl className="flxas-meta">
      {rows.map(([label, codes]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className="flxpp-row" dir="ltr">
            {codes.map((c) => (
              <span key={c} className="flxpp-code">
                {c}
              </span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A secret shown once (API key, client secret). */
export function Secret({ title, value, onClose }: { title: string; value: string; onClose: () => void }) {
  const { t } = useScreen();
  return (
    <Alert variant="info" role="status">
      <KeyRound aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <Textarea readOnly className="flxpp-mono" aria-label={title} rows={Math.min(3, value.split('\n').length)} value={value} onFocus={(e) => e.currentTarget.select()} />
      </AlertDescription>
      <AlertAction>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Close')} onClick={onClose}>
          <X aria-hidden="true" />
        </Button>
      </AlertAction>
    </Alert>
  );
}
