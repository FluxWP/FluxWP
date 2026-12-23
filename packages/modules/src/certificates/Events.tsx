// Events (page-events.php): certificates are collected under an event, and the site shows its counter. Used while
// Flux CRM is not active; with it, the same events are on its own page.
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CalendarDays, MapPin, Plus } from 'lucide-react';
import { Check, DatePicker, ListPages, Loading, listPerPage } from '@fluxwp/ui';
import { Button, Card, Field, Input, Progress, SaveBar, Segmented, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxCertificateEvent,
  FlxCertificateEventDelete,
  FlxCertificateEventPublish,
  FlxCertificateEventSave,
  FlxCertificateEventSetStatus,
  FlxCertificateEvents,
  FlxCertificateSite,
  FlxCertificateSiteSave,
} from '@fluxwp/graphql/operations';
import type { FlxCertificateEventQuery, FlxCertificateEventsQuery, FlxCertificateSiteQuery } from '@fluxwp/graphql/types';
import { guardNavigation } from '../leaveGuard';
import { EmptyBox, RowMenu, Section } from '../parts';
import type { Translate } from './i18n';
import { MediaPicker } from './MediaPicker';
import { to } from './routing';
import { HeadActions, Link, LoadError, MenuAction, PER_PAGE, Rich, State, afterOf, ask, errText, useCurrent, useGo, useHead, type Notice } from './shared';

type Row = FlxCertificateEventsQuery['flxCertificateEvents']['nodes'][number];
type Full = NonNullable<FlxCertificateEventQuery['flxCertificateEvent']>;
type Site = FlxCertificateSiteQuery['flxCertificateSite'];
type Tn = (single: string, plural: string, n: number) => string;
type Props = { t: Translate; onNotice: (n: Notice | null) => void };

/** Names and counts of events are in the lists of every page. */
function useRefresh() {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  return () => qc.invalidateQueries({ queryKey: [scope, 'gql'] });
}

export function Events({ t, tn, q, onNotice }: Props & { tn: Tn; q: URLSearchParams }) {
  const go = useGo();
  const closed = q.get('tab') === 'arsiv';
  const [per, setPer] = useState(() => listPerPage('flxs-events', 20));
  const [at, setAt] = useState({ closed, page: 1 });
  const page = at.closed === closed ? at.page : 1;
  const list = useFlxQuery(FlxCertificateEvents, { status: closed ? 'CLOSED' : 'OPEN', first: per, after: afterOf((page - 1) * per) }, { placeholderData: (old) => old });
  const sum = list.data?.flxCertificateEventsSummary;
  const rows = list.data?.flxCertificateEvents.nodes ?? [];
  const total = list.data?.flxCertificateEvents.totalCount ?? 0;
  const num = useNum();
  useHead(t('Events'), t('Certificates are collected under an event. Close the event when it is over: it goes to the archive, its certificates stay valid and no new one can be added.'));
  if (list.isLoading) return <Loading />;
  if (!sum) return <LoadError t={t} error={list.error ?? new Error(t('Something went wrong.'))} onRetry={() => void list.refetch()} />;
  return (
    <>
      <HeadActions>
        <Link variant="default" to="events/new">
          <Plus aria-hidden="true" />
          {t('New event')}
        </Link>
      </HeadActions>
      {list.isError ? <LoadError t={t} error={list.error} onRetry={() => void list.refetch()} /> : null}
      <Segmented
        aria-label={t('Events')}
        value={closed ? 'arsiv' : ''}
        onValueChange={(tab) => go(to('events', { tab }))}
        options={[
          { value: '', label: <>{t('Open')} <small>{sum.open}</small></> },
          { value: 'arsiv', label: <>{t('Archive')} <small>{sum.closed}</small></> },
        ]}
      />
      {rows.length ? (
        <div className="flxs-events" aria-busy={list.isPlaceholderData}>
          {rows.map((e) => (
            <EventCard key={e.databaseId} t={t} tn={tn} e={e} canPublish={sum.hasPages} onNotice={onNotice} />
          ))}
        </div>
      ) : (
        <Section>
          <div className="flxs-none">
            <EmptyBox icon={CalendarDays} title={closed ? t('No event in the archive.') : t('No open event.')} />
            {closed ? null : <Link to="events/new">{t('Create an event')}</Link>}
          </div>
        </Section>
      )}
      {total > PER_PAGE[0]! ? (
        <ListPages
          id="flxs-events"
          total={total}
          per={per}
          page={page}
          options={PER_PAGE}
          onPage={(n) => setAt({ closed, page: n })}
          onPer={(n) => {
            setPer(n);
            setAt({ closed, page: 1 });
          }}
        />
      ) : null}
      {!closed && sum.withoutEvent ? (
        <p className="flxpt-muted">
          {t('%1$s certificates (%2$s saplings) belong to no event.', num(sum.withoutEvent), num(sum.saplingsWithoutEvent))} <Link to={to('records', { event: '0' })}>{t('See them in the list')}</Link>{' '}
          {t('and use “Assign to event…” for the selected ones.')}
        </p>
      ) : null}
      <SiteForm t={t} onNotice={onNotice} />
    </>
  );
}

