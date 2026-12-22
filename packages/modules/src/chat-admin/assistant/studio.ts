// What the tabs of the assistant page share: the page data, the month's usage, short messages and the text to test.
import { createContext, useContext, useEffect, useRef } from 'react';
import type { FlxChatAssistantQuery } from '@fluxwp/graphql/types';
import { useVisible, type T } from '../common';

export const TABS = ['chats', 'prompt', 'docs', 'editor', 'test', 'bench', 'memory', 'jobs'] as const;
export type Tab = (typeof TABS)[number];
export type Assistant = FlxChatAssistantQuery['flxChatAssistant'];
export type Prompt = Assistant['prompt'];
export type Version = Prompt['versions'][number];
export type Docs = Assistant['docs'];
export type Month = Assistant['month'];

export interface Studio {
  data: Assistant;
  month: Month;
  tab: Tab;
  go: (tab: Tab) => void;
  /** A short message at the bottom of the screen; stays longer when something went wrong. */
  say: (text: string, bad?: boolean) => void;
  fail: (e: unknown) => void;
  setPrompt: (p: Prompt) => void;
  setDocs: (d: Docs) => void;
  setMonth: (m: Month) => void;
  /** Text of a version; '' is the built-in one. */
  textOf: (id: string) => Promise<string>;
  /** Instructions the test chat uses: 'live', 'draft' (the text below) or a version id prefixed with v: */
  source: string;
  setSource: (s: string) => void;
  draft: { text: string; label: string } | null;
  testWith: (text: string, label: string) => void;
}

export const StudioContext = createContext<Studio | null>(null);
export function useStudio(): Studio {
  const s = useContext(StudioContext);
  if (!s) throw new Error('StudioContext missing');
  return s;
}

export const versionLabel = (v: Version | null, t: T): string => (v ? v.note || t('Version {id}', { id: v.id }) : t('Built-in text'));

/** Runs every `seconds` while the tab is on screen and the browser tab is visible. */
export function usePolling(on: boolean, seconds: number, work: () => void) {
  const visible = useVisible();
  const latest = useRef(work);
  latest.current = work;
  useEffect(() => {
    if (!on || !visible) return;
    const timer = window.setInterval(() => latest.current(), seconds * 1000);
    return () => window.clearInterval(timer);
  }, [on, visible, seconds]);
}
