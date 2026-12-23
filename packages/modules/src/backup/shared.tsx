// Shared pieces of the Backups screen: the context the panels use, byte formatting, the type badge.
import { createContext, useContext, type ReactNode } from 'react';
import { Alert, AlertAction, AlertDescription, Badge, Card, CardAction, CardContent, CardHeader, CardTitle } from '@fluxwp/ui/reui';
import type { FlxBackupHealthFieldsFragment, FlxBackupJobFieldsFragment, FlxBackupRowFragment } from '@fluxwp/graphql/types';
import type { Translate } from './i18n';

export type Job = FlxBackupJobFieldsFragment;
export type Row = FlxBackupRowFragment;
export type Health = FlxBackupHealthFieldsFragment;
export type Page = 'dashboard' | 'list' | 'settings' | `detail:${string}`;

export interface Ctx {
  t: Translate;
  tn: (single: string, plural: string, n: number, ...args: (string | number)[]) => string;
  lang: string;
  go: (page: Page) => void;
  openBackup: () => void;
  openRestore: (row: Row) => void;
  askDelete: (ids: string[], then?: () => void) => void;
  told: (text: string) => void;
  failed: (e: unknown) => void;
  /** A job runs: dialogs that start another job are blocked. */
  busy: boolean;
  /** Refetch everything that shows backups. */
  refresh: () => void;
}

export const BackupCtx = createContext<Ctx | null>(null);
export const useBackup = (): Ctx => {
  const c = useContext(BackupCtx);
  if (!c) throw new Error('BackupCtx missing');
  return c;
};

export function bytes(n: number, lang: string): string {
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return new Intl.NumberFormat(lang, { maximumFractionDigits: i ? 1 : 0 }).format(v) + ' ' + (u[i] ?? 'B');
}

/** The colour of a type or a section, as the server and the charts use it. */
export function Dot({ color }: { color: string }) {
  return <i className="flxy-dot" style={{ background: color }} aria-hidden="true" />;
}

export function TypeBadge({ label, color }: { label: string; color: string }) {
  return (
    <Badge variant="outline" className="flxy-type">
      <Dot color={color} />
      {label}
    </Badge>
  );
}

/** A message in the page. */
export function Note({ tone, role, children, action }: { tone: 'success' | 'warning' | 'destructive' | 'default'; role?: 'alert' | 'status' | 'note'; children: ReactNode; action?: ReactNode }) {
  return (
    <Alert variant={tone} role={role ?? (tone === 'destructive' ? 'alert' : 'status')}>
      <AlertDescription>{children}</AlertDescription>
      {action && <AlertAction>{action}</AlertAction>}
    </Alert>
  );
}

/** One titled block of a page. */
export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        {actions && <CardAction className="flxy-acts">{actions}</CardAction>}
      </CardHeader>
      <CardContent className="flxy-stack">{children}</CardContent>
    </Card>
  );
}

export const errText = (e: unknown, t: Translate): string => (e instanceof Error && e.message ? e.message : t('An error occurred.'));