function useNum() {
  const { i18n } = useTranslation();
  return (n: number) => n.toLocaleString(i18n.language.replace('_', '-'));
}

function EventCard({ t, tn, e, canPublish, onNotice }: Props & { tn: Tn; e: Row; canPublish: boolean }) {
  const go = useGo();
  const refresh = useRefresh();
  const status = useFlxMutation(FlxCertificateEventSetStatus);
  const publish = useFlxMutation(FlxCertificateEventPublish);
  const del = useFlxMutation(FlxCertificateEventDelete);
  const [busy, setBusy] = useState(false);
  const num = useNum();
  const closed = e.status === 'CLOSED';
  const id = e.databaseId;
  const act = async (op: () => Promise<{ errors: ReadonlyArray<{ message: string }> } | null | undefined>, done: string, leadsTo?: string) => {
    setBusy(true);
    onNotice(null);
    try {
      const res = await op();
      const errors = errText(res?.errors);
      if (!res || errors) onNotice({ kind: 'bad', text: errors || t('Something went wrong.') });
      else {
        await refresh();
        if (leadsTo !== undefined) go(leadsTo, { kind: 'ok', text: done });
        else onNotice({ kind: 'ok', text: done });
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      onNotice({ kind: 'bad', text: err instanceof Error ? err.message : t('Something went wrong.') });
    }
    setBusy(false);
  };
  const toggle = async () => {
    if (!closed && !(await ask(t('Close the event? It moves to the archive; its certificates stay valid but no new certificate can be added to it. You can reopen it at any time.')))) return;
    await act(
      async () => (await status.mutateAsync({ input: { id, status: closed ? 'OPEN' : 'CLOSED' } })).flxCertificateEventSetStatus,
      closed ? t('The event is open again.') : t('The event is closed and in the archive.'),
      closed ? 'events' : to('events', { tab: 'arsiv' }),
    );
  };
  const remove = async () => {
    if (!(await ask(t('Delete the event? Its certificates are not deleted; they stay without an event.'), true))) return;
    await act(async () => (await del.mutateAsync({ input: { id } })).flxCertificateEventDelete, t('Event deleted; its certificates are without an event.'));
  };
  return (
    <Card size="sm" className="flxs-event" data-event={id} aria-busy={busy}>
      <div className="flxs-event__head">
        <div className="flxpt-cell">
          <h3>{e.name}</h3>
          <small>{e.dateLabel || t('No date')}</small>
        </div>
        <State of={closed ? 'closed' : 'active'}>{closed ? t('Archive') : t('Open')}</State>
      </div>
      <dl className="flxs-event__nums">
        <div>
          <dt>
            {t('saplings')}
            {e.baseCount ? ' ' + t('(+%s extra)', num(e.baseCount)) : ''}
          </dt>
          <dd>{num(e.saplings)}</dd>
        </div>
        <div>
          <dt>{t('certificates')}</dt>
          <dd>{num(e.certificates)}</dd>
        </div>
        <div>
          <dt>{t('people')}</dt>
          <dd>{num(e.people)}</dd>
        </div>
      </dl>
      {e.target ? (
        <div className="flxpt-stack is-tight">
          <Progress value={e.percent} aria-label={t('Target')} />
          <small>{t('Target %1$s saplings · %2$s%', num(e.target), e.percent)}</small>
        </div>
      ) : null}
      <div className="flxs-inline">
        <MapPin size={16} aria-hidden="true" />
        <span>
          {e.locationLabel || <span className="flxpt-muted">{t('No location yet')}</span>}
          {e.locationHitsQr || e.locationHitsSite ? <small> · {t('Location opened: %1$s via QR, %2$s from the site', num(e.locationHitsQr), num(e.locationHitsSite))}</small> : null}
        </span>
      </div>
      {e.note ? <p className="flxpt-muted">{e.note}</p> : null}
      {e.firstAt && e.lastAt ? (
        <small>
          {e.firstAt.day} – {e.lastAt.day}
          {closed && e.closedAt ? ' · ' + t('closed on %s', e.closedAt.day) : ''}
        </small>
      ) : null}
      <div className="flxpt-row flxs-event__acts">
        <Link variant="outline" size="sm" to={to('dashboard', { event: id })}>
          {t('Dashboard')}
        </Link>
        <Link variant="outline" size="sm" to={to('records', { event: id })}>
          {t('Certificates')}
        </Link>
        <Link variant="outline" size="sm" to={'events/' + id}>
          {t('Edit')}
        </Link>
        {e.pagePublished ? (
          <Button asChild variant="outline" size="sm">
            <a href={e.pageUrl} target="_blank" rel="noopener">
              {t('View on the site')}
            </a>
          </Button>
        ) : canPublish ? (
          <Button size="sm" type="button" disabled={busy} onClick={() => void act(async () => (await publish.mutateAsync({ input: { id } })).flxCertificateEventPublish, t('The event page is live on the site.'))}>
            {e.pageId ? t('Publish on the site') : t('Create a page on the site')}
          </Button>
        ) : null}
        <RowMenu label={t('Actions')} name={e.name} disabled={busy}>
          <MenuAction onClick={() => void toggle()}>{closed ? t('Reopen') : t('Close and archive')}</MenuAction>
          {closed ? (
            <MenuAction danger onClick={() => void remove()}>
              {t('Delete')}
            </MenuAction>
          ) : null}
        </RowMenu>
      </div>
    </Card>
  );
}

/** How the events show on the site (under the list). */
function SiteForm({ t, onNotice }: Props) {
  const q = useFlxQuery(FlxCertificateSite, {});
  const current = useCurrent(q);
  if (!current && q.isFetching) return <Loading />;
  if (!current || !q.data) return <LoadError t={t} error={q.error ?? new Error(t('Something went wrong.'))} onRetry={() => void q.refetch()} />;
  return <SiteFields t={t} data={q.data.flxCertificateSite} onNotice={onNotice} />;
}

function SiteFields({ t, data, onNotice }: Props & { data: Site }) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const save = useFlxMutation(FlxCertificateSiteSave);
  const [saved, setSaved] = useState<Site>(data);
  const [form, setForm] = useState<Site>(data);
  const dirty = useRef(false);
  dirty.current = JSON.stringify(form) !== JSON.stringify(saved);
  useEffect(() => guardNavigation(() => dirty.current), []);
  const set = (change: Partial<Site>) => setForm((cur) => ({ ...cur, ...change }));
  const submit = async () => {
    onNotice(null);
    try {
      const { homeSection, eventsTitle, eventsSubtitle, donateUrl, siteBaseCount } = form;
      const res = (await save.mutateAsync({ input: { homeSection, eventsTitle, eventsSubtitle, donateUrl, siteBaseCount } })).flxCertificateSiteSave;
      if (!res?.site || res.errors.length) onNotice({ kind: 'bad', text: errText(res?.errors) || t('Something went wrong.') });
      else {
        setSaved(res.site);
        setForm(res.site);
        qc.setQueryData(flxQueryKey(scope, FlxCertificateSite, {}), { flxCertificateSite: res.site });
        onNotice({ kind: 'ok', text: t('Site settings saved.') });
      }
    } catch (e) {
      onNotice({ kind: 'bad', text: e instanceof Error ? e.message : t('Something went wrong.') });
    }
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  return (
    <form
      className="flxs-form flxs-siteform"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Section title={t('On the site')}>
        <Check checked={form.homeSection} onChange={(homeSection) => set({ homeSection })} note={t('(right below the numbers strip)')}>
          {t('Show the open events on the home page')}
        </Check>
        <div className="flxpt-fields">
          <Field label={t('Section title')}>
            <Input type="text" value={form.eventsTitle} onChange={(e) => set({ eventsTitle: e.target.value })} />
          </Field>
          <Field label={t('Address of the donate button')}>
            <Input type="text" value={form.donateUrl} placeholder="/bagis/" onChange={(e) => set({ donateUrl: e.target.value })} />
          </Field>
        </div>
        <Field label={t('Section description')}>
          <Input type="text" value={form.eventsSubtitle} onChange={(e) => set({ eventsSubtitle: e.target.value })} />
        </Field>
        <Field label={t('Number added to the total sapling counter')} help={<Rich text={t('`[flxs_fidan_sayaci]` = this number + the saplings of all events.')} />} className="flxs-narrow">
          <Input type="number" min={0} value={form.siteBaseCount || ''} placeholder={t('e.g. %s', 125000)} onChange={(e) => set({ siteBaseCount: count(e.target.valueAsNumber) })} />
        </Field>
        <p className="flxpt-muted">
          <Rich text={t('Shortcodes: `[flxs_etkinlikler]` section, `[flxs_etkinlikler arsiv="1"]` with the archive, `[flxs_etkinlik id="3"]` panel of one event, `[flxs_fidan_sayaci etkinlik="3"]` number.')} />
        </p>
        <div>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? t('Saving…') : t('Save')}
          </Button>
        </div>
      </Section>
    </form>
  );
}

