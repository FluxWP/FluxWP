// Contact memory: totals and the contacts with the most of it.
import { useState } from 'react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxChatContactMemory, FlxChatMemoryStats } from '@fluxwp/graphql/operations';
import type { FlxChatMemoryPersonFieldsFragment } from '@fluxwp/graphql/types';
import { Empty, Loading } from '@fluxwp/ui';
import { Button } from '@fluxwp/ui/reui';
import { Block, ChatDialog, DataRows, errorText, Note, useTexts } from '../common';
import { Stat, Stats } from './parts';

type Person = FlxChatMemoryPersonFieldsFragment;

export function MemoryTab() {
  const { t, num } = useTexts();
  const q = useFlxQuery(FlxChatMemoryStats, {}, { staleTime: 60_000 });
  const [open, setOpen] = useState<Person | null>(null);
  const m = q.data?.flxChatMemoryStats;
  if (!m) return q.isError ? <Note kind="destructive">{errorText(q.error, t)}</Note> : <Loading />;
  return (
    <>
      <Stats>
        <Stat value={num(m.people)} label={t('Contacts with memory')} />
        <Stat value={num(m.facts)} label={t('Lasting details')} />
        <Stat value={num(m.summaries)} label={t('Conversation summary')} />
        <Stat value={num(m.tokens)} label={t('Total tokens (approx.)')} />
      </Stats>
      <Block
        title={t('Contacts with the most memory')}
        lead={t('Tokens are the memory size the assistant reads for this contact on every reply (approx.; 3.5 characters = 1 token).')}
        actions={<Button type="button" variant="outline" size="sm" disabled={q.isFetching} aria-busy={q.isFetching} onClick={() => void q.refetch()}>{t('Reload')}</Button>}
      >
        {!m.top.length ? (
          <Empty title={t('No memory items yet.')} />
        ) : (
          <DataRows
            label={t('Contacts with the most memory')}
            head={[t('Contact'), t('Phone'), t('Info'), t('Summary'), t('Tokens'), t('Last update'), '']}
            lines={m.top.map((p) => ({
              key: p.chatId,
              cells: [
                <a key="a" href={p.url}>{p.title}</a>,
                p.phone,
                num(p.facts),
                num(p.summaries),
                <b key="t">{num(p.tokens)}</b>,
                p.updated?.label ?? '–',
                <Button key="v" type="button" variant="link" size="xs" aria-label={t('View') + ': ' + p.title} onClick={() => setOpen(p)}>{t('View')}</Button>,
              ],
            }))}
          />
        )}
      </Block>
      {open && <MemoryDialog person={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function MemoryDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const { t, num } = useTexts();
  const q = useFlxQuery(FlxChatContactMemory, { chatId: person.chatId }, { staleTime: 0 });
  const m = q.data?.flxChatContactMemory;
  return (
    <ChatDialog title={t('Contact memory: {c}', { c: person.title })} onClose={onClose}>
      {!m ? (
        q.isError ? <Note kind="destructive">{errorText(q.error, t)}</Note> : <Loading />
      ) : (
        <>
          <p className="flxca-small">{t('{n} items · about {t} tokens', { n: num(m.items.length), t: num(m.tokens) })}</p>
          <ul className="flxca-versions">
            {m.items.map((x) => (
              <li key={x.databaseId}>
                <strong>{x.summary ? t('Conversation summary') : x.key}</strong>
                <small>{(x.summary ? x.created : x.updated)?.label}</small>
                <p className="is-lines">{x.value}</p>
              </li>
            ))}
          </ul>
          <p className="flxca-small">{t('To edit or delete, open the chat and use ⋮ › Contact memory.')} <a href={person.url}>{t('Open chat')}</a></p>
        </>
      )}
    </ChatDialog>
  );
}
