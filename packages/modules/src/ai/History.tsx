// Flux AI › Chat history: the signed-in user's chats with search, archive filter, rename, archive and delete,
// and a read-only transcript. Continuing a chat happens in the chat itself (its own stream protocol).
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FlxAiChat, FlxAiChatDelete, FlxAiChatUpdate, FlxAiChats } from '@fluxwp/graphql/operations';
import type { FlxAiChatSummaryFieldsFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { DataTable, ListFilters, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, DropdownMenuItem, Segmented, Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { ConfirmDialog, Failed, Lead, NoticeBar, RenameDialog, RowMenu, errText, useAi, useFocusReturn, type Notice } from './common';

type Chat = FlxAiChatSummaryFieldsFragment;
const TABLE_ID = 'flxai-history';
const PAGE = 30;
const FILTERS: [number, string][] = [
  [0, 'Active'],
  [1, 'Archived'],
  [-1, 'All'],
];

export function History() {
  const { t, lang } = useAi();
  const host = useHost();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [archived, setArchived] = useState(-1);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<Chat | null>(null);
  const [renaming, setRenaming] = useState<Chat | null>(null);
  const [asking, setAsking] = useState<Chat | null>(null);
  const vars = { q, archived, limit, offset: 0 };
  const list = useFlxQuery(FlxAiChats, vars);
  const refresh = () => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAiChats, vars) });
  const fail = (e: unknown) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) });
  const check = (errors: { message: string }[] | undefined | null) => {
    if (errors?.length) {
      setNotice({ kind: 'error', text: errors.map((e) => e.message).join(' ') });
      return false;
    }
    return true;
  };
  const update = useFlxMutation(FlxAiChatUpdate, {
    onSuccess: (r) => {
      if (check(r.flxAiChatUpdate?.errors)) setRenaming(null);
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAiChat, { id: open?.id ?? 0 }) });
      void refresh();
    },
    onError: fail,
  });
  const del = useFlxMutation(FlxAiChatDelete, {
    onSuccess: (r) => {
      if (check(r.flxAiChatDelete?.errors)) {
        setNotice({ kind: 'success', text: t('Chat deleted.') });
        if (asking && asking.id === open?.id) setOpen(null);
      }
      setAsking(null);
      void refresh();
    },
    onError: fail,
  });

  const adminUrl = host.adminUrl ?? '';
  const chatUrl = (id: number) => `${adminUrl}admin.php?page=flx-ai-chat&flxai_chat=${id}`;
  const busy = update.isPending || del.isPending;

  const items = list.data?.flxAiChats.items ?? [];

  const columns: DataTableColumn<Chat>[] = [
    {
      id: 'chat',
      label: t('Chat'),
      minPreset: 'simple',
      className: 'flxai-col-block',
      render: (c) => (
        <div className="flxai-cell">
          <span className="flxai-row">
            <Button type="button" variant="link" size={null} className="flxai-title" onClick={() => setOpen(c)}>
              {c.title || t('New chat')}
            </Button>
            {c.status === 'approval' && <Badge variant="warning-light">{t('Awaiting approval')}</Badge>}
            {c.status === 'running' && <Badge variant="info-light">{t('Running')}</Badge>}
            {c.archived && <Badge variant="secondary">{t('Archived')}</Badge>}
            {c.task && <Badge variant="secondary">{t('Task: %s', c.task)}</Badge>}
          </span>
          {c.snippet && <small>{c.snippet}</small>}
        </div>
      ),
    },
    { id: 'updated', label: t('Time'), minPreset: 'simple', className: 'flxai-nowrap', render: (c) => <span title={c.updated.label}>{c.updated.relative}</span> },
    {
      id: 'actions',
      label: t('Actions'),
      minPreset: 'simple',
      locked: true,
      render: (c) => (
        <div className="flxai-row is-end is-tight">
          <Button asChild variant="outline" size="sm">
            <a href={chatUrl(c.id)}>{t('Continue in chat')}</a>
          </Button>
          <RowMenu name={c.title || t('New chat')} disabled={busy}>
            <DropdownMenuItem onSelect={() => setRenaming(c)}>{t('Rename')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => update.mutate({ input: { id: c.id, archived: !c.archived } })}>{c.archived ? t('Restore') : t('Archive')}</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setAsking(c)}>
              {t('Delete')}
            </DropdownMenuItem>
          </RowMenu>
        </div>
      ),
    },
  ];

  return (
    <>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <Lead text={t('Your earlier chats with the assistant.')} />
      <DataTable<Chat>
        id={TABLE_ID}
        label={t('Chats')}
        locale={lang}
        rows={items}
        rowId={(c) => String(c.id)}
        columns={columns}
        features={['search', 'filters', 'resizing', 'reordering']}
        searchActive={!!q}
        filtersActive={archived !== -1}
        busy={list.isFetching}
        status={
          list.isLoading ? (
            <Loading />
          ) : list.isError ? (
            <Failed error={list.error} />
          ) : !items.length ? (
            <p className="flxai-empty">{q ? t('No chats match your search.') : archived === 1 ? t('No archived chats.') : t('No chats yet. Start one from the assistant button or the Chat page.')}</p>
          ) : undefined
        }
        toolbar={({ search, filters }) => (
          <ListFilters
            id={TABLE_ID}
            locale={lang}
            chips={
              filters && (
                <Segmented
                  value={String(archived)}
                  onValueChange={(v) => {
                    setArchived(Number(v));
                    setLimit(PAGE);
                  }}
                  options={FILTERS.map(([v, label]) => ({ value: String(v), label: t(label) }))}
                  aria-label={t('Show')}
                />
              )
            }
            search={
              search && {
                label: t('Search chats'),
                value: text,
                onChange: setText,
                onSubmit: () => {
                  setQ(text.trim());
                  setLimit(PAGE);
                },
                onClear: q
                  ? () => {
                      setText('');
                      setQ('');
                    }
                  : undefined,
              }
            }
          />
        )}
      />
      {list.data?.flxAiChats.hasMore && (
        <div className="flxai-more">
          <Button type="button" variant="outline" disabled={list.isFetching} onClick={() => setLimit(limit + PAGE)}>
            {t('Show more')}
          </Button>
        </div>
      )}
      {open && <TranscriptPanel chat={open} onClose={() => setOpen(null)} />}
      {renaming && <RenameDialog title={renaming.title} busy={update.isPending} onSave={(title) => update.mutate({ input: { id: renaming.id, title } })} onClose={() => setRenaming(null)} />}
      {asking && <ConfirmDialog title={t('Delete')} text={t('Delete the chat "%s" with its files? This cannot be undone.', asking.title || t('New chat'))} action={t('Delete')} busy={del.isPending} onConfirm={() => del.mutate({ input: { id: asking.id } })} onClose={() => setAsking(null)} />}
    </>
  );
}

