// CRM › Events: gatherings (list, dashboard, people, messages) through Flux CRM GraphQL.
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, ChartLine, Clock, Coins, Heart, Link2, Mail, MapPin, MessageCircle, Paperclip, Pencil, Phone, Plus, Send as SendIcon, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxCrmGathering,
  FlxCrmGatheringDelete,
  FlxCrmGatheringForm,
  FlxCrmGatheringMessages,
  FlxCrmGatheringPage,
  FlxCrmGatheringPeople,
  FlxCrmGatheringSave,
  FlxCrmGatheringSend,
  FlxCrmGatheringSendControl,
  FlxCrmGatheringSendView,
  FlxCrmGatheringStatus,
  FlxCrmGatherings,
} from '@fluxwp/graphql/operations';
import type {
  FlxCrmGatheringFormQuery,
  FlxCrmGatheringMessagesQuery,
  FlxCrmGatheringPeopleQuery,
  FlxCrmGatheringQuery,
  FlxCrmGatheringSendViewQuery,
  FlxCrmGatheringsQuery,
  FlxGatheringChannel,
  FlxGatheringControl,
  FlxGatheringKind,
  FlxGatheringStatus,
} from '@fluxwp/graphql/types';
import { Check, DataTable, DatePicker, ListFilters, Loading, useWpGlobal, type DataTableColumn } from '@fluxwp/ui';
import { Button, Card, DropdownMenuItem, Field, Input, Progress, Segmented, SelectField, SelectOption, Stat, StatGroup, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { ConfirmDialog, EmptyBox, RowMenu, Section, StatusBadge } from '../parts';
import { Bars, Blank, Failed, Head, ItemList, errText, href, toneOf, useCrm, type Route } from './ui';

type CardNode = FlxCrmGatheringsQuery['flxGatherings']['events']['nodes'][number];
type Detail = NonNullable<FlxCrmGatheringQuery['flxGathering']>;
type Messages = NonNullable<FlxCrmGatheringMessagesQuery['flxGatheringMessages']>;

/** datetime-local value in the site timezone, from an FlxDateTime timestamp. */
function siteLocalInput(timestamp: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(timestamp * 1000));
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  const hour = pick('hour') === '24' ? '00' : pick('hour');
  return `${pick('year')}-${pick('month')}-${pick('day')}T${hour}:${pick('minute')}`;
}
type Send = Messages['sends'][number];
type Person = FlxCrmGatheringPeopleQuery['flxGatheringPeople']['nodes'][number];
type Recipient = NonNullable<FlxCrmGatheringSendViewQuery['flxGatheringSend']>['recipients']['nodes'][number];
type FormData = NonNullable<FlxCrmGatheringFormQuery['flxGatheringForm']>;

interface WpAttachment {
  id: number;
  url?: string;
}
interface WpMediaFrame {
  on(event: 'select', cb: () => void): void;
  open(): void;
  state(): { get(key: 'selection'): { first(): { toJSON(): WpAttachment } } };
}
interface WpMedia {
  (opts: { title: string; button: { text: string }; multiple: boolean; library?: { type: string } }): WpMediaFrame;
  attachment?: (id: number) => { fetch: () => Promise<unknown>; get: (k: string) => unknown };
}

export function Events({ route, go }: { route: Route; go: (to: string) => void }) {
  if (route.name === 'event' && route.id) {
    if (route.q.get('edit') === '1') return <GatheringForm id={Number(route.id)} go={go} />;
    return <GatheringDetail id={Number(route.id)} route={route} go={go} />;
  }
  if (route.id === 'new') return <GatheringForm id={0} go={go} />;
  return <GatheringList route={route} go={go} />;
}

function useRefresh() {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  return () => {
    for (const op of [FlxCrmGatherings, FlxCrmGathering, FlxCrmGatheringMessages, FlxCrmGatheringSendView, FlxCrmGatheringPeople, FlxCrmGatheringForm]) {
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, op) });
    }
  };
}

/** Label of a choice with how many records it holds. */
function Counted({ label, n }: { label: ReactNode; n: number }) {
  const { num } = useCrm();
  return (
    <>
      {label} <small>{num(n)}</small>
    </>
  );
}