const count = (n: number) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/* ---------- One event ---------- */

interface Form {
  name: string;
  date: string;
  time: string;
  summary: string;
  imageId: number;
  locationName: string;
  locationAnnounce: string;
  locationAddress: string;
  locationMap: string;
  target: number;
  baseCount: number;
  pageId: number;
  createPage: boolean;
  note: string;
  adopt: boolean;
}

function formOf(e: Full | null, hasPages: boolean, orphans: number): Form {
  return {
    name: e?.name ?? '',
    date: e?.date ?? '',
    time: e?.time ?? '',
    summary: e?.summary ?? '',
    imageId: e?.imageId ?? 0,
    locationName: e?.locationName ?? '',
    locationAnnounce: e?.locationAnnounce ?? '',
    locationAddress: e?.locationAddress ?? '',
    locationMap: e?.locationMap ?? '',
    target: e?.target ?? 0,
    baseCount: e?.baseCount ?? 0,
    pageId: e?.pageId ?? 0,
    createPage: hasPages && !e?.pageId,
    note: e?.note ?? '',
    adopt: !e && orphans > 0,
  };
}

export function EventEditor({ t, id, onNotice }: Props & { id: number }) {
  const q = useFlxQuery(FlxCertificateEvent, { id });
  const current = useCurrent(q);
  const back = (
    <HeadActions>
      <Link variant="outline" to="events">
        <ArrowLeft aria-hidden="true" className="flxpt-flip" />
        {t('Events')}
      </Link>
    </HeadActions>
  );
  useHead(id ? t('Edit event') : t('New event'));
  if (!current && q.isFetching)
    return (
      <>
        {back}
        <Loading />
      </>
    );
  if (!current || !q.data || (id && !q.data.flxCertificateEvent))
    return (
      <>
        {back}
        <LoadError t={t} error={q.error ?? new Error(t('Event not found.'))} onRetry={() => void q.refetch()} />
      </>
    );
  return (
    <>
      {back}
      <EventForm t={t} data={q.data} onNotice={onNotice} />
    </>
  );
}