function TranscriptPanel({ chat, onClose }: { chat: Chat; onClose: () => void }) {
  const { t } = useAi();
  const back = useFocusReturn();
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent panelSize="lg" onCloseAutoFocus={back}>
        <SheetHeader>
          <SheetTitle>{chat.title || t('New chat')}</SheetTitle>
          <SheetDescription>{chat.updated.label}</SheetDescription>
        </SheetHeader>
        <Transcript id={chat.id} />
      </SheetContent>
    </Sheet>
  );
}

function Transcript({ id }: { id: number }) {
  const { t, num } = useAi();
  const q = useFlxQuery(FlxAiChat, { id });
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const c = q.data.flxAiChat;
  if (!c.messages.length) return <p className="flxai-note">{t('This chat is empty.')}</p>;
  return (
    <div className="flxai-tx" role="log" aria-label={t('Transcript')}>
      {c.model && <p className="flxai-note">{t('Model: %s', c.model)}</p>}
      {c.messages.map((m) => {
        if (m.role === 'tool')
          return (
            <details key={m.index}>
              <summary>
                <code>{m.tool || t('Tool')}</code> {m.ok === false ? <Badge variant="destructive-light">{t('Failed')}</Badge> : <Badge variant="success-light">{t('Done')}</Badge>}
              </summary>
              <pre className="flxai-pre">{m.error || m.text}</pre>
            </details>
          );
        return (
          <div key={m.index} className={'flxai-tx-msg is-' + m.role}>
            <div className="flxai-tx-who">
              {m.role === 'user' ? t('You') : t('Assistant')}
              {m.time && <span className="flxai-note"> · {m.time.label}</span>}
            </div>
            {m.text && <div className="flxai-prewrap">{m.text}</div>}
            {m.tools && <div className="flxai-note">{t('Used: %s', m.tools)}</div>}
          </div>
        );
      })}
      <p className="flxai-note">{t('%s messages', num(c.messages.length))}</p>
    </div>
  );
}