function GatheringList({ route, go }: { route: Route; go: (to: string) => void }) {
  const crm = useCrm();
  const { t, can } = crm;
  const tab = route.q.get('tab') === 'site' ? 'site' : route.q.get('status') === 'closed' ? 'closed' : 'open';
  const after = route.q.get('after') || undefined;
  const status: FlxGatheringStatus = tab === 'closed' ? 'CLOSED' : 'OPEN';
  const q = useFlxQuery(FlxCrmGatherings, { status, first: 24, after });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Failed error={q.error} />;
  const board = q.data.flxGatherings;
  const page = board.events;
  return (
    <>
      <Head
        title={t('Events')}
        lead={t('Events of every FluxWP package in one place. Close an event when it is over: it moves to the archive, its records stay valid and packages stop adding new ones.')}
        actions={
          can && (
            <Button asChild>
              <a href={href('events/new')}>
                <Plus aria-hidden="true" />
                {t('New event')}
              </a>
            </Button>
          )
        }
      />
      <Segmented
        aria-label={t('Events')}
        value={tab}
        onValueChange={(v) => go(v === 'open' ? 'events' : v === 'closed' ? 'events?status=closed' : 'events?tab=site')}
        options={[
          { value: 'open', label: <Counted label={t('Open')} n={board.openCount} /> },
          { value: 'closed', label: <Counted label={t('Archived')} n={board.closedCount} /> },
          ...(board.hasSite ? [{ value: 'site' as const, label: t('On the site') }] : []),
        ]}
      />
      {tab === 'site' ? (
        <div className="flxcrm-html" dangerouslySetInnerHTML={{ __html: board.siteHtml }} />
      ) : page.nodes.length === 0 ? (
        <Blank icon={CalendarDays} title={tab === 'open' ? t('No open events.') : t('The archive is empty.')}>
          {can && tab === 'open' && (
            <Button asChild>
              <a href={href('events/new')}>{t('New event')}</a>
            </Button>
          )}
        </Blank>
      ) : (
        <>
          <div className="flxcrm-events">
            {page.nodes.map((e) => (
              <EventCard key={e.databaseId} e={e} mailReady={board.mailReady} />
            ))}
          </div>
          {page.pageInfo.hasNextPage && page.pageInfo.endCursor && (
            <div className="flxcrm-center">
              <Button asChild variant="outline">
                <a href={href('events?' + qs({ status: tab === 'closed' ? 'closed' : undefined, after: page.pageInfo.endCursor }))}>{t('Load more')}</a>
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

function EventCard({ e, mailReady }: { e: CardNode; mailReady: boolean }) {
  const crm = useCrm();
  const { t, num, percent, can } = crm;
  const url = href('event/' + e.databaseId);
  const bar = e.stats.find((s) => s.progress != null) ?? (e.progress != null ? { progress: e.progress, hint: e.progressHint } : null);
  return (
    <Card role="article" className="flxcrm-event">
      <a className="flxcrm-cover" href={url} tabIndex={-1} aria-hidden="true">
        <Cover e={e} />
      </a>
      <div className="flxcrm-event__body">
        <StatusBadge tone={toneOf(e.phaseTone)}>{e.phaseLabel}</StatusBadge>
        <h2>
          <a href={url}>{e.name}</a>
        </h2>
        <p className="flxcrm-contact flxpt-muted">
          <span>
            <Clock size={13} aria-hidden="true" />
            {e.whenLabel}
          </span>
          {e.place ? (
            <span>
              <MapPin size={13} aria-hidden="true" />
              {e.place}
            </span>
          ) : null}
        </p>
        <div className="flxcrm-nums">
          <div>
            <strong>{num(e.peopleCount)}</strong>
            <small>{t('contacts')}</small>
          </div>
          {e.stats.map((s) => (
            <div key={s.label}>
              <strong>{s.value}</strong>
              <small>{s.label}</small>
            </div>
          ))}
        </div>
        {bar && bar.progress != null && (
          <div className="flxcrm-meter">
            <Progress value={bar.progress} aria-label={bar.hint || percent(bar.progress)} />
            <small>
              {percent(bar.progress)}
              {bar.hint ? ' · ' + bar.hint : ''}
            </small>
          </div>
        )}
      </div>
      <footer className="flxpt-row">
        <Button asChild variant="outline" size="sm">
          <a href={url}>{t('Open dashboard')}</a>
        </Button>
        {can && mailReady && (
          <Button asChild variant="outline" size="sm">
            <a href={href('event/' + e.databaseId + '?view=message&sub=new')}>
              <SendIcon aria-hidden="true" />
              {t('Message')}
            </a>
          </Button>
        )}
        <span className="is-last">
          <EventMore e={e} />
        </span>
      </footer>
    </Card>
  );
}

/** "⋯" menu of an event (card footer and detail header, like the classic page). */
function EventMore({ e }: { e: CardNode }) {
  const crm = useCrm();
  const { t, can } = crm;
  const refresh = useRefresh();
  const status = useFlxMutation(FlxCrmGatheringStatus);
  const del = useFlxMutation(FlxCrmGatheringDelete);
  const page = useFlxMutation(FlxCrmGatheringPage);
  const [ask, setAsk] = useState(false);
  const run = async (fn: () => Promise<{ errors: ReadonlyArray<{ message: string }> } | null | undefined>, ok: string) => {
    try {
      const r = await fn();
      if (!r || r.errors.length) throw new Error(errText(r?.errors));
      crm.tell('ok', ok);
      refresh();
    } catch (err) {
      crm.fail(err);
    }
  };
  if (!can && !e.actions.length) return null;
  return (
    <>
      <RowMenu label={t('More actions')} name={e.name}>
        {e.actions.map((a) => (
          <DropdownMenuItem asChild key={a.url + a.label}>
            <a href={a.url} target={a.target || undefined} rel={a.target === '_blank' ? 'noopener' : undefined}>
              {a.label}
            </a>
          </DropdownMenuItem>
        ))}
        {can && (
          <>
            <DropdownMenuItem asChild>
              <a href={href('event/' + e.databaseId + '?edit=1')}>{t('Edit')}</a>
            </DropdownMenuItem>
            {e.pageState === 'published' && e.pageUrl ? (
              <DropdownMenuItem asChild>
                <a href={e.pageUrl} target="_blank" rel="noopener">
                  {t('View on site')}
                </a>
              </DropdownMenuItem>
            ) : (
              e.canCreatePage && (
                <DropdownMenuItem disabled={page.isPending} onSelect={() => void run(async () => (await page.mutateAsync({ input: { id: e.databaseId } })).flxGatheringEnsurePage, e.postId ? t('Publish on site') : t('Create site page'))}>
                  {e.postId ? t('Publish on site') : t('Create site page')}
                </DropdownMenuItem>
              )
            )}
            <DropdownMenuItem
              disabled={status.isPending}
              onSelect={() => void run(async () => (await status.mutateAsync({ input: { id: e.databaseId, status: e.status === 'CLOSED' ? 'OPEN' : 'CLOSED' } })).flxGatheringSetStatus, t('Saved.'))}
            >
              {e.status === 'CLOSED' ? t('Reopen') : t('Close and archive')}
            </DropdownMenuItem>
            {e.status === 'CLOSED' && (
              <DropdownMenuItem variant="destructive" onSelect={() => setAsk(true)}>
                {t('Delete')}
              </DropdownMenuItem>
            )}
          </>
        )}
      </RowMenu>
      {ask && (
        <ConfirmDialog
          title={t('Delete')}
          text={t('Are you sure? This cannot be undone.')}
          cancel={t('Cancel')}
          action={t('Delete')}
          busy={del.isPending}
          onConfirm={() => {
            setAsk(false);
            void run(async () => (await del.mutateAsync({ input: { id: e.databaseId } })).flxGatheringDelete, t('Deleted.'));
          }}
          onClose={() => setAsk(false)}
        />
      )}
    </>
  );
}

function Cover({ e }: { e: { coverUrl: string; dateDay: string; dateMonth: string; dateYear: string } }) {
  if (e.coverUrl) return <img src={e.coverUrl} alt="" />;
  return (
    <span className="flxcrm-date">
      {e.dateDay ? (
        <>
          <strong>{e.dateDay}</strong>
          <span>{e.dateMonth}</span>
          <small>{e.dateYear}</small>
        </>
      ) : (
        <CalendarDays size={26} aria-hidden="true" />
      )}
    </span>
  );
}

function GatheringDetail({ id, route, go }: { id: number; route: Route; go: (to: string) => void }) {
  const crm = useCrm();
  const q = useFlxQuery(FlxCrmGathering, { id });
  if (q.isLoading) return <Loading />;
  const e = q.data?.flxGathering;
  if (!e) {
    return (
      <>
        <Head title={crm.t('Event not found.')} back={{ to: 'events', label: crm.t('Events') }} />
        <Blank icon={CalendarDays} title={crm.t('Event not found.')} />
      </>
    );
  }
  const view = route.q.get('view') === 'people' || (route.q.get('view') === 'message' && crm.can) ? route.q.get('view')! : 'overview';
  const back = e.status === 'CLOSED' ? 'events?status=closed' : 'events';
  return (
    <>
      <Head
        title={e.name}
        lead={e.whenLabel + (e.place ? ' · ' + e.place : '')}
        back={{ to: back, label: crm.t('Events') }}
        actions={
          crm.can && (
            <>
              <Button asChild variant="outline">
                <a href={href('event/' + id + '?edit=1')}>
                  <Pencil aria-hidden="true" />
                  {crm.t('Edit')}
                </a>
              </Button>
              {e.mailReady && view !== 'message' && (
                <Button asChild>
                  <a href={href('event/' + id + '?view=message&sub=new')}>
                    <SendIcon aria-hidden="true" />
                    {crm.t('Send message')}
                  </a>
                </Button>
              )}
              <EventMore e={e} />
            </>
          )
        }
      />
      <Segmented
        aria-label={e.name}
        value={view}
        onValueChange={(v) => go('event/' + id + (v === 'overview' ? '' : '?view=' + v))}
        options={[
          { value: 'overview', label: crm.t('Overview') },
          { value: 'people', label: <Counted label={crm.t('Contacts')} n={e.peopleCount} /> },
          ...(crm.can ? [{ value: 'message', label: <Counted label={crm.t('Messages')} n={e.sendCount} /> }] : []),
        ]}
      />
      {view === 'people' ? <People id={id} /> : view === 'message' ? <Messages id={id} route={route} go={go} name={e.name} /> : <Overview e={e} />}
    </>
  );
}

const STAT_ICONS = [ChartLine, BadgeCheck, Coins, Heart, ChartLine];

function Overview({ e }: { e: Detail }) {
  const { t, tn, num, can, lang } = useCrm();
  const facts: [string, ReactNode][] = [[t('Date'), e.whenLabel]];
  if (e.place)
    facts.push([
      t('Place'),
      <span key="place" className="flxpt-cell">
        {e.place}
        {e.address ? <small>{e.address}</small> : null}
        {e.mapUrl ? (
          <a href={e.mapUrl} target="_blank" rel="noopener">
            {t('Map')}
          </a>
        ) : null}
      </span>,
    ]);
  facts.push([
    t('Page on the site'),
    e.pageState === 'published' && e.pageUrl ? (
      <a key="page" href={e.pageUrl} target="_blank" rel="noreferrer">
        {e.pageTitle || e.pageUrl}
      </a>
    ) : e.postId ? (
      t('Not published')
    ) : (
      t('None')
    ),
  ]);
  if (can && e.note) facts.push([t('Note'), e.note]);
  return (
    <>
      <StatGroup>
        <Stat icon={<Users aria-hidden="true" />} label={t('Contacts')} value={num(e.peopleCount)} />
        {e.stats.map((s, i) => {
          const Icon = STAT_ICONS[i % STAT_ICONS.length] ?? ChartLine;
          return (
            <Stat
              key={s.label}
              icon={<Icon aria-hidden="true" />}
              label={s.label.charAt(0).toLocaleUpperCase(lang) + s.label.slice(1)}
              value={s.value}
              note={
                s.hint || s.progress != null ? (
                  <span className="flxcrm-meter">
                    {s.hint}
                    {s.progress != null && <Progress value={s.progress} aria-label={s.label} />}
                  </span>
                ) : undefined
              }
            />
          );
        })}
        <Stat icon={<SendIcon aria-hidden="true" />} label={t('Messages delivered')} value={num(e.deliveredCount)} note={tn('%s send', '%s sends', e.sendCount, num(e.sendCount))} />
      </StatGroup>
      <div className="flxcrm-profile">
        <div className="flxpt-stack">
          <Card className="flxcrm-about">
            <div className="flxcrm-cover">
              <Cover e={e} />
            </div>
            <div className="flxcrm-event__body">
              <StatusBadge tone={toneOf(e.phaseTone)}>{e.phaseLabel}</StatusBadge>
              {e.summary ? <p>{e.summary}</p> : null}
              <dl className="flxcrm-details">
                {facts.map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>
          <Section
            title={t('Last messages')}
            icon={SendIcon}
            actions={
              can && (
                <Button asChild variant="outline" size="sm">
                  <a href={href('event/' + e.databaseId + '?view=message')}>{t('All and new')}</a>
                </Button>
              )
            }
          >
            {e.recentSends.length === 0 ? (
              <EmptyBox icon={SendIcon} title={t('No message sent to this event yet.')} />
            ) : (
              <ItemList
                items={e.recentSends.map((s) => ({
                  key: s.key,
                  href: href('event/' + e.databaseId + '?view=message&send=' + s.key),
                  title: <strong className="flxcrm-line">{s.text}</strong>,
                  sub: (s.sendAt ? t('Planned for %s', s.sendAt.label) : (s.at?.relative ?? '')) + ' · ' + s.channels.map((c) => c.label).join(', ') + (s.eta ? ' · ' + t('Estimated finish: %s', s.eta.label) : ''),
                  side: (
                    <>
                      <StatusBadge tone={toneOf(s.tone)}>{s.overallLabel}</StatusBadge>
                      <small className="flxpt-tabular">
                        {num(s.channels.reduce((n, c) => n + c.sent, 0))} / {num(s.channels.reduce((n, c) => n + c.total, 0))}
                      </small>
                    </>
                  ),
                }))}
              />
            )}
          </Section>
        </div>
        <aside className="flxpt-stack">
          <Section
            title={t('Who is in this event')}
            icon={Users}
            actions={
              <Button asChild variant="outline" size="sm">
                <a href={href('event/' + e.databaseId + '?view=people')}>{t('List')}</a>
              </Button>
            }
          >
            {e.reasons.length === 0 ? <EmptyBox icon={Users} title={t('No one is tied to this event yet.')} /> : <Bars items={e.reasons.map((r) => ({ key: r.label, label: r.label, name: r.label, value: r.count, text: num(r.count) }))} />}
          </Section>
          {e.actions.length > 0 && (
            <Section title={t('Shortcuts')} icon={Link2}>
              <div className="flxpt-stack">
                {e.actions.map((a) => (
                  <Button asChild variant="outline" key={a.url + a.label}>
                    <a href={a.url} target={a.target || undefined} rel={a.target === '_blank' ? 'noopener' : undefined}>
                      {a.label}
                      <ArrowRight aria-hidden="true" className="flxpt-flip" />
                    </a>
                  </Button>
                ))}
              </div>
            </Section>
          )}
        </aside>
      </div>
    </>
  );
}

function People({ id }: { id: number }) {
  const { t, num, lang } = useCrm();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [after, setAfter] = useState<string | undefined>();
  useEffect(() => {
    const h = window.setTimeout(() => {
      setQ(search);
      setAfter(undefined);
    }, 250);
    return () => window.clearTimeout(h);
  }, [search]);
  const query = useFlxQuery(FlxCrmGatheringPeople, { id, search: q || undefined, first: 40, after });
  const rows = query.data?.flxGatheringPeople.nodes ?? [];
  const page = query.data?.flxGatheringPeople;
  const columns: DataTableColumn<Person>[] = [
    { id: 'name', label: t('Name'), locked: true, minPreset: 'simple', render: (p) => <strong>{p.name || t('(no name)')}</strong> },
    { id: 'phone', label: t('Phone'), minPreset: 'simple', className: 'flxpt-nowrap', render: (p) => (p.phone ? <span className="flxpt-amount">{p.phone}</span> : '—') },
    { id: 'email', label: t('E-mail'), minPreset: 'simple', render: (p) => p.email || '—' },
    { id: 'why', label: t('Why'), minPreset: 'simple', render: (p) => p.why },
  ];
  return (
    <>
      <DataTable<Person>
        id="flxcrm-event-people"
        label={t('Contacts')}
        locale={lang}
        rows={rows}
        rowId={(p) => p.databaseId + ':' + p.why}
        columns={columns}
        features={['search', 'resizing', 'reordering']}
        busy={query.isFetching}
        searchActive={search !== ''}
        toolbar={(visible) => (
          <ListFilters
            id="flxcrm-event-people"
            locale={lang}
            search={
              visible.search && {
                label: t('Filter'),
                placeholder: t('Filter by name, phone or e-mail'),
                value: search,
                onChange: setSearch,
                onSubmit: () => setQ(search),
                ...(search ? { onClear: () => setSearch('') } : {}),
              }
            }
          />
        )}
        status={query.isLoading ? <Loading /> : query.isError ? <Failed error={query.error} /> : rows.length === 0 ? <EmptyBox icon={Users} title={t('No one is tied to this event yet.')} /> : undefined}
      />
      <div className="flxpt-row">
        {page?.totalCount != null && <small>{num(page.totalCount)}</small>}
        {page?.pageInfo.hasNextPage && page.pageInfo.endCursor && (
          <Button variant="outline" size="sm" type="button" className="is-last" onClick={() => setAfter(page.pageInfo.endCursor ?? undefined)}>
            {t('Load more')}
          </Button>
        )}
      </div>
    </>
  );
}

function Messages({ id, route, go, name }: { id: number; route: Route; go: (to: string) => void; name: string }) {
  const sendKey = route.q.get('send') ?? '';
  if (sendKey) return <SendDetail id={id} sendKey={sendKey} route={route} go={go} />;
  return <MessageBoard id={id} route={route} go={go} name={name} />;
}

function MessageBoard({ id, route, go, name }: { id: number; route: Route; go: (to: string) => void; name: string }) {
  const { t } = useCrm();
  const q = useFlxQuery(FlxCrmGatheringMessages, { id }, { refetchInterval: (query) => (query.state.data?.flxGatheringMessages?.sends.some((s) => s.overall === 'RUNNING' || s.overall === 'PAUSED') ? 60_000 : false) });
  if (q.isLoading) return <Loading />;
  const m = q.data?.flxGatheringMessages;
  if (!m) return <Failed error={q.error} />;
  if (!m.mailReady) {
    return (
      <Section title={t('Message to the event')} icon={SendIcon}>
        <EmptyBox icon={Mail} title={t('Install and turn on Flux Mail to send e-mail, WhatsApp and SMS to the people of this event.')} />
      </Section>
    );
  }
  const active = m.sends.filter((s) => s.overall === 'RUNNING' || s.overall === 'PAUSED');
  const planned = m.sends.filter((s) => s.overall === 'PLANNED');
  const sent = m.sends.filter((s) => s.overall !== 'RUNNING' && s.overall !== 'PAUSED' && s.overall !== 'PLANNED');
  const asked = route.q.get('sub');
  const sub = asked === 'new' || asked === 'sent' || asked === 'planned' ? asked : m.sends.length ? (active.length || sent.length ? 'sent' : 'planned') : 'new';
  const list = sub === 'sent' ? [...active, ...sent] : planned;
  return (
    <>
      {active.length > 0 && sub !== 'sent' && (
        <div className="flxpt-stack">
          {active.map((s) => (
            <SendCard key={s.key} id={id} s={s} />
          ))}
        </div>
      )}
      <Segmented
        aria-label={t('Messages')}
        value={sub}
        onValueChange={(v) => go('event/' + id + '?view=message&sub=' + v)}
        options={[
          { value: 'new', icon: <Plus aria-hidden="true" />, label: t('New message') },
          { value: 'sent', label: <Counted label={t('Sent %s', '').trim()} n={active.length + sent.length} /> },
          { value: 'planned', label: <Counted label={t('Planned %s', '').trim()} n={planned.length} /> },
        ]}
      />
      {sub === 'new' ? (
        <Composer id={id} name={name} data={m} go={go} />
      ) : list.length === 0 ? (
        <Blank icon={SendIcon} title={sub === 'sent' ? t('No message sent to this event yet.') : t('No planned message.')}>
          <Button asChild>
            <a href={href('event/' + id + '?view=message&sub=new')}>{t('New message')}</a>
          </Button>
        </Blank>
      ) : (
        <div className="flxpt-stack">
          {list.map((s) => (
            <SendCard key={s.key} id={id} s={s} />
          ))}
        </div>
      )}
    </>
  );
}

function SendCard({ id, s, full }: { id: number; s: Send; full?: boolean }) {
  const crm = useCrm();
  const { t, num } = crm;
  const refresh = useRefresh();
  const control = useFlxMutation(FlxCrmGatheringSendControl);
  const [ask, setAsk] = useState(false);
  const url = href('event/' + id + '?view=message&send=' + s.key);
  const act = async (do_: FlxGatheringControl) => {
    try {
      const r = (await control.mutateAsync({ input: { id, key: s.key, do: do_ } })).flxGatheringSendControl;
      if (!r || r.errors.length) throw new Error(errText(r?.errors));
      refresh();
    } catch (e) {
      crm.fail(e);
    }
  };
  const tone = s.overall === 'DONE' ? 'success' : s.overall === 'PAUSED' ? 'warning' : 'default';
  const numbers: [string, number, ('warn' | 'bad')?][] = [];
  if (s.delivered != null) numbers.push([t('Reached'), s.delivered]);
  if (s.read != null) numbers.push([t('Read'), s.read]);
  if (s.replied != null) numbers.push([t('Replied'), s.replied]);
  if (s.optout != null) numbers.push([t('Turned off messages'), s.optout, 'warn']);
  numbers.push([t('Failed'), s.failed, 'bad']);
  return (
    <Section className={full ? 'flxcrm-send is-full' : 'flxcrm-send'}>
      <div className="flxpt-row">
        <StatusBadge tone={toneOf(s.tone)}>{s.overallLabel}</StatusBadge>
        <StatusBadge>{s.kind === 'MARKETING' ? t('Promotion') : t('Information')}</StatusBadge>
        <small>{(s.sendAt ? t('Planned for %s', s.sendAt.label) : (s.at?.label ?? '')) + (s.byName ? ' · ' + s.byName : '')}</small>
      </div>
      <div className="flxcrm-send__main">
        {s.thumbUrl ? (
          <img src={s.thumbUrl} alt="" />
        ) : s.mediaId ? (
          <span className="flxcrm-file">
            <Paperclip size={18} aria-hidden="true" />
          </span>
        ) : null}
        <p>{s.text}</p>
      </div>
      {s.overall !== 'PLANNED' && (
        <div className="flxcrm-nums">
          {numbers.map(([label, n, kind]) => (
            <div key={label} data-tone={n ? kind : undefined}>
              <strong>{num(n)}</strong>
              <small>{label}</small>
            </div>
          ))}
        </div>
      )}
      <div className="flxpt-fields">
        {s.channels.map((c) => {
          const Icon = c.key === 'email' ? Mail : c.key === 'sms' ? Phone : MessageCircle;
          return (
            <div className="flxcrm-meter" key={c.key}>
              <span className="flxpt-row is-tight">
                <Icon size={14} aria-hidden="true" />
                <strong>{c.label}</strong>
              </span>
              {c.missing ? (
                <small>{t('not found')}</small>
              ) : (
                <>
                  <Progress value={c.percent} tone={tone} aria-label={c.label} />
                  <small className="flxpt-tabular">
                    {num(c.sent)} / {num(c.total)}
                    {c.failed ? ' · ' + t('%s failed', num(c.failed)) : ''}
                    {c.skipped ? ' · ' + t('%s skipped', num(c.skipped)) : ''}
                  </small>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="flxpt-row">
        {s.eta ? (
          <span className="flxpt-row is-tight">
            <Clock size={14} aria-hidden="true" />
            {t('Estimated finish: %s', s.eta.label)}
          </span>
        ) : s.overall === 'RUNNING' ? (
          <small>{t('Estimated finish shows after the first messages.')}</small>
        ) : null}
        <span className="flxpt-row is-last">
          {s.canPause && s.overall === 'RUNNING' && (
            <Button variant="outline" size="sm" type="button" disabled={control.isPending} onClick={() => void act('PAUSE')}>
              {t('Pause')}
            </Button>
          )}
          {s.canPause && s.overall === 'PAUSED' && (
            <Button size="sm" type="button" disabled={control.isPending} onClick={() => void act('RESUME')}>
              {t('Resume')}
            </Button>
          )}
          {s.pending && (
            <Button variant="outline" size="sm" type="button" className="flxcrm-danger" onClick={() => setAsk(true)}>
              {s.overall === 'PLANNED' ? t('Cancel the plan') : t('Stop the send')}
            </Button>
          )}
          {!full && (
            <Button asChild variant="outline" size="sm">
              <a href={url}>
                {t('View details')}
                <ArrowRight aria-hidden="true" className="flxpt-flip" />
              </a>
            </Button>
          )}
        </span>
      </div>
      {ask && (
        <ConfirmDialog
          title={s.overall === 'PLANNED' ? t('Cancel the plan') : t('Stop the send')}
          text={t('Messages not sent yet will not go out. This cannot be undone.')}
          cancel={t('Cancel')}
          action={s.overall === 'PLANNED' ? t('Cancel the plan') : t('Stop the send')}
          onConfirm={() => {
            setAsk(false);
            void act('CANCEL');
          }}
          onClose={() => setAsk(false)}
        />
      )}
    </Section>
  );
}

function SendDetail({ id, sendKey, route, go }: { id: number; sendKey: string; route: Route; go: (to: string) => void }) {
  const { t, lang } = useCrm();
  const channel = route.q.get('ch') || undefined;
  const status = route.q.get('st') || undefined;
  const after = route.q.get('after') || undefined;
  const q = useFlxQuery(FlxCrmGatheringSendView, { id, key: sendKey, channel, status, first: 40, after }, { refetchInterval: (query) => (query.state.data?.flxGatheringSend?.overall === 'RUNNING' ? 60_000 : false) });
  if (q.isLoading) return <Loading />;
  const s = q.data?.flxGatheringSend;
  if (!s) return q.isError ? <Failed error={q.error} /> : <Blank icon={SendIcon} title={t('not found')} />;
  const back = s.overall === 'PLANNED' ? 'planned' : 'sent';
  const rec = s.recipients;
  const base = 'event/' + id + '?view=message&send=' + sendKey;
  const views: [string, string, number][] = [
    ['', t('All'), (rec.countSent ?? 0) + (rec.countWaiting ?? 0) + (rec.countFailed ?? 0) + (rec.countOther ?? 0)],
    ['sent', t('Sent'), rec.countSent],
    ['waiting', t('Waiting'), rec.countWaiting],
    ['failed', t('Failed'), rec.countFailed],
    ['other', t('Skipped or cancelled'), rec.countOther],
  ];
  const columns: DataTableColumn<Recipient>[] = [
    { id: 'name', label: t('Name'), locked: true, minPreset: 'simple', render: (r) => <strong>{r.name || t('(no name)')}</strong> },
    { id: 'to', label: rec.channel === 'email' ? t('E-mail') : t('Phone'), minPreset: 'simple', render: (r) => (rec.channel === 'email' ? r.recipient : <span className="flxpt-amount">{r.recipient}</span>) },
    {
      id: 'status',
      label: t('Status'),
      minPreset: 'simple',
      render: (r) => (
        <div className="flxpt-cell">
          <StatusBadge>{r.status}</StatusBadge>
          {r.error ? <small className="flxcrm-danger">{r.error}</small> : null}
        </div>
      ),
    },
    { id: 'time', label: t('Time'), minPreset: 'simple', render: (r) => r.sentAt?.label || r.scheduledAt?.label || '—' },
  ];
  return (
    <>
      <Button asChild variant="outline" size="sm" className="flxcrm-back">
        <a href={href('event/' + id + '?view=message&sub=' + back)}>
          <ArrowLeft aria-hidden="true" className="flxpt-flip" />
          {back === 'planned' ? t('Planned %s', '').trim() : t('Sent %s', '').trim()}
        </a>
      </Button>
      <SendCard id={id} s={s} full />
      <DataTable<Recipient>
        id="flxcrm-recipients"
        label={t('Recipients')}
        locale={lang}
        header={
          <div className="flxpt-row">
            <h2 className="flxpt-head">{t('Recipients')}</h2>
            {rec.channels.length > 1 && (
              <span className="is-last">
                <Segmented size="sm" aria-label={t('Channels')} value={rec.channel} onValueChange={(c) => go(base + '&ch=' + c)} options={rec.channels.map((c) => ({ value: c, label: c }))} />
              </span>
            )}
          </div>
        }
        rows={rec.nodes}
        rowId={(r) => String(rec.nodes.indexOf(r))}
        columns={columns}
        features={['filters', 'resizing', 'reordering']}
        filtersActive={!!status}
        busy={q.isFetching}
        toolbar={(visible) => (
          <ListFilters
            id="flxcrm-recipients"
            locale={lang}
            chips={
              visible.filters && (
                <Segmented
                  size="sm"
                  aria-label={t('Status')}
                  value={status ?? ''}
                  onValueChange={(st) => go(base + '&ch=' + rec.channel + (st ? '&st=' + st : ''))}
                  options={views.filter(([key, , n]) => n > 0 || key === (status ?? '')).map(([value, label, n]) => ({ value, label: <Counted label={label} n={n} /> }))}
                />
              )
            }
          />
        )}
        status={rec.nodes.length === 0 ? <EmptyBox icon={Users} title={t('Nobody here.')} /> : undefined}
      />
      {rec.pageInfo.hasNextPage && rec.pageInfo.endCursor && (
        <div className="flxpt-row is-end">
          <Button asChild variant="outline" size="sm">
            <a href={href(base + '&ch=' + rec.channel + (status ? '&st=' + status : '') + '&after=' + encodeURIComponent(rec.pageInfo.endCursor))}>
              {t('Next')}
              <ArrowRight aria-hidden="true" className="flxpt-flip" />
            </a>
          </Button>
        </div>
      )}
    </>
  );
}

function Composer({ id, name, data, go }: { id: number; name: string; data: Messages; go: (to: string) => void }) {
  const crm = useCrm();
  const { t } = crm;
  const host = useHost();
  const refresh = useRefresh();
  const send = useFlxMutation(FlxCrmGatheringSend);
  const text = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [channels, setChannels] = useState<FlxGatheringChannel[]>(() => (data.channels.some((c) => c.ready && c.key === 'whatsapp') ? ['WHATSAPP'] : []));
  const [mediaUploadId, setMediaUploadId] = useState('');
  const [kind, setKind] = useState<FlxGatheringKind>('INFO');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const planned = data.defaultSendAt ? siteLocalInput(data.defaultSendAt.timestamp, data.timezone) : '';
  const [when, setWhen] = useState(planned ? 'later' : 'now');
  const [sendAt, setSendAt] = useState(planned);
  const [mediaId, setMediaId] = useState(0);
  const [mediaUrl, setMediaUrl] = useState('');
  const [who, setWho] = useState(0);
  const counts = (ch: string) => {
    const row = data.channels.find((c) => c.key === ch);
    return kind === 'MARKETING' ? (row?.marketingCount ?? 0) : (row?.infoCount ?? 0);
  };
  const total = channels.reduce((n, c) => n + counts(c), 0);
  const insert = (key: string) => {
    const el = text.current;
    const token = '{' + key + '}';
    if (!el) {
      setBody((b) => b + token);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const next = body.slice(0, start) + token + body.slice(el.selectionEnd ?? start);
    setBody(next);
  };
  const sample = data.samples[who];
  const preview = useMemo(() => fillTokens(body, sample?.values ?? [], data.variables), [body, sample, data.variables]);
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (uploading || send.isPending) return;
    try {
      const r = (
        await send.mutateAsync({
          input: {
            id,
            channels,
            kind,
            subject: subject || undefined,
            text: body,
            sendAt: when === 'later' ? sendAt : '',
            mediaId: mediaUploadId ? undefined : mediaId || undefined,
            mediaUploadId: mediaUploadId || undefined,
          },
        })
      ).flxGatheringMessageSend;
      if (!r || r.errors.length) throw new Error(errText(r?.errors));
      const skipped = r.skipped.map((s) => s.channel + ': ' + s.reason).join(' ');
      crm.tell('ok', skipped ? t('Saved.') + ' ' + skipped : t('Saved.'));
      refresh();
      go('event/' + id + '?view=message&sub=' + (when === 'later' ? 'planned' : 'sent'));
    } catch (err) {
      crm.fail(err);
    }
  };
  const media = useWpGlobal<WpMedia>('wp.media');
  const pick = async () => {
    const open = await media.load();
    if (!open) return;
    const frame = open({ title: t('Photo, video or file'), button: { text: t('Use this file') }, multiple: false });
    frame.on('select', () => {
      const file = frame.state().get('selection').first().toJSON();
      setMediaUploadId('');
      setMediaId(file.id);
      setMediaUrl(file.url ?? '');
    });
    frame.open();
  };
  const upload = async (file: File) => {
    const fd = new FormData();
    fd.append('context', 'flx-crm/event-file');
    fd.append('file', file, file.name);
    const r = await host.client<{ uploadId: string }>('flx/v1/upload', { method: 'POST', formData: fd });
    setMediaUploadId(r.uploadId);
    setMediaId(0);
    setMediaUrl(file.name);
  };
  return (
    <Section title={t('Message to the event')} icon={SendIcon} description={t('One extra message to everyone tied to this event, e.g. a thank-you with a photo when it is over. Send it now or plan it. It goes through Flux Mail: its queue, the wait between WhatsApp messages, the blocklist and the daily e-mail limit apply.')}>
      <form className="flxpt-stack flxcrm-narrow" onSubmit={(e) => void onSubmit(e)}>
        <Field group label={t('Channels')} help={t('The number is how many people get it on that channel (one per address).')}>
          <div className="flxcrm-checks">
            {data.channels.map((c) => {
              const key = channelEnum(c.key);
              return (
                <Check
                  key={c.key}
                  checked={!!key && channels.includes(key)}
                  disabled={!c.ready}
                  onChange={(on) => key && setChannels((cur) => (on ? [...cur, key] : cur.filter((x) => x !== key)))}
                  note={c.ready ? undefined : t('no connection')}
                >
                  {c.label} <strong className="flxpt-tabular">{crm.num(counts(c.key))}</strong>
                </Check>
              );
            })}
          </div>
        </Field>
        <Field group label={t('Message type')}>
          <Check radio name="flxcrm-kind" checked={kind === 'INFO'} onChange={() => setKind('INFO')}>
            {t('Event information or thank-you: everyone of the event')}
          </Check>
          <Check radio name="flxcrm-kind" checked={kind === 'MARKETING'} onChange={() => setKind('MARKETING')}>
            {t('Promotion or campaign: only people who allowed that channel')}
          </Check>
        </Field>
        {channels.includes('EMAIL') && (
          <Field label={t('E-mail subject')} help={t('Empty: the event name.')}>
            <Input value={subject} maxLength={190} placeholder={t('Thank you for joining %s', name)} onChange={(e) => setSubject(e.currentTarget.value)} />
          </Field>
        )}
        <Field label={t('Message')} required help={t('The same text goes on every channel; e-mail turns it into paragraphs. Click a value below to add it where the cursor is.')}>
          <Textarea ref={text} rows={6} required value={body} placeholder={t('Hello {ad}, thank you for being with us at %s. 🌱', name)} onChange={(e) => setBody(e.currentTarget.value)} />
        </Field>
        <div className="flxcrm-vars">
          {groupVars(data.variables).map((g) => (
            <div className="flxpt-row" key={g.group}>
              <small>{({ PERSON: t('Person'), EVENT: t('Event'), SITE: t('Site') } as Record<string, string>)[g.group.toUpperCase()] ?? g.group}</small>
              {g.items.map((v) => (
                <Button variant="outline" size="xs" key={v.key} type="button" disabled={v.off} title={'{' + v.key + '}'} onClick={() => insert(v.key)}>
                  {v.label}
                </Button>
              ))}
            </div>
          ))}
        </div>
        <Field group label={t('Photo, video or file (optional)')} help={data.hasMedia ? t('WhatsApp: sent as an attachment with the text. E-mail: a photo shows above the text, other files get a button. SMS: the link is added.') : t('E-mail: a photo shows above the text, other files get a button. WhatsApp and SMS: the file link is added to the text.')}>
          <div className="flxcrm-image">
            <div>{mediaUploadId ? <small>{mediaUrl}</small> : mediaUrl ? <img src={mediaUrl} alt="" /> : <small>{t('None')}</small>}</div>
            <span className="flxpt-row">
              <Button variant="outline" size="sm" type="button" disabled={uploading} onClick={() => void pick()}>
                {t('Choose from media')}
              </Button>
              <Button variant="outline" size="sm" type="button" disabled={uploading} onClick={() => fileInput.current?.click()}>
                {uploading ? t('Loading…') : t('Upload')}
              </Button>
              <Input
                ref={fileInput}
                type="file"
                hidden
                aria-label={t('Upload')}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  if (!file) return;
                  setUploading(true);
                  void upload(file)
                    .catch(crm.fail)
                    .finally(() => setUploading(false));
                }}
              />
              {(mediaId > 0 || mediaUploadId) && (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setMediaId(0);
                    setMediaUploadId('');
                    setMediaUrl('');
                  }}
                >
                  {t('Remove')}
                </Button>
              )}
            </span>
          </div>
        </Field>
        <Field
          group
          label={t('Preview')}
          aside={
            <SelectField className="flxcrm-pick" aria-label={t('Preview for')} value={who} onValueChange={(next) => setWho(Number(next))}>
              {data.samples.map((s, i) => (
                <SelectOption key={i} value={i}>
                  {s.name}
                </SelectOption>
              ))}
            </SelectField>
          }
        >
          <div className="flxcrm-chat">
            <div>{preview || '…'}</div>
          </div>
        </Field>
        <Field
          group
          label={t('When')}
          help={
            <>
              {t('Site time (%s). Planned sends can be cancelled below until they start.', data.timezone)}{' '}
              {t('WhatsApp and SMS do not go out in the quiet hours of the Flux Mail connection (21:00–09:00 by default); a message planned then waits for the next allowed hour.')}
            </>
          }
        >
          <div className="flxpt-row">
            <Segmented
              aria-label={t('When')}
              value={when}
              onValueChange={setWhen}
              options={[
                { value: 'now', label: t('Now') },
                { value: 'later', label: t('Plan for') },
              ]}
            />
            <DatePicker time value={sendAt} disabled={when !== 'later'} onChange={(v) => setSendAt(v)} />
          </div>
        </Field>
        <div className="flxpt-row">
          <Button type="submit" disabled={uploading || send.isPending || !body.trim() || channels.length === 0}>
            {when === 'later' ? t('Plan the message') : t('Send now')}
          </Button>
          <span className="flxpt-muted">{t('%s messages in total', crm.num(total))}</span>
        </div>
      </form>
    </Section>
  );
}

function GatheringForm({ id, go }: { id: number; go: (to: string) => void }) {
  const crm = useCrm();
  const refresh = useRefresh();
  const q = useFlxQuery(FlxCrmGatheringForm, { id: id || undefined });
  const save = useFlxMutation(FlxCrmGatheringSave);
  const [values, setValues] = useState<Record<string, string>>({});
  const [createPost, setCreatePost] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const form = q.data?.flxGatheringForm;
    if (!form || ready) return;
    const next: Record<string, string> = {};
    for (const s of form.sections) for (const f of s.fields) next[f.key] = f.value;
    setValues(next);
    setCreatePost(form.createPost);
    setReady(true);
  }, [q.data, ready]);
  if (q.isLoading) return <Loading />;
  const form = q.data?.flxGatheringForm;
  if (!form) return <Head title={crm.t('Event not found.')} back={{ to: 'events', label: crm.t('Events') }} />;
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const fields = Object.entries(values).map(([key, value]) => ({ key, value }));
      // Controls a package prints into section html / afterHtml post with the classic form; send them too.
      const typed = new Set(fields.map((f) => f.key));
      for (const c of packageControls(e.currentTarget)) if (!typed.has(c.key)) fields.push(c);
      const r = (
        await save.mutateAsync({
          input: {
            id: id || undefined,
            createPost,
            fields,
          },
        })
      ).flxGatheringSave;
      if (!r || r.errors.length || !r.gathering) throw new Error(errText(r?.errors) || crm.t('The action could not be completed.'));
      crm.tell('ok', crm.t('Saved.'));
      refresh();
      go('event/' + r.gathering.databaseId);
    } catch (err) {
      crm.fail(err);
    }
  };
  return (
    <>
      <Head title={id ? crm.t('Edit event') : crm.t('New event')} lead={id ? form.name : undefined} back={{ to: id ? 'event/' + id : 'events', label: id ? form.name : crm.t('Events') }} />
      <form className="flxpt-stack" onSubmit={(e) => void onSubmit(e)}>
        <div className="flxcrm-cards is-three">
          {form.sections.map((s) => (
            <Section title={s.title || undefined} key={s.key}>
              {s.fields.map((f) => (
                <EventField key={f.key} f={f} value={values[f.key] ?? ''} onChange={(v) => set(f.key, v)} postType={form.postType} createPost={createPost} setCreatePost={setCreatePost} />
              ))}
              {s.html ? <div className="flxcrm-html" dangerouslySetInnerHTML={{ __html: s.html }} /> : null}
            </Section>
          ))}
        </div>
        {form.afterHtml ? (
          <Section>
            <div className="flxcrm-html" dangerouslySetInnerHTML={{ __html: form.afterHtml }} />
          </Section>
        ) : null}
        <div>
          <Button type="submit" disabled={save.isPending}>
            {id ? crm.t('Save') : crm.t('Create event')}
          </Button>
        </div>
      </form>
    </>
  );
}

/** Named, enabled controls inside the package-printed `.flxcrm-html` blocks, as a classic form post would send them. */
function packageControls(form: HTMLFormElement): { key: string; value: string }[] {
  const out: { key: string; value: string }[] = [];
  form.querySelectorAll<HTMLElement>('.flxcrm-html').forEach((box) => {
    box.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea').forEach((el) => {
      if (!el.name || el.disabled) return;
      if (el instanceof HTMLInputElement) {
        if (['button', 'submit', 'reset', 'image', 'file'].includes(el.type)) return;
        if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
      }
      out.push({ key: el.name, value: el.value });
    });
  });
  return out;
}

type FormField = FormData['sections'][number]['fields'][number];

/** One field of the event form: label, control, help below. */
function EventField({ f, value, onChange, postType, createPost, setCreatePost }: { f: FormField; value: string; onChange: (v: string) => void; postType: boolean; createPost: boolean; setCreatePost: (on: boolean) => void }) {
  const { t } = useCrm();
  const shell = { label: f.label, required: f.required, help: f.help || undefined };
  if (f.type === 'image')
    return (
      <Field group {...shell}>
        <EventImage value={value} onChange={onChange} />
      </Field>
    );
  if (f.type === 'post') {
    if (!postType)
      return (
        <Field group label={f.label}>
          <p className="flxpt-muted">{t('The theme has no event post type; the event has no page of its own.')}</p>
        </Field>
      );
    return (
      <>
        <Field {...shell}>
          <SelectField value={value} onValueChange={onChange}>
            <SelectOption value="0">{t('— Not linked —')}</SelectOption>
            {f.options.map((o) => (
              <SelectOption key={o.value} value={o.value}>
                {o.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        {!Number(value) ? (
          <Check checked={createPost} onChange={setCreatePost}>
            {t('Create the page on the site when none is linked (links a page with the same title if there is one)')}
          </Check>
        ) : null}
      </>
    );
  }
  if (f.type === 'date')
    return (
      <Field group {...shell}>
        <DatePicker value={value} onChange={(v: string) => onChange(v)} />
      </Field>
    );
  return (
    <Field {...shell}>
      {f.type === 'textarea' ? (
        <Textarea rows={3} required={f.required} placeholder={f.placeholder} value={value} onChange={(e) => onChange(e.currentTarget.value)} />
      ) : f.options.length > 0 ? (
        <SelectField value={value} onValueChange={onChange}>
          {f.options.map((o) => (
            <SelectOption key={o.value} value={o.value}>
              {o.label}
            </SelectOption>
          ))}
        </SelectField>
      ) : f.type === 'number' ? (
        <Input type="number" min={0} required={f.required} placeholder={f.placeholder} value={Number(value) ? value : ''} onChange={(e) => onChange(e.currentTarget.value)} />
      ) : (
        <Input type="text" required={f.required} placeholder={f.placeholder} value={value} onChange={(e) => onChange(e.currentTarget.value)} />
      )}
    </Field>
  );
}

/** Event image from the media library (preview box, Choose image, Remove), as on the classic form. */
function EventImage({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useCrm();
  const [url, setUrl] = useState('');
  const id = Number(value) || 0;
  const { load } = useWpGlobal<WpMedia>('wp.media');
  useEffect(() => {
    if (!id) {
      setUrl('');
      return;
    }
    let on = true;
    void load().then(async (media) => {
      const a = media?.attachment?.(id);
      if (!a) return;
      await a.fetch();
      const sizes = a.get('sizes') as Record<string, { url: string }> | undefined;
      if (on) setUrl(sizes?.medium?.url ?? String(a.get('url') ?? ''));
    });
    return () => {
      on = false;
    };
  }, [id, load]);
  const pick = async () => {
    const open = await load();
    if (!open) return;
    const frame = open({ title: t('Event image'), button: { text: t('Use this image') }, multiple: false, library: { type: 'image' } });
    frame.on('select', () => {
      const a = frame.state().get('selection').first().toJSON();
      onChange(String(a.id));
      setUrl(a.url ?? '');
    });
    frame.open();
  };
  return (
    <div className="flxcrm-image">
      <div>{url ? <img src={url} alt="" /> : <small>{t('No image')}</small>}</div>
      <span className="flxpt-row">
        <Button variant="outline" size="sm" type="button" onClick={() => void pick()}>
          {t('Choose image')}
        </Button>
        {id ? (
          <Button variant="ghost" size="sm" type="button" onClick={() => onChange('0')}>
            {t('Remove')}
          </Button>
        ) : null}
      </span>
    </div>
  );
}

function groupVars(vars: Messages['variables']) {
  const out: Array<{ group: string; items: typeof vars }> = [];
  for (const v of vars) {
    const g = out.find((x) => x.group === v.group);
    if (g) g.items = [...g.items, v];
    else out.push({ group: v.group, items: [v] });
  }
  return out;
}

function fillTokens(text: string, values: ReadonlyArray<{ key: string; value: string }>, vars: ReadonlyArray<{ key: string; off: boolean }>): string {
  return text.replace(/\{([a-z0-9_]+)\}/gi, (all, key: string) => {
    if (vars.some((v) => v.key === key && v.off)) return all;
    return values.find((v) => v.key === key)?.value ?? all;
  });
}

function channelEnum(key: string): FlxGatheringChannel | null {
  const k = key.toLowerCase();
  if (k === 'whatsapp') return 'WHATSAPP';
  if (k === 'email') return 'EMAIL';
  if (k === 'sms') return 'SMS';
  return null;
}

function qs(parts: Record<string, string | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(parts)) if (v) q.set(k, v);
  return q.toString();
}
