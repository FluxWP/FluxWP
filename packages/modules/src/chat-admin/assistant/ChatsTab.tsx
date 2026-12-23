// Chats the assistant wrote in and the live summary of its work.
import { useState } from 'react';
import { useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatAssistantChats, FlxChatAssistantStats } from '@fluxwp/graphql/operations';
import type { FlxChatAssistantChatsQuery, FlxChatAssistantStatsQuery, FlxChatStatsRange } from '@fluxwp/graphql/types';
import { Empty, Loading } from '@fluxwp/ui';
import { Badge, Button, Segmented, Stat, StatGroup } from '@fluxwp/ui/reui';
import { Note, Section } from '../../parts';
import { DataRows, errorText, useTexts, useVisible, type T } from '../common';
import { money, type BadgeKind } from './parts';
import { useStudio } from './studio';

type Chat = FlxChatAssistantChatsQuery['flxChatAssistantChats']['nodes'][number];
type Work = FlxChatAssistantStatsQuery['flxChatAssistantStats'];

export function ChatsTab() {
  const { t, num } = useTexts();
  const { fail } = useStudio();
  const { client } = useGraphQL();
  const first = useFlxQuery(FlxChatAssistantChats, { offset: 0 }, { staleTime: 30_000 });
  const [later, setLater] = useState<{ nodes: Chat[]; hasMore: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const page = first.data?.flxChatAssistantChats;
  const seen = new Set(page?.nodes.map((c) => c.databaseId));
  const chats = [...(page?.nodes ?? []), ...(later?.nodes.filter((c) => !seen.has(c.databaseId)) ?? [])];
  const more = async () => {
    setBusy(true);
    try {
      const { flxChatAssistantChats: r } = await client.request(FlxChatAssistantChats, { offset: chats.length });
      setLater((now) => ({ nodes: [...(now?.nodes ?? []), ...r.nodes], hasMore: r.hasMore }));
    } catch (e) {
      fail(e);
    }
    setBusy(false);
  };
  return (
    <>
      <WorkSummary />
      {!page ? (
        first.isError ? <Note kind="bad">{errorText(first.error, t)}</Note> : <Loading />
      ) : !chats.length ? (
        <Empty title={t('The assistant has not replied to any chat yet.')} />
      ) : (
        <>
          <StatGroup>
            <Stat value={num(chats.length)} label={t('Chats the assistant wrote in')} />
            <Stat value={num(chats.filter((c) => c.status === 'on').length)} label={t('Assistant on')} />
            <Stat value={num(chats.filter((c) => c.status === 'off' || c.status === 'paused').length)} label={t('With the team / paused')} />
            <Stat value={num(chats.filter((c) => c.donationId > 0).length)} label={t('Donation record created')} />
          </StatGroup>
          <ul className="flxca-chats">
            {chats.map((c) => (
              <ChatCard key={c.databaseId} chat={c} />
            ))}
          </ul>
          {(later ?? page).hasMore && (
            <Button type="button" variant="outline" disabled={busy} aria-busy={busy} onClick={() => void more()}>{t('Load more')}</Button>
          )}
        </>
      )}
    </>
  );
}

const statusOf = (status: string, t: T): [string, BadgeKind] =>
  status === 'on' ? [t('On'), 'success-light'] : status === 'paused' ? [t('Paused'), 'warning-light'] : status === 'off' ? [t('Closed'), 'destructive-light'] : [t('Out of scope'), 'secondary'];

function ChatCard({ chat: c }: { chat: Chat }) {
  const { t, num } = useTexts();
  const [text, kind] = statusOf(c.status, t);
  return (
    <li>
      <Button asChild variant="outline" size={null} className="flxca-chat"><a href={c.url}>
        <span className="flxca-chat__top">
          <strong>{c.title}</strong>
          <Badge variant={kind}>{text}</Badge>
          {c.closed && <Badge variant="secondary">{t('Chat closed')}</Badge>}
          <time>{c.lastAt?.label ?? '–'}</time>
        </span>
        <span>{[c.phone, c.calledAs && t('Address: {h}', { h: c.calledAs }), c.fullName].filter(Boolean).join(' · ')}</span>
        {c.order && <span className="flxca-chat__order">{c.order.replace(/\*/g, '')}</span>}
        <span>{[t('{n} assistant messages', { n: num(c.messageCount) }), c.donationId > 0 && t('Donation #{id}', { id: c.donationId }), c.note].filter(Boolean).join(' · ')}</span>
      </a></Button>
    </li>
  );
}

function WorkSummary() {
  const { t, num } = useTexts();
  const { tab } = useStudio();
  const visible = useVisible();
  const [range, setRange] = useState<FlxChatStatsRange>('DAYS30');
  const [detail, setDetail] = useState(false);
  const q = useFlxQuery(FlxChatAssistantStats, { range }, { refetchInterval: tab === 'chats' && visible ? 30_000 : false });
  const r = q.data?.flxChatAssistantStats;
  const ranges: { value: FlxChatStatsRange; label: string }[] = [
    { value: 'TODAY', label: t('Today') },
    { value: 'DAYS7', label: t('7 days') },
    { value: 'DAYS30', label: t('30 days') },
    { value: 'MONTH', label: t('This month') },
    { value: 'ALL', label: t('All') },
  ];
  return (
    <Section
      title={t('Assistant activity summary')}
      actions={
        <>
          <Segmented size="sm" options={ranges} value={range} onValueChange={setRange} aria-label={t('Period')} />
          <Button type="button" variant="ghost" size="sm" aria-expanded={detail} onClick={() => setDetail(!detail)}>{detail ? t('Hide details') : t('Details')}</Button>
        </>
      }
    >
      {!r ? (
        q.isError ? <Note kind="bad">{errorText(q.error, t)}</Note> : <Loading />
      ) : (
        <>
          <WorkCounters r={r} />
          <p className="flxpt-muted">
            {[
              t('Tokens: {i} input / {o} output · {c} requests · {m} messages sent', { i: num(r.tokensIn), o: num(r.tokensOut), c: num(r.calls), m: num(r.messages) }),
              r.pending > 0 && t('{n} donations awaiting payment', { n: num(r.pending) }),
              r.errors > 0 && t('{n} errors', { n: num(r.errors) }),
              r.summaries > 0 && t('{n} chats summarized', { n: num(r.summaries) }),
              r.since && t('Counters since {d}', { d: r.since }),
              t('Refreshes every 30 s'),
            ].filter(Boolean).join(' · ')}
          </p>
          {detail && <WorkDetails r={r} />}
        </>
      )}
    </Section>
  );
}

function WorkCounters({ r }: { r: Work }) {
  const { t, num } = useTexts();
  const codes = r.codesEmail + r.codesWhatsapp + r.codesSms;
  const problems = r.codesWrong + r.codesExpired + r.codesFailed;
  return (
    <StatGroup>
      <Stat value={money(r.cost)} label={t('Spend (USD)')} />
      <Stat value={num(r.turns || r.messages)} label={t('Questions answered')} />
      <Stat value={num(r.people)} label={t('People answered')} />
      <Stat value={num(r.priceLists)} label={t('People directed to donate')} />
      <Stat value={num(r.donations)} label={t('Donation records created')} />
      <Stat value={num(r.confirmed)} label={t('Confirmed donations · {a}', { a: r.amount })} />
      <Stat value={num(r.receiptsRead)} label={t('Receipts read · ✓{a} ✕{b}', { a: r.receiptsMatched, b: r.receiptsWrong })} />
      <Stat value={num(r.handoffs)} label={t('Handoff to the team')} />
      {r.memory && <Stat value={num(r.memory.tokens)} label={t('Memory tokens · {p} contacts', { p: num(r.memory.people) })} />}
      {r.optouts > 0 && <Stat value={num(r.optouts)} label={t('Opted out (blocklist)')} />}
      {r.reminders > 0 && <Stat value={num(r.reminders)} label={t('Reminders sent')} />}
      {codes > 0 && <Stat value={num(codes)} label={t('Codes sent · e-mail {e} · WhatsApp {w} · SMS {s}', { e: r.codesEmail, w: r.codesWhatsapp, s: r.codesSms })} />}
      {r.verified > 0 && <Stat value={num(r.verified)} label={t('Verified · phone {p} · e-mail {e}', { p: r.verifiedPhone, e: r.verifiedEmail })} />}
      {problems > 0 && <Stat value={num(problems)} label={t('Code issues · wrong {w} · expired {x} · not delivered {f}', { w: r.codesWrong, x: r.codesExpired, f: r.codesFailed })} />}
      {r.codesLocked > 0 && <Stat value={num(r.codesLocked)} label={t('Not verified, team notified')} />}
      {r.certResent > 0 && <Stat value={num(r.certResent)} label={t('Certificates resent')} />}
      {r.canceled > 0 && <Stat value={num(r.canceled)} label={t('Donations cancelled by the assistant')} />}
      {r.paylinks > 0 && <Stat value={num(r.paylinks)} label={t('Payment links resent')} />}
    </StatGroup>
  );
}

function WorkDetails({ r }: { r: Work }) {
  const { t, num } = useTexts();
  return (
    <>
      {r.models.length > 0 && (
        <>
          <h3>{t('Models')}</h3>
          <DataRows
            label={t('Models')}
            head={[t('Model'), t('Requests'), t('Input tokens'), t('Output tokens'), t('Cost')]}
            lines={r.models.map((m) => ({ key: m.model, cells: [<code key="m">{m.model}</code>, num(m.calls), num(m.tokensIn), num(m.tokensOut), <b key="c">{money(m.cost)}</b>] }))}
          />
        </>
      )}
      {r.memory && r.memory.top.length > 0 && (
        <>
          <h3>{t('Contacts with the most memory')}</h3>
          <DataRows
            label={t('Contacts with the most memory')}
            head={[t('Contact'), t('Info'), t('Tokens')]}
            lines={r.memory.top.map((p) => ({ key: p.chatId, cells: [<a key="a" href={p.url}>{p.title}</a>, num(p.facts), <b key="t">{num(p.tokens)}</b>] }))}
          />
        </>
      )}
      <h3>{t('Daily')}</h3>
      {r.days.length ? (
        <DataRows
          label={t('Daily')}
          head={[t('Day'), t('Replies'), t('Price list'), t('Donation record'), t('Receipt'), t('Handoff'), t('Tokens'), t('Cost')]}
          lines={r.days.map((d) => ({ key: d.day, cells: [d.day, num(d.turns), num(d.priceLists), num(d.donations), num(d.receipts), num(d.handoffs), num(d.tokensIn) + ' / ' + num(d.tokensOut), <b key="c">{money(d.cost)}</b>] }))}
        />
      ) : (
        <Empty title={t('No records in this range.')} />
      )}
      <p className="flxpt-muted">{t('Only real chats are counted; test chat and benchmark are excluded. "Confirmed" means donations created by the assistant and marked paid.')}</p>
    </>
  );
}
