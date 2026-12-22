// Events (page-events.php): certificates are collected under an event, and the site shows its counter. Used while
// Flux CRM is not active; with it, the same events are on its own page.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DatePicker, ListPages, listPerPage } from '@fluxwp/ui';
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
import type { Translate } from './i18n';
import { MediaPicker } from './MediaPicker';
import { to } from './routing';
import { HeadActions, Link, LoadError, PER_PAGE, Rich, Skeleton, afterOf, ask, errText, useCurrent, useGo, useHead, type Notice } from './shared';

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
  if (list.isLoading) return <Skeleton t={t} rows={8} />;
  if (!sum) return <LoadError t={t} error={list.error ?? new Error(t('Something went wrong.'))} onRetry={() => void list.refetch()} />;
  return (
    <>
      <HeadActions>
        <Link to="events/new" className="button button-primary">
          + {t('New event')}
        </Link>
      </HeadActions>
      {list.isError ? <LoadError t={t} error={list.error} onRetry={() => void list.refetch()} /> : null}
      <nav className="flxs-tabs" aria-label={t('Events')}>
        <Link to="events" className={closed ? '' : 'is-on'}>
          {t('Open')} <b>{sum.open}</b>
        </Link>
        <Link to={to('events', { tab: 'arsiv' })} className={closed ? 'is-on' : ''}>
          {t('Archive')} <b>{sum.closed}</b>
        </Link>
      </nav>
      {rows.length ? (
        <div className="flxs-events" aria-busy={list.isPlaceholderData}>
          {rows.map((e) => (
            <EventCard key={e.databaseId} t={t} tn={tn} e={e} canPublish={sum.hasPages} onNotice={onNotice} />
          ))}
        </div>
      ) : (
        <div className="flxs-card flxs-empty">
          {closed ? (
            t('No event in the archive.')
          ) : (
            <>
              {t('No open event.')} <Link to="events/new">{t('Create an event')}</Link>
            </>
          )}
        </div>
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
        <p className="flxs-muted">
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
      if (!res || errors) onNotice({ kind: 'err', text: errors || t('Something went wrong.') });
      else {
        await refresh();
        if (leadsTo !== undefined) go(leadsTo, { kind: 'ok', text: done });
        else onNotice({ kind: 'ok', text: done });
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      onNotice({ kind: 'err', text: err instanceof Error ? err.message : t('Something went wrong.') });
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
    <div className={'flxs-event' + (closed ? ' is-closed' : '')} data-event={id} aria-busy={busy}>
      <div className="flxs-event__head">
        <div>
          <h3>{e.name}</h3>
          <div className="flxs-muted">{e.dateLabel || t('No date')}</div>
        </div>
        <span className={'flxs-badge flxs-badge--' + (closed ? 'off' : 'on')}>{closed ? t('Archive') : t('Open')}</span>
      </div>
      <div className="flxs-event__nums">
        <div>
          <b>{num(e.saplings)}</b>
          <span>
            {t('saplings')}
            {e.baseCount ? ' ' + t('(+%s extra)', num(e.baseCount)) : ''}
          </span>
        </div>
        <div>
          <b>{num(e.certificates)}</b>
          <span>{t('certificates')}</span>
        </div>
        <div>
          <b>{num(e.people)}</b>
          <span>{t('people')}</span>
        </div>
      </div>
      {e.target ? (
        <div className="flxs-event__goal">
          <div className="flxs-event__bar" role="progressbar" aria-label={t('Target')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={e.percent}>
            <span style={{ width: e.percent + '%' }} />
          </div>
          <small>{t('Target %1$s saplings · %2$s%', num(e.target), e.percent)}</small>
        </div>
      ) : null}
      <div className="flxs-event__loc">
        <span aria-hidden="true">📍</span> {e.locationLabel || <span className="flxs-muted">{t('No location yet')}</span>}
        {e.locationHitsQr || e.locationHitsSite ? <span className="flxs-muted"> · {t('Location opened: %1$s via QR, %2$s from the site', num(e.locationHitsQr), num(e.locationHitsSite))}</span> : null}
      </div>
      {e.note ? <p className="flxs-event__note">{e.note}</p> : null}
      {e.firstAt && e.lastAt ? (
        <div className="flxs-muted flxs-event__span">
          {e.firstAt.day} – {e.lastAt.day}
          {closed && e.closedAt ? ' · ' + t('closed on %s', e.closedAt.day) : ''}
        </div>
      ) : null}
      <div className="flxs-event__acts">
        <Link className="button button-small" to={to('dashboard', { event: id })}>
          {t('Dashboard')}
        </Link>
        <Link className="button button-small" to={to('records', { event: id })}>
          {t('Certificates')}
        </Link>
        <Link className="button button-small" to={'events/' + id}>
          {t('Edit')}
        </Link>
        {e.pagePublished ? (
          <a className="button button-small" href={e.pageUrl} target="_blank" rel="noopener">
            {t('View on the site')}
          </a>
        ) : canPublish ? (
          <button type="button" className="button button-small button-primary" disabled={busy} onClick={() => void act(async () => (await publish.mutateAsync({ input: { id } })).flxCertificateEventPublish, t('The event page is live on the site.'))}>
            {e.pageId ? t('Publish on the site') : t('Create a page on the site')}
          </button>
        ) : null}
        <button type="button" className="button button-small" disabled={busy} onClick={() => void toggle()}>
          {closed ? t('Reopen') : t('Close and archive')}
        </button>
        {closed ? (
          <button type="button" className="button button-small flxs-danger" disabled={busy} onClick={() => void remove()}>
            {t('Delete')}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** How the events show on the site (under the list). */
function SiteForm({ t, onNotice }: Props) {
  const q = useFlxQuery(FlxCertificateSite, {});
  const current = useCurrent(q);
  if (!current && q.isFetching) return <Skeleton t={t} rows={4} />;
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
      if (!res?.site || res.errors.length) onNotice({ kind: 'err', text: errText(res?.errors) || t('Something went wrong.') });
      else {
        setSaved(res.site);
        setForm(res.site);
        qc.setQueryData(flxQueryKey(scope, FlxCertificateSite, {}), { flxCertificateSite: res.site });
        onNotice({ kind: 'ok', text: t('Site settings saved.') });
      }
    } catch (e) {
      onNotice({ kind: 'err', text: e instanceof Error ? e.message : t('Something went wrong.') });
    }
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  return (
    <form
      className="flxs-card flxs-form flxs-siteform"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <h2 className="flxs-card__title">{t('On the site')}</h2>
      <label className="flxs-check">
        <input type="checkbox" checked={form.homeSection} onChange={(e) => set({ homeSection: e.target.checked })} /> {t('Show the open events on the home page')} <small className="flxs-muted">{t('(right below the numbers strip)')}</small>
      </label>
      <div className="flxs-grid">
        <label className="flxs-field">
          <span>{t('Section title')}</span>
          <input type="text" value={form.eventsTitle} onChange={(e) => set({ eventsTitle: e.target.value })} />
        </label>
        <label className="flxs-field">
          <span>{t('Address of the donate button')}</span>
          <input type="text" value={form.donateUrl} placeholder="/bagis/" onChange={(e) => set({ donateUrl: e.target.value })} />
        </label>
      </div>
      <label className="flxs-field">
        <span>{t('Section description')}</span>
        <input type="text" value={form.eventsSubtitle} onChange={(e) => set({ eventsSubtitle: e.target.value })} />
      </label>
      <label className="flxs-field flxs-field--narrow">
        <span>{t('Number added to the total sapling counter')}</span>
        <input type="number" min={0} value={form.siteBaseCount || ''} placeholder={t('e.g. %s', 125000)} onChange={(e) => set({ siteBaseCount: count(e.target.valueAsNumber) })} />
        <small className="flxs-muted">
          <Rich text={t('`[flxs_fidan_sayaci]` = this number + the saplings of all events.')} />
        </small>
      </label>
      <p className="description">
        <Rich text={t('Shortcodes: `[flxs_etkinlikler]` section, `[flxs_etkinlikler arsiv="1"]` with the archive, `[flxs_etkinlik id="3"]` panel of one event, `[flxs_fidan_sayaci etkinlik="3"]` number.')} />
      </p>
      <p>
        <button type="submit" className="button button-primary" disabled={save.isPending}>
          {save.isPending ? t('Saving…') : t('Save')}
        </button>
      </p>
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
      <Link to="events" className="button">
        ← {t('Events')}
      </Link>
    </HeadActions>
  );
  useHead(id ? t('Edit event') : t('New event'));
  if (!current && q.isFetching)
    return (
      <>
        {back}
        <Skeleton t={t} rows={8} />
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
        onNotice({ kind: 'err', text: errText(res?.errors) || t('Something went wrong.') });
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
        return;
      }
      done.current = true;
      dirty.current = false;
      void refresh();
      const added = res.adopted ? ' ' + t('%s certificates without an event were added to it.', num(res.adopted)) : '';
      go(e?.status === 'CLOSED' ? to('events', { tab: 'arsiv' }) : 'events', { kind: 'ok', text: (e ? t('Event saved.') : t('Event created.')) + added });
    } catch (err) {
      onNotice({ kind: 'err', text: err instanceof Error ? err.message : t('Something went wrong.') });
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <form
      className="flxs-form flxs-evform"
      onSubmit={(ev) => {
        ev.preventDefault();
        void submit();
      }}
    >
      <div className="flxs-evform__grid">
        <div>
          <Card title={t('Event')}>
            <label className="flxs-field">
              <span>{t('Event name')} *</span>
              <input {...text('name', t('e.g. %s', t('National Forestation Day')))} required />
              {errors.name ? <FieldError>{errors.name}</FieldError> : null}
            </label>
            <div className="flxs-grid">
              <div className="flxs-field">
                <span>{t('Date')}</span>
                <DatePicker value={form.date} quick={false} aria-label={t('Date')} onChange={(v) => set({ date: v })} />
              </div>
              <label className="flxs-field">
                <span>{t('Time')}</span>
                <input {...text('time', t('e.g. %s', '10:00'))} maxLength={20} />
              </label>
            </div>
            <label className="flxs-field">
              <span>
                {t('Short description')} <small>{t('(shown on the card and at the top of the page)')}</small>
              </span>
              <textarea rows={3} {...area('summary', t('e.g. %s', t('We plant the donated saplings together with our volunteers.')))} />
            </label>
            <div className="flxs-field">
              <span>{t('Picture')}</span>
              <div className="flxs-evimg">
                <div className="flxs-evimg__prev">
                  {image ? <img src={image} alt="" /> : <span>{t('No picture')}</span>}
                  <i className="flxs-evimg__crop flxs-evimg__crop--t" />
                  <i className="flxs-evimg__crop flxs-evimg__crop--b" />
                  <i className="flxs-evimg__safe" />
                  <i className="flxs-evimg__badge">{t('Date')}</i>
                </div>
                <div>
                  <button type="button" className="button" onClick={() => setPicking(true)}>
                    {t('Choose a picture')}
                  </button>{' '}
                  {form.imageId ? (
                    <button
                      type="button"
                      className="button-link flxs-danger"
                      onClick={() => {
                        set({ imageId: 0 });
                        setImage('');
                      }}
                    >
                      {t('Remove')}
                    </button>
                  ) : null}
                  <p className="description">{t('It becomes the featured image of the event page. Recommended size 1600 × 1000 px (16:10).')}</p>
                  <p className="description">
                    {t(
                      'Keep text and logos inside the dashed frame (safe area): 12.5% from the left and right, 12% from the top and bottom (x 200–1400, y 120–880 at 1600 × 1000). The event page shows the picture at 2:1 and cuts the shaded strips. Cards have a date badge at the top right.',
                    )}
                  </p>
                </div>
              </div>
              {errors.imageId ? <FieldError>{errors.imageId}</FieldError> : null}
            </div>
          </Card>
          <Card title={t('Location')}>
            <p className="description">{t('Leave it empty while the place is not known. The site says “Location soon” and shows the day it will be announced.')}</p>
            <div className="flxs-grid">
              <label className="flxs-field">
                <span>{t('Name of the place')}</span>
                <input {...text('locationName', t('e.g. %s', t('City Forest')))} />
              </label>
              <div className="flxs-field">
                <span>{t('Announcement day of the location')}</span>
                <DatePicker value={form.locationAnnounce} quick={false} aria-label={t('Announcement day of the location')} onChange={(v) => set({ locationAnnounce: v })} />
                <small className="flxs-muted">{t('10 days before the event when empty.')}</small>
              </div>
            </div>
            <label className="flxs-field">
              <span>{t('Address or directions')}</span>
              <textarea rows={2} {...area('locationAddress', t('Street, district; meeting point, parking, …'))} />
            </label>
            <label className="flxs-field">
              <span>{t('Map link or coordinates')}</span>
              <input {...text('locationMap', t('Google Maps link or 41.1612, 28.9271'))} />
              {errors.locationMap ? <FieldError>{errors.locationMap}</FieldError> : null}
            </label>
            {e ? <LocationLink t={t} e={e} /> : null}
          </Card>
        </div>
        <div>
          <Card title={t('Saplings')}>
            <label className="flxs-field">
              <span>
                {t('Target')} <small>{t('(optional)')}</small>
              </span>
              <input {...number('target', t('e.g. %s', 2000))} />
            </label>
            <label className="flxs-field">
              <span>
                {t('Extra saplings')} <small>{t('(donations without a certificate)')}</small>
              </span>
              <input {...number('baseCount', '0')} />
              <small className="flxs-muted">{e ? t('Number shown on the site = saplings of the certificates (%s) + this number.', num(e.certificateSaplings)) : t('Number shown on the site = saplings of the certificates + this number.')}</small>
            </label>
          </Card>
          <Card title={t('Page on the site')}>
            {hasPages ? (
              <>
                <label className="flxs-field">
                  <span>{t('Event page')}</span>
                  <select value={form.pageId} onChange={(ev) => set({ pageId: Number(ev.target.value) })}>
                    <option value={0}>{t('— Not linked —')}</option>
                    {data.flxCertificateEventPages.map((p) => (
                      <option key={p.databaseId} value={p.databaseId}>
                        {p.title}
                        {p.status ? ` (${p.status})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {!form.pageId ? (
                  <label className="flxs-check">
                    <input type="checkbox" checked={form.createPage} onChange={(ev) => set({ createPage: ev.target.checked })} /> {t('Create an event page on the site if none is linked (a page with the same name is linked instead)')}
                  </label>
                ) : null}
                {e?.pageId && form.pageId === e.pageId ? (
                  <p>
                    {e.pageEditUrl ? (
                      <a className="button" href={e.pageEditUrl}>
                        {t('Edit the page content')}
                      </a>
                    ) : null}{' '}
                    <a className="button" href={e.pageUrl} target="_blank" rel="noopener">
                      {t('Open the page')}
                    </a>
                  </p>
                ) : null}
                <p className="description">{t('The sapling counter, target, date and location are added to the top of the page automatically. Write the long text and add photos in the page editor.')}</p>
              </>
            ) : (
              <p className="description">
                <Rich text={t('The theme has no “Events” content type. Use the shortcode `[flxs_etkinlikler]` for the event cards and `[flxs_etkinlik id="%s"]` for the panel.', e?.databaseId ?? 0)} />
              </p>
            )}
          </Card>
          <Card title={t('Internal note')}>
            <label className="flxs-field">
              <span>
                {t('Note')} <small>{t('(not shown on the site)')}</small>
              </span>
              <textarea rows={2} {...area('note', t('Partners, person in charge, …'))} />
            </label>
            {!e && withoutEvent ? (
              <label className="flxs-check">
                <input type="checkbox" checked={form.adopt} onChange={(ev) => set({ adopt: ev.target.checked })} /> {t('Add the certificates without an event (%s) to this event', num(withoutEvent))}
              </label>
            ) : null}
            <p>
              <button type="submit" className="button button-primary button-large" disabled={save.isPending}>
                {save.isPending ? t('Saving…') : e ? t('Save') : t('Create the event')}
              </button>
            </p>
          </Card>
        </div>
      </div>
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

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flxs-card">
      <h2 className="flxs-card__title">{title}</h2>
      {children}
    </section>
  );
}

function FieldError({ children }: { children: string }) {
  return (
    <small className="flxs-field__error" role="alert">
      {children}
    </small>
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
      <div>
        <strong>{t('Location link for QR codes')}</strong>
        <p className="description">
          {t('Put this link (or the QR) on posters and covers instead of the map link. Visitors land on your site first, the visit is counted, then they are sent to the map. You can change the map later without reprinting.')}
        </p>
        <p>
          <code>{e.locationUrl}</code>
        </p>
        <p className="flxs-muted">
          {t('Opened %1$s times via QR, %2$s times from the site.', num(e.locationHitsQr), num(e.locationHitsSite))}
          {e.locationReady ? '' : ' ' + t('No map yet: the link opens the event page until a location is entered.')}
        </p>
      </div>
    </div>
  );
}
