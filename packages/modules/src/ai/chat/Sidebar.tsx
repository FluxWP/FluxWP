// Chat list beside the conversation: search, active / archived, running and approval markers, rename, archive, delete.
import { useQueryClient } from '@tanstack/react-query';
import { Clock, Plus } from 'lucide-react';
import { useState } from 'react';
import { FlxAiChatDelete, FlxAiChatUpdate, FlxAiChats } from '@fluxwp/graphql/operations';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Loading } from '@fluxwp/ui';
import { Button, DropdownMenuItem, Input, Segmented } from '@fluxwp/ui/reui';
import { ConfirmDialog, RenameDialog, RowMenu, useAi } from '../common';

const PAGE = 40;

export function Sidebar({ current, locked, onOpen, onNew, onGone, searchRef, onError }: { current: number; locked: boolean; onOpen: (id: number) => void; onNew: () => void; onGone: (id: number) => void; searchRef: { current: HTMLInputElement | null }; onError: (m: string) => void }) {
  const { t } = useAi();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [archived, setArchived] = useState(0);
  const [limit, setLimit] = useState(PAGE);
  const [renaming, setRenaming] = useState<{ id: number; title: string } | null>(null);
  const [asking, setAsking] = useState<{ id: number; title: string } | null>(null);
  const vars = { q, archived, limit, offset: 0 };
  const list = useFlxQuery(FlxAiChats, vars, { refetchInterval: 8000 });
  const fail = (e: unknown) => onError(e instanceof Error ? e.message : t('The action could not be completed.'));
  const update = useFlxMutation(FlxAiChatUpdate, {
    onSuccess: (r) => {
      if (r.flxAiChatUpdate?.errors?.length) onError(r.flxAiChatUpdate.errors.map((e) => e.message).join(' '));
      setRenaming(null);
      void qc.invalidateQueries({ queryKey: [scope] });
    },
    onError: fail,
  });
  const del = useFlxMutation(FlxAiChatDelete, {
    onSuccess: (r) => {
      if (r.flxAiChatDelete?.errors?.length) onError(r.flxAiChatDelete.errors.map((e) => e.message).join(' '));
      else if (asking) onGone(asking.id);
      setAsking(null);
      void qc.invalidateQueries({ queryKey: [scope] });
    },
    onError: fail,
  });
  const items = list.data?.flxAiChats.items ?? [];
  return (
    <aside className="flxai-side" aria-label={t('Chats')}>
      <Button type="button" disabled={locked} onClick={onNew}>
        <Plus aria-hidden="true" /> {t('New chat')}
      </Button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQ(text.trim());
          setLimit(PAGE);
        }}
      >
        <Input
          ref={(el) => {
            searchRef.current = el;
          }}
          type="search"
          value={text}
          placeholder={t('Search chats')}
          aria-label={t('Search chats')}
          onChange={(e) => {
            setText(e.target.value);
            if (!e.target.value) setQ('');
          }}
        />
      </form>
      <Segmented
        full
        size="sm"
        value={String(archived)}
        onValueChange={(v) => {
          setArchived(Number(v));
          setLimit(PAGE);
        }}
        options={[
          { value: '0', label: t('Active') },
          { value: '1', label: t('Archived') },
        ]}
        aria-label={t('Show')}
      />
      <div className="flxai-side-l">
        {list.isLoading && <Loading />}
        {list.isError && <p className="flxai-empty flxai-err">{list.error.message || t('The action could not be completed.')}</p>}
        {list.data && !items.length && <p className="flxai-empty">{q ? t('No chats match your search.') : archived ? t('No archived chats.') : t('No chats yet.')}</p>}
        {items.map((c) => (
          <div key={c.id} className="flxai-si">
            <Button type="button" variant={c.id === current ? 'secondary' : 'ghost'} size={null} className="flxai-si-main" aria-current={c.id === current || undefined} disabled={locked && c.id !== current} onClick={() => onOpen(c.id)}>
              <span className="flxai-si-t">
                {c.status === 'running' && <span className="flxai-spin" role="img" aria-label={t('Running')} title={t('Running')} />}
                {c.status === 'approval' && <span className="flxai-dot" role="img" aria-label={t('Awaiting approval')} title={t('Awaiting approval')} />}
                {c.task && <Clock size={12} aria-hidden="true" />}
                <span>{c.title || t('New chat')}</span>
              </span>
              <small>{c.snippet || c.updated.relative}</small>
            </Button>
            <RowMenu name={c.title || t('New chat')}>
              <DropdownMenuItem onSelect={() => setRenaming({ id: c.id, title: c.title })}>{t('Rename')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => update.mutate({ input: { id: c.id, archived: !c.archived } })}>{c.archived ? t('Restore') : t('Archive')}</DropdownMenuItem>
              <DropdownMenuItem variant="destructive" disabled={locked && c.id === current} onSelect={() => setAsking({ id: c.id, title: c.title })}>
                {t('Delete')}
              </DropdownMenuItem>
            </RowMenu>
          </div>
        ))}
        {list.data?.flxAiChats.hasMore && (
          <Button type="button" variant="outline" size="sm" disabled={list.isFetching} onClick={() => setLimit(limit + PAGE)}>
            {t('Show more')}
          </Button>
        )}
      </div>
      {renaming && <RenameDialog title={renaming.title} busy={update.isPending} onSave={(title) => update.mutate({ input: { id: renaming.id, title } })} onClose={() => setRenaming(null)} />}
      {asking && <ConfirmDialog title={t('Delete')} text={t('Delete the chat "%s" with its files? This cannot be undone.', asking.title || t('New chat'))} action={t('Delete')} busy={del.isPending} onConfirm={() => del.mutate({ input: { id: asking.id } })} onClose={() => setAsking(null)} />}
    </aside>
  );
}
