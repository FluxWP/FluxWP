// Call Center settings (wp-admin page flx-chat-ayarlar). Every tab shares one form: what is typed in a tab stays while
// another one is open, and Save sends everything that changed.
import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatSettings, FlxChatSettingsSave, FlxChatSystemChecks } from '@fluxwp/graphql/operations';
import type { FlxChatSettingsQuery, FlxChatSettingsSaveInput } from '@fluxwp/graphql/types';
import { Loading, Screen, SystemChecks } from '@fluxwp/ui';
import { Button, SaveBar } from '@fluxwp/ui/reui';
import { Bot, FileCheck2, MessagesSquare, Plug, Reply, Settings as Cog, ShieldCheck, Tags } from 'lucide-react';
import { useHost } from '../../host';
import { Note, NoticeBar, Section, useLeaveGuard, type NoticeText } from '../../parts';
import { ChatAdminRoot, errorText, payloadError, useAdminUrl, useTab, useTexts } from '../common';
import { AiTab } from './AiTab';
import { FormProvider, type Draft, type Form, type LabelDraft, type LineDraft, type Settings } from './form';
import { GeneralTab, LabelsTab, RecordsTab, RepliesTab } from './GeneralTabs';
import { LinesTab } from './LinesTab';

const TABS = ['baglantilar', 'genel', 'otomatik', 'etiketler', 'kayitlar', 'ai', 'kontrol'] as const;
type Tab = (typeof TABS)[number];

export function SettingsScreen() {
  return (
    <ChatAdminRoot>
      <SettingsPage />
    </ChatAdminRoot>
  );
}

const lineDrafts = (s: Settings): LineDraft[] =>
  s.connections.map((c) => ({ uid: c.id, id: c.id, label: c.label, source: c.source, baseUrl: c.baseUrl, instance: c.instance, apiKey: '', selfChat: c.selfChat, saved: c }));
const labelDrafts = (s: Settings): LabelDraft[] => s.labels.map((l) => ({ uid: l.id, ...l }));

/** Only what changed. A line list is sent whole, because a line left out is a deleted line. */
function changes(draft: Draft, lines: LineDraft[] | null, labels: LabelDraft[] | null): FlxChatSettingsSaveInput {
  const { botThink, ...plain } = draft;
  return {
    ...plain,
    ...(botThink && { botThink: botThink.map(({ role, level }) => ({ role, level })) }),
    ...(lines && { connections: lines.map(({ id, label, source, baseUrl, instance, apiKey, selfChat }) => ({ id, label, source, baseUrl, instance, apiKey, selfChat })) }),
    ...(labels && { labels: labels.map(({ id, name, color }) => ({ id, name, color })) }),
  };
}

