// Shared by the connection list, form and dialogs: types, the flxi/v1 calls and the small status texts.
import { useCallback } from 'react';
import type { FlxMailConnectionsQuery } from '@fluxwp/graphql/types';
import { useHost } from '../../host';
import type { Tone } from '../../parts';
import type { Translate } from '../i18n';

export type Data = FlxMailConnectionsQuery['flxMailConnections'];
export type Conn = Data['items'][number];
export type Val = string | number | boolean;
export interface WaState {
  state: string;
  me?: string;
  name?: string;
  error?: string;
}
export interface Status {
  text: string;
  kind: '' | 'ok' | 'err';
}
export const NO_STATUS: Status = { text: '', kind: '' };

/** Template of the WhatsApp Cloud API. */
export interface Tpl {
  name: string;
  lang: string;
  status: string;
  category?: string;
  body?: string;
  params: number;
}

export type Open =
  | { kind: 'wa'; id: number; name: string; pick: boolean; number: string }
  | { kind: 'test'; conn: Conn }
  | { kind: 'prov'; conn: Conn }
  | { kind: 'server'; conn: Conn }
  | { kind: 'wac'; id: number; name: string }
  | { kind: 'del'; conn: Conn }
  | null;

export type Nav = (query?: Record<string, string>) => void;

/** JSON object from the FlxJSON scalar (PHP sends [] for an empty map). */
export function obj(v: unknown): Record<string, Val> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, Val>) : {};
}

/** Types that run on an own server and link a phone with a QR code. */
export const isEvo = (type: string) => ['evolution', 'flxwpapi', 'openwa', 'gowa'].includes(type);

export const CHANNELS = [
  ['whatsapp', 'WhatsApp'],
  ['sms', 'SMS'],
] as const;

export function stateLabel(t: Translate, s: WaState): string {
  const m: Record<string, string> = {
    open: t('Connected'),
    connecting: t('Waiting for QR'),
    close: t('Not connected'),
    missing: t('Not on the server'),
    error: t('Server unreachable'),
    new: t('No account yet'),
  };
  const label = m[s.state] ?? t('Status unknown');
  return s.state === 'open' && s.me ? label + ' · ' + s.me : label;
}

export const stateTone = (state: string): Tone | undefined => (state === 'open' ? 'ok' : state === 'connecting' ? 'warn' : state === 'error' || state === 'missing' ? 'bad' : undefined);

export function StatusText({ s, className = '' }: { s: Status; className?: string }) {
  return (
    <span className={(s.kind === 'ok' ? 'flxmail-ok' : s.kind === 'err' ? 'flxmail-bad' : 'flxpt-muted') + (className ? ' ' + className : '')} aria-live="polite">
      {s.text}
    </span>
  );
}

/** A flxi/v1 call; the host client adds the nonce (wp-admin) or the token (app). */
export function useRest() {
  const host = useHost();
  return useCallback(
    <T,>(path: string, body?: unknown): Promise<T> => {
      const [p = '', q = ''] = path.split('?');
      const query: Record<string, string> = {};
      new URLSearchParams(q).forEach((v, k) => (query[k] = v));
      return host.client<T>('flxi/v1/' + p, body === undefined ? { method: 'GET', query } : { method: 'POST', body, query });
    },
    [host.client],
  );
}
