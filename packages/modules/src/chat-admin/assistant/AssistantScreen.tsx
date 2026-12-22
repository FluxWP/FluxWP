// AI assistant (wp-admin page flx-chat-asistan): its chats, instructions, documents, AI editor, test chat, benchmark,
// contact memory and background jobs. A tab stays mounted once it is opened, so a test or an unsaved text survives
// looking at another one; only the open tab polls.
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatAssistant, FlxChatAssistantCloud, FlxChatPromptText } from '@fluxwp/graphql/operations';
import type { FlxChatAssistantQuery } from '@fluxwp/graphql/types';
import { Loading, Screen } from '@fluxwp/ui';
import { Button } from '@fluxwp/ui/reui';
import { BookText, Brain, FileText, FlaskConical, Gauge, ListChecks, MessagesSquare, Settings, Sparkles } from 'lucide-react';
import { useHost } from '../../host';
import { ChatAdminRoot, errorText, Note, useAdminUrl, useTab, useTexts } from '../common';
import { ChatsTab } from './ChatsTab';
import { DocsTab } from './DocsTab';
import { JobsTab } from './JobsTab';
import { MemoryTab } from './MemoryTab';
import { AssistantBanner } from './parts';
import { PromptTab } from './PromptTab';
import { StudioContext, TABS, type Assistant, type Month, type Studio, type Tab } from './studio';
import './assistant.css';

const EditorTab = lazy(() => import('./EditorTab').then((m) => ({ default: m.EditorTab })));
const TestTab = lazy(() => import('./TestTab').then((m) => ({ default: m.TestTab })));
const BenchTab = lazy(() => import('./bench/BenchTab').then((m) => ({ default: m.BenchTab })));

export function AssistantScreen() {
  return (
    <ChatAdminRoot>
      <AssistantPage />
    </ChatAdminRoot>
  );
}

const content: Record<Tab, () => ReactNode> = {
  chats: () => <ChatsTab />,
  prompt: () => <PromptTab />,
  docs: () => <DocsTab />,
  editor: () => <EditorTab />,
  test: () => <TestTab />,
  bench: () => <BenchTab />,
  memory: () => <MemoryTab />,
  jobs: () => <JobsTab />,
};

function AssistantPage() {
  const host = useHost();
  const { t } = useTexts();
  const admin = useAdminUrl();
  const { client, scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxChatAssistant, {});
  const cloud = useFlxQuery(FlxChatAssistantCloud, {}, { staleTime: 300_000, retry: false });
  const [tab, setTab] = useTab(TABS, 'chats');
  const [opened, setOpened] = useState<ReadonlySet<Tab>>(() => new Set([tab]));
  const [month, setMonth] = useState<Month | null>(null);
  const [draft, setDraft] = useState<Studio['draft']>(null);
  const [source, setSource] = useState('live');
  const [toast, setToast] = useState<{ text: string; bad: boolean; id: number } | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.bad ? 8000 : 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const data = q.data?.flxChatAssistant;
  const studio = useMemo((): Studio | null => {
    if (!data) return null;
    const put = (change: Partial<Assistant>) =>
      qc.setQueryData<FlxChatAssistantQuery>(flxQueryKey(scope, FlxChatAssistant, {}), (old) => old && { flxChatAssistant: { ...old.flxChatAssistant, ...change } });
    const say: Studio['say'] = (text, bad = false) => setToast({ text, bad, id: ++seq.current });
    const go = (next: Tab) => {
      setOpened((now) => (now.has(next) ? now : new Set(now).add(next)));
      setTab(next);
    };
    return {
      data,
      month: month ?? data.month,
      tab,
      go,
      say,
      fail: (e) => say(errorText(e, t), true),
      setPrompt: (prompt) => put({ prompt }),
      setDocs: (docs) => put({ docs }),
      setMonth,
      textOf: async (id) => {
        if (id === data.prompt.active) return data.prompt.text;
        const r = await qc.fetchQuery({
          queryKey: flxQueryKey(scope, FlxChatPromptText, { id }),
          queryFn: () => client.request(FlxChatPromptText, { id }),
          staleTime: Infinity,
        });
        return r.flxChatPromptText;
      },
      source,
      setSource,
      draft,
      testWith: (text, label) => {
        setDraft({ text, label });
        setSource('draft');
        go('test');
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, month, tab, draft, source, t, client, scope]);

  const items: { id: Tab; label: string; icon: ReactNode }[] = [
    { id: 'chats', label: t('Chats'), icon: <MessagesSquare /> },
    { id: 'prompt', label: t('Instructions'), icon: <BookText /> },
    { id: 'docs', label: t('Documents'), icon: <FileText /> },
    { id: 'editor', label: t('Edit with AI'), icon: <Sparkles /> },
    { id: 'test', label: t('Test chat'), icon: <FlaskConical /> },
    { id: 'bench', label: t('Benchmark'), icon: <Gauge /> },
    { id: 'memory', label: t('Memory'), icon: <Brain /> },
    { id: 'jobs', label: t('Background'), icon: <ListChecks /> },
  ];

  return (
    <Screen
      className="flxca flxca-as flx-reui"
      width="wide"
      icon={host.appIcon}
      title={t('AI assistant')}
      subtitle={t('Monitor the chats the assistant handles, edit its instructions and documents, and test changes before publishing them.')}
      actions={
        <Button asChild variant="outline">
          <a href={admin('flx-chat-ayarlar&tab=ai')}>
            <Settings size={16} />
            {t('Assistant settings')}
          </a>
        </Button>
      }
      sections={{ label: t('AI assistant'), items, current: tab, onChange: (id: Tab) => (studio ? studio.go(id) : setTab(id)) }}
    >
      {!studio ? (
        q.isError ? <Note kind="destructive">{errorText(q.error, t)}</Note> : <Loading />
      ) : (
        <StudioContext.Provider value={studio}>
          {tab !== 'memory' && tab !== 'jobs' && <AssistantBanner cloud={cloud.data?.flxChatAssistantCloud} />}
          {TABS.filter((id) => id === tab || opened.has(id)).map((id) => (
            <div key={id} hidden={id !== tab}>
              <Suspense fallback={<Loading />}>{content[id]()}</Suspense>
            </div>
          ))}
        </StudioContext.Provider>
      )}
      <div className="flxca-toast" role="status" aria-live="polite">
        {toast && (
          <div key={toast.id} className={toast.bad ? 'is-bad' : undefined}>
            {toast.text}
          </div>
        )}
      </div>
    </Screen>
  );
}