function SettingsPage() {
  const host = useHost();
  const texts = useTexts();
  const { t } = texts;
  const admin = useAdminUrl();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxChatSettings, {});
  const [tab, setTab] = useTab(TABS, 'baglantilar');
  const [notice, setNotice] = useState<NoticeText | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [lines, setLines] = useState<LineDraft[] | null>(null);
  const [labels, setLabels] = useState<LabelDraft[] | null>(null);
  const [refreshGroups] = useState(() => new URLSearchParams(window.location.search).has('groups'));
  const dirty = Object.keys(draft).length > 0 || lines !== null || labels !== null;
  const reset = () => {
    setDraft({});
    setLines(null);
    setLabels(null);
  };
  useLeaveGuard(dirty);

  const put = (s: Settings) => qc.setQueryData<FlxChatSettingsQuery>(flxQueryKey(scope, FlxChatSettings, {}), { flxChatSettings: s });
  const save = useFlxMutation(FlxChatSettingsSave, {
    onMutate: () => setNotice(null),
    onSuccess: ({ flxChatSettingsSave: r }) => {
      const problem = payloadError(r, t);
      if (problem || !r?.settings) return setNotice({ kind: 'bad', text: problem });
      put(r.settings);
      reset();
      setNotice({ kind: 'ok', text: t('Settings saved.') });
    },
    onError: (e) => setNotice({ kind: 'bad', text: errorText(e, t) }),
  });

  const s = q.data?.flxChatSettings;
  const form = useMemo((): Form | null => {
    if (!s) return null;
    return {
      ...texts,
      s,
      ctx: s.context,
      draft,
      get: (key) => (draft[key] ?? s[key]) as typeof s[typeof key],
      set: (key, value) => {
        setNotice(null);
        setDraft((d) => ({ ...d, [key]: value }));
      },
      lines: lines ?? lineDrafts(s),
      setLines: (change) => setLines((now) => change(now ?? lineDrafts(s))),
      labels: labels ?? labelDrafts(s),
      setLabels: (change) => setLabels((now) => change(now ?? labelDrafts(s))),
      store: (next) => {
        put(next);
        // Lines typed but not saved stay; the action only added or removed a saved one.
        setLines((now) => {
          if (!now) return null;
          const saved = lineDrafts(next);
          const kept = now.filter((l) => !l.id || saved.some((x) => x.id === l.id));
          return [...kept, ...saved.filter((x) => !s.connections.some((c) => c.id === x.id))];
        });
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, draft, lines, labels, texts]);

  const items: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'baglantilar', label: t('Connections'), icon: <Plug /> },
    { id: 'genel', label: t('General'), icon: <Cog /> },
    { id: 'otomatik', label: t('Auto replies'), icon: <Reply /> },
    { id: 'etiketler', label: t('Labels'), icon: <Tags /> },
    { id: 'kayitlar', label: t('Records'), icon: <FileCheck2 /> },
    { id: 'ai', label: t('AI and assistant'), icon: <Bot /> },
    { id: 'kontrol', label: t('System check'), icon: <ShieldCheck /> },
  ];

  return (
    <Screen
      className="flxca flxpt-app flx-reui"
      icon={host.appIcon}
      title={t('Call Center Settings')}
      subtitle={t('Connect your WhatsApp line, manage auto replies and labels.')}
      actions={
        <Button asChild variant="outline">
          <a href={admin('flx-chat')}>
            <MessagesSquare aria-hidden="true" />
            {t('Open chats')}
          </a>
        </Button>
      }
      notice={<NoticeBar close={t('Close')} notice={notice} onClose={() => setNotice(null)} />}
      sections={{ label: t('Call Center Settings'), items, current: tab, onChange: setTab }}
    >
      {!form ? (
        q.isError ? <Note kind="bad">{errorText(q.error, t)}</Note> : <Loading />
      ) : (
        <FormProvider value={form}>
          {tab === 'baglantilar' && <LinesTab />}
          {tab === 'genel' && <GeneralTab />}
          {tab === 'otomatik' && <RepliesTab />}
          {tab === 'etiketler' && <LabelsTab />}
          {tab === 'kayitlar' && <RecordsTab />}
          {tab === 'ai' && <AiTab refreshGroups={refreshGroups} />}
          {tab === 'kontrol' && <CheckTab onTab={setTab} />}
          {(tab !== 'kontrol' || dirty) && <SaveBar label={t('Save')} busyLabel={t('Saving…')} dirtyLabel={t('You have unsaved changes')} resetLabel={t('Undo')} disabled={!dirty} dirty={dirty} busy={save.isPending} onReset={reset} onSave={() => save.mutate({ input: changes(draft, lines, labels) })} />}
        </FormProvider>
      )}
    </Screen>
  );
}

function CheckTab({ onTab }: { onTab: (tab: Tab) => void }) {
  const host = useHost();
  const { t, lang } = useTexts();
  const q = useFlxQuery(FlxChatSystemChecks, {}, { staleTime: 0 });
  const rows = q.data?.flxChatSystemChecks;
  const at = new Date(q.dataUpdatedAt || Date.now());
  const time = String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0');
  const open = (url: string) => {
    const args = new URL(url, window.location.href).searchParams;
    const own = args.get('page') === 'flx-chat-ayarlar' ? TABS.find((x) => x === args.get('tab')) : undefined;
    if (own) onTab(own);
    else host.openUrl(url);
  };
  return (
    <Section title={t('System check')} description={t('Connections and settings the call center needs. Saved status is shown; use the "test" buttons on each tab for a live check. The same checks also appear with the other plugins on the theme\'s system-check screen.')}>
      {q.isError && <Note kind="bad">{errorText(q.error, t)}</Note>}
      {!rows && !q.isError && <Loading />}
      {rows && <SystemChecks checks={rows.map((c) => ({ ...c, source: 'flx-chat', groupLabel: c.group }))} lang={lang} busy={q.isFetching} checkedAt={time} onRecheck={() => void q.refetch()} onAction={open} />}
    </Section>
  );
}