function EventForm({ t, data, onNotice }: Props & { data: FlxCertificateEventQuery }) {
  const go = useGo();
  const refresh = useRefresh();
  const save = useFlxMutation(FlxCertificateEventSave);
  const num = useNum();
  const e = data.flxCertificateEvent ?? null;
  const { hasPages, withoutEvent } = data.flxCertificateEventsSummary;
  const [first] = useState<Form>(() => formOf(e, hasPages, withoutEvent));
  const [form, setForm] = useState<Form>(first);
  const [image, setImage] = useState(e?.imageUrl ?? '');
  const [picking, setPicking] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const dirty = useRef(false);
  const done = useRef(false);
  dirty.current = !done.current && JSON.stringify(form) !== JSON.stringify(first);
  useEffect(() => guardNavigation(() => dirty.current), []);
  const set = (change: Partial<Form>) => setForm((cur) => ({ ...cur, ...change }));
  const text = (key: 'name' | 'time' | 'locationName' | 'locationMap', placeholder: string) => ({
    type: 'text',
    value: form[key],
    placeholder,
    'aria-invalid': !!errors[key],
    onChange: (ev: React.ChangeEvent<HTMLInputElement>) => {
      set({ [key]: ev.target.value });
      if (errors[key]) setErrors((cur) => ({ ...cur, [key]: '' }));
    },
  });
  const area = (key: 'summary' | 'locationAddress' | 'note', placeholder: string) => ({ value: form[key], placeholder, onChange: (ev: React.ChangeEvent<HTMLTextAreaElement>) => set({ [key]: ev.target.value }) });
  const number = (key: 'target' | 'baseCount', placeholder: string) => ({ type: 'number', min: 0, value: form[key] || '', placeholder, onChange: (ev: React.ChangeEvent<HTMLInputElement>) => set({ [key]: count(ev.target.valueAsNumber) }) });

  const submit = async () => {
    onNotice(null);
    setErrors({});
    const { createPage, adopt, ...fields } = form;
    try {
      const res = (await save.mutateAsync({ input: { id: e?.databaseId, ...fields, createPage: hasPages && !form.pageId && createPage, adopt: e ? undefined : adopt } })).flxCertificateEventSave;
      if (!res?.event || res.errors.length) {
        setErrors(Object.fromEntries((res?.errors ?? []).filter((x) => x.field).map((x) => [x.field, x.message])));
        onNotice({ kind: 'bad', text: errText(res?.errors) || t('Something went wrong.') });
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
        return;
      }
      done.current = true;
      dirty.current = false;
      void refresh();
      const added = res.adopted ? ' ' + t('%s certificates without an event were added to it.', num(res.adopted)) : '';
      go(e?.status === 'CLOSED' ? to('events', { tab: 'arsiv' }) : 'events', { kind: 'ok', text: (e ? t('Event saved.') : t('Event created.')) + added });
    } catch (err) {
      onNotice({ kind: 'bad', text: err instanceof Error ? err.message : t('Something went wrong.') });
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <form
      className="flxpt-stack flxs-form"
      onSubmit={(ev) => {
        ev.preventDefault();
        void submit();
      }}
    >
      <div className="flxs-two is-form">
        <div className="flxpt-stack">
          <Section title={t('Event')}>
            <Field label={t('Event name')} required error={errors.name || undefined}>
              <Input {...text('name', t('e.g. %s', t('National Forestation Day')))} required />
            </Field>
            <div className="flxpt-fields">
              <Field label={t('Date')}>
                <DatePicker value={form.date} quick={false} aria-label={t('Date')} onChange={(v) => set({ date: v })} />
              </Field>
              <Field label={t('Time')}>
                <Input {...text('time', t('e.g. %s', '10:00'))} maxLength={20} />
              </Field>
            </div>
            <Field label={<>{t('Short description')} <small>{t('(shown on the card and at the top of the page)')}</small></>}>
              <Textarea rows={3} {...area('summary', t('e.g. %s', t('We plant the donated saplings together with our volunteers.')))} />
            </Field>
            <Field group label={t('Picture')} error={errors.imageId || undefined}>
              <div className="flxs-evimg">
                <div className="flxs-evimg__prev">
                  {image ? <img src={image} alt="" /> : <span>{t('No picture')}</span>}
                  <i className="flxs-evimg__crop flxs-evimg__crop--t" />
                  <i className="flxs-evimg__crop flxs-evimg__crop--b" />
                  <i className="flxs-evimg__safe" />
                  <i className="flxs-evimg__badge">{t('Date')}</i>
                </div>
                <div className="flxpt-stack is-tight">
                  <div className="flxpt-row">
                  <Button variant="outline" type="button" onClick={() => setPicking(true)}>
                    {t('Choose a picture')}
                  </Button>
                  {form.imageId ? (
                    <Button
                      variant="destructive"
                      type="button"
                      onClick={() => {
                        set({ imageId: 0 });
                        setImage('');
                      }}
                    >
                      {t('Remove')}
                    </Button>
                  ) : null}
                  </div>
                  <p className="flxpt-muted">{t('It becomes the featured image of the event page. Recommended size 1600 × 1000 px (16:10).')}</p>
                  <p className="flxpt-muted">
                    {t(
                      'Keep text and logos inside the dashed frame (safe area): 12.5% from the left and right, 12% from the top and bottom (x 200–1400, y 120–880 at 1600 × 1000). The event page shows the picture at 2:1 and cuts the shaded strips. Cards have a date badge at the top right.',
                    )}
                  </p>
                </div>
              </div>
            </Field>
          </Section>
          <Section title={t('Location')}>
            <p className="flxpt-muted">{t('Leave it empty while the place is not known. The site says “Location soon” and shows the day it will be announced.')}</p>
            <div className="flxpt-fields">
              <Field label={t('Name of the place')}>
                <Input {...text('locationName', t('e.g. %s', t('City Forest')))} />
              </Field>
              <Field label={t('Announcement day of the location')} help={t('10 days before the event when empty.')}>
                <DatePicker value={form.locationAnnounce} quick={false} aria-label={t('Announcement day of the location')} onChange={(v) => set({ locationAnnounce: v })} />
              </Field>
            </div>
            <Field label={t('Address or directions')}>
              <Textarea rows={2} {...area('locationAddress', t('Street, district; meeting point, parking, …'))} />
            </Field>
            <Field label={t('Map link or coordinates')} error={errors.locationMap || undefined}>
              <Input {...text('locationMap', t('Google Maps link or 41.1612, 28.9271'))} />
            </Field>
            {e ? <LocationLink t={t} e={e} /> : null}
          </Section>
        </div>
        <div className="flxpt-stack">
          <Section title={t('Saplings')}>
            <Field label={<>{t('Target')} <small>{t('(optional)')}</small></>}>
              <Input {...number('target', t('e.g. %s', 2000))} />
            </Field>
            <Field label={<>{t('Extra saplings')} <small>{t('(donations without a certificate)')}</small></>} help={e ? t('Number shown on the site = saplings of the certificates (%s) + this number.', num(e.certificateSaplings)) : t('Number shown on the site = saplings of the certificates + this number.')}>
              <Input {...number('baseCount', '0')} />
            </Field>
          </Section>
          <Section title={t('Page on the site')}>
            {hasPages ? (
              <>
                <Field label={t('Event page')}>
                  <SelectField value={form.pageId} onValueChange={(value) => set({ pageId: Number(value) })}>
                    <SelectOption value={0}>{t('— Not linked —')}</SelectOption>
                    {data.flxCertificateEventPages.map((p) => (
                      <SelectOption key={p.databaseId} value={p.databaseId}>
                        {p.title}
                        {p.status ? ` (${p.status})` : ''}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Field>
                {!form.pageId ? (
                  <Check checked={form.createPage} onChange={(createPage) => set({ createPage })}>
                    {t('Create an event page on the site if none is linked (a page with the same name is linked instead)')}
                  </Check>
                ) : null}
                {e?.pageId && form.pageId === e.pageId ? (
                  <div className="flxpt-row">
                    {e.pageEditUrl ? (
                      <Button asChild variant="outline">
                        <a href={e.pageEditUrl}>{t('Edit the page content')}</a>
                      </Button>
                    ) : null}
                    <Button asChild variant="outline">
                      <a href={e.pageUrl} target="_blank" rel="noopener">
                        {t('Open the page')}
                      </a>
                    </Button>
                  </div>
                ) : null}
                <p className="flxpt-muted">{t('The sapling counter, target, date and location are added to the top of the page automatically. Write the long text and add photos in the page editor.')}</p>
              </>
            ) : (
              <p className="flxpt-muted">
                <Rich text={t('The theme has no “Events” content type. Use the shortcode `[flxs_etkinlikler]` for the event cards and `[flxs_etkinlik id="%s"]` for the panel.', e?.databaseId ?? 0)} />
              </p>
            )}
          </Section>
          <Section title={t('Internal note')}>
            <Field label={<>{t('Note')} <small>{t('(not shown on the site)')}</small></>}>
              <Textarea rows={2} {...area('note', t('Partners, person in charge, …'))} />
            </Field>
            {!e && withoutEvent ? (
              <Check checked={form.adopt} onChange={(adopt) => set({ adopt })}>
                {t('Add the certificates without an event (%s) to this event', num(withoutEvent))}
              </Check>
            ) : null}
          </Section>
        </div>
      </div>
      <SaveBar label={e ? t('Save') : t('Create the event')} busyLabel={t('Saving…')} busy={save.isPending} dirty={dirty.current} dirtyLabel={t('Unsaved changes')} />
      {picking ? (
        <MediaPicker
          t={t}
          kind="IMAGE"
          title={t('Event picture')}
          onClose={() => setPicking(false)}
          onPick={(file) => {
            set({ imageId: file.databaseId });
            setImage(file.url);
          }}
        />
      ) : null}
    </form>
  );
}

/** The counted location link with its QR code (events-crm.php prints the same box into Flux CRM). */
function LocationLink({ t, e }: { t: Translate; e: Full }) {
  const num = useNum();
  const src = e.locationQr ? 'data:image/svg+xml;base64,' + btoa(e.locationQr) : '';
  return (
    <div className="flxs-locqr">
      {src ? (
        <a className="flxs-locqr__img" href={src} download={`konum-qr-${e.databaseId}.svg`} title={t('Download QR (SVG)')}>
          <img src={src} alt={t('Download QR (SVG)')} />
        </a>
      ) : null}
      <div className="flxpt-stack is-tight">
        <strong>{t('Location link for QR codes')}</strong>
        <p className="flxpt-muted">
          {t('Put this link (or the QR) on posters and covers instead of the map link. Visitors land on your site first, the visit is counted, then they are sent to the map. You can change the map later without reprinting.')}
        </p>
        <p>
          <code>{e.locationUrl}</code>
        </p>
        <p className="flxpt-muted">
          {t('Opened %1$s times via QR, %2$s times from the site.', num(e.locationHitsQr), num(e.locationHitsSite))}
          {e.locationReady ? '' : ' ' + t('No map yet: the link opens the event page until a location is entered.')}
        </p>
      </div>
    </div>
  );
}
