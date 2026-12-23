// CRM › one contact: summary, timeline with notes, details (view + edit), tags, sources; and the new-contact form.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ChartLine, Check as CheckIcon, CircleAlert, Clock, Coins, Heart, Link2, Mail, MessageCircle, Pencil, Phone, Tag, TrendingUp, User, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxCrmContact,
  FlxCrmContactCreate,
  FlxCrmContactDelete,
  FlxCrmContactUpdate,
  FlxCrmEventAdd,
  FlxCrmEventDelete,
  FlxCrmTagAdd,
  FlxCrmTagRemove,
  FlxCrmTimeline,
} from '@fluxwp/graphql/operations';
import type { FlxContactNoteType, FlxCrmContactCardFragment, FlxCrmEventFragment, FlxCrmTimelineQuery } from '@fluxwp/graphql/types';
import { Avatar, Check, Loading } from '@fluxwp/ui';
import { Button, DropdownMenuItem, Field, Input, Segmented, SelectField, SelectOption, Stat, StatGroup, Textarea } from '@fluxwp/ui/reui';
import { ConfirmDialog, EmptyBox, FormSheet, Note, RowMenu, Section, StatusBadge } from '../parts';
import { ColorBadge, EventIcon, Head, ItemList, Money, RoleBadges, errText, href, siteTimeZone, useCrm } from './ui';
import { PersonSections } from './Sections';

type Card_ = FlxCrmContactCardFragment;
const NOTE_TYPES: Record<string, FlxContactNoteType> = { note: 'NOTE', call: 'CALL', meeting: 'MEETING', email_sent: 'EMAIL_SENT' };

interface Form {
  name: string;
  email: string;
  phone: string;
  company: string;
  city: string;
  roles: string[];
  consent: { email: boolean; sms: boolean; whatsapp: boolean; ads: boolean };
  ownerId: string;
  note: string;
  tags: string;
}
const blank: Form = { name: '', email: '', phone: '', company: '', city: '', roles: [], consent: { email: false, sms: false, whatsapp: false, ads: false }, ownerId: '0', note: '', tags: '' };
const formOf = (c: Card_): Form => ({
  name: c.rawName,
  email: c.email ?? '',
  phone: c.phone ? '+' + c.phone.e164.replace(/\D/g, '') : '',
  company: c.company ?? '',
  city: c.city ?? '',
  roles: [...(c.roles ?? [])],
  consent: { email: false, sms: false, whatsapp: false, ads: false, ...c.consent },
  ownerId: String(c.ownerId ?? 0),
  note: c.note ?? '',
  tags: '',
});

function Fields({ f, set, withTags }: { f: Form; set: (f: Form) => void; withTags?: boolean }) {
  const { t, shell } = useCrm();
  const m = shell.flxCrmMeta;
  const up = (patch: Partial<Form>) => set({ ...f, ...patch });
  return (
    <>
      <div className="flxpt-fields">
        <Field label={t('Full name')} className="is-wide">
          <Input type="text" value={f.name} autoComplete="off" onChange={(e) => up({ name: e.currentTarget.value })} />
        </Field>
        <Field label={t('E-mail')}>
          <Input type="email" value={f.email} autoComplete="off" onChange={(e) => up({ email: e.currentTarget.value })} />
        </Field>
        <Field label={t('Phone')}>
          <Input type="tel" value={f.phone} placeholder="+90 5xx xxx xx xx" autoComplete="off" onChange={(e) => up({ phone: e.currentTarget.value })} />
        </Field>
        <Field label={t('Organisation')}>
          <Input type="text" value={f.company} onChange={(e) => up({ company: e.currentTarget.value })} />
        </Field>
        <Field label={t('City')}>
          <Input type="text" value={f.city} onChange={(e) => up({ city: e.currentTarget.value })} />
        </Field>
      </div>
      <Field group label={t('Roles')}>
        <div className="flxcrm-checks">
          {m.roles
            .filter((r) => !r.hidden || f.roles.includes(r.key))
            .map((r) => (
              <Check key={r.key} checked={f.roles.includes(r.key)} onChange={(on) => up({ roles: on ? [...f.roles, r.key] : f.roles.filter((x) => x !== r.key) })}>
                <ColorBadge color={r.color}>{r.label}</ColorBadge>
              </Check>
            ))}
        </div>
      </Field>
      <Field group label={t('Contact consents')}>
        <div className="flxcrm-checks">
          {m.consents.map((c) => {
            const k = c.key as keyof Form['consent'];
            return (
              <Check key={c.key} checked={f.consent[k] ?? false} onChange={(on) => up({ consent: { ...f.consent, [k]: on } })}>
                {c.label}
              </Check>
            );
          })}
        </div>
      </Field>
      <Field label={t('Owner')}>
        <SelectField value={f.ownerId} onValueChange={(next) => up({ ownerId: next })}>
          <SelectOption value="0">{t('— none —')}</SelectOption>
          {m.owners.map((o) => (
            <SelectOption key={o.databaseId} value={o.databaseId}>
              {o.name}
            </SelectOption>
          ))}
        </SelectField>
      </Field>
      <Field label={t('Short note')}>
        <Textarea rows={3} value={f.note} onChange={(e) => up({ note: e.currentTarget.value })} />
      </Field>
      {withTags && (
        <Field label={t('Tags')}>
          <Input type="text" value={f.tags} placeholder={t('separate with commas')} onChange={(e) => up({ tags: e.currentTarget.value })} />
        </Field>
      )}
    </>
  );
}

export function ContactNew({ go }: { go: (to: string) => void }) {
  const crm = useCrm();
  const { t } = crm;
  const [f, setF] = useState<Form>(blank);
  const create = useFlxMutation(FlxCrmContactCreate);
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  if (!crm.can) return <Note kind="bad">{t('You are not allowed to do this.')}</Note>;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const r = (await create.mutateAsync({
        input: {
          name: f.name,
          email: f.email,
          phone: f.phone,
          company: f.company,
          city: f.city,
          roles: f.roles,
          consent: f.consent,
          ownerId: Number(f.ownerId) || null,
          note: f.note,
          tags: f.tags.split(',').map((x) => x.trim()).filter(Boolean),
        },
      })).flxContactCreate;
      if (!r || !r.contact) throw new Error(errText(r?.errors));
      void qc.invalidateQueries({ queryKey: [scope, 'gql'] });
      crm.reloadShell();
      crm.tell('ok', r.existed ? t('A contact with this e-mail or phone already exists; their card is open.') : t('Contact added.'));
      go('contact/' + r.contact.databaseId);
    } catch (err) {
      crm.fail(err);
    }
  };
  return (
    <>
      <Head title={t('New contact')} lead={t('An e-mail or a phone number is enough. If a contact with the same e-mail or phone exists, their card opens.')} back={{ to: 'contacts', label: t('Contacts') }} />
      <form className="flxcrm-narrow" onSubmit={(e) => void submit(e)}>
        <Section>
          <Fields f={f} set={setF} withTags />
          <div className="flxpt-row">
            <Button type="submit" disabled={create.isPending}>
              {t('Add contact')}
            </Button>
            <Button asChild variant="outline">
              <a href={href('contacts')}>{t('Cancel')}</a>
            </Button>
          </div>
        </Section>
      </form>
    </>
  );
}

/** Timeline pages: first page on load / filter change, then "load more". */
function useTimeline(id: string, filter: string) {
  const { client } = useGraphQL();
  const [events, setEvents] = useState<FlxCrmEventFragment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const load = useCallback(
    async (after: string | null, replace: boolean) => {
      setLoading(true);
      try {
        const r: FlxCrmTimelineQuery = await client.request(FlxCrmTimeline, { id, filter: filter || null, first: 20, after });
        const tl = r.flxContact?.timeline;
        setEvents((old) => (replace ? (tl?.nodes ?? []) : [...old, ...(tl?.nodes ?? [])]));
        setCursor(tl?.pageInfo.endCursor ?? null);
        setMore(tl?.pageInfo.hasNextPage ?? false);
      } finally {
        setLoading(false);
      }
    },
    [client, id, filter],
  );
  useEffect(() => {
    void load(null, true);
  }, [load, tick]);
  return { events, more, loading, loadMore: () => void load(cursor, false), reload: () => setTick((n) => n + 1) };
}

export function ContactCard({ id, go }: { id: string; go: (to: string) => void }) {
  const crm = useCrm();
  const { t, num, percent, can, shell } = crm;
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const q = useFlxQuery(FlxCrmContact, { id });
  const [filter, setFilter] = useState('');
  const tl = useTimeline(id, filter);
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState('');
  const [f, setF] = useState<Form>(blank);
  const [note, setNote] = useState('');
  const [noteType, setNoteType] = useState<FlxContactNoteType>('NOTE');
  const [tag, setTag] = useState('');
  const [confirm, setConfirm] = useState<'' | 'contact' | number>('');
  const update = useFlxMutation(FlxCrmContactUpdate);
  const del = useFlxMutation(FlxCrmContactDelete);
  const addEvent = useFlxMutation(FlxCrmEventAdd);
  const delEvent = useFlxMutation(FlxCrmEventDelete);
  const addTag = useFlxMutation(FlxCrmTagAdd);
  const rmTag = useFlxMutation(FlxCrmTagRemove);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCrmContact) });
    crm.reloadShell();
  };

  if (q.isLoading) return <Loading />;
  const c = q.data?.flxContact;
  if (!c) {
    return (
      <>
        <Head title={t('Contact not found')} back={{ to: 'contacts', label: t('Contacts') }} />
        <p>
          <a href={href('contacts')}>{t('Back to contacts')}</a>
        </p>
      </>
    );
  }
  const paid = (c.paidDays ?? 0) > 0;
  const manual = shell.flxCrmMeta.eventTypes.filter((e) => e.manual);
  const wa = c.phone ? c.phone.e164.replace(/\D/g, '') : '';

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!can || update.isPending) return;
    setEditError('');
    try {
      const r = (await update.mutateAsync({ input: { id: c.id, name: f.name, email: f.email, phone: f.phone, company: f.company, city: f.city, roles: f.roles, consent: f.consent, ownerId: Number(f.ownerId) || 0, note: f.note } })).flxContactUpdate;
      if (!r?.contact) throw new Error(errText(r?.errors));
      qc.setQueryData(flxQueryKey(scope, FlxCrmContact, { id }), { flxContact: r.contact });
      setEditing(false);
      crm.tell('ok', t('Saved.'));
      refresh();
      tl.reload();
    } catch (err) {
      setEditError(err instanceof Error && err.message ? err.message : t('The action could not be completed.'));
    }
  };
  const addNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    try {
      const r = (await addEvent.mutateAsync({ input: { contactId: c.id, text: note, type: noteType } })).flxContactEventAdd;
      if (!r?.event) throw new Error(errText(r?.errors));
      setNote('');
      tl.reload();
      refresh();
    } catch (err) {
      crm.fail(err);
    }
  };
  const addTags = async (e: FormEvent) => {
    e.preventDefault();
    try {
      for (const name of tag.split(',').map((x) => x.trim()).filter(Boolean)) {
        const r = (await addTag.mutateAsync({ input: { contactId: c.id, name } })).flxContactTagAdd;
        if (!r?.contact) throw new Error(errText(r?.errors));
      }
      setTag('');
      refresh();
    } catch (err) {
      crm.fail(err);
    }
  };
  const removeTag = async (tagId: number) => {
    try {
      const r = (await rmTag.mutateAsync({ input: { contactId: c.id, tagId } })).flxContactTagRemove;
      if (!r?.contact) throw new Error(errText(r?.errors));
      refresh();
    } catch (err) {
      crm.fail(err);
    }
  };
  const confirmed = async () => {
    const what = confirm;
    setConfirm('');
    try {
      if (what === 'contact') {
        const r = (await del.mutateAsync({ input: { id: c.id } })).flxContactDelete;
        if (!r || r.errors.length) throw new Error(errText(r?.errors));
        void qc.invalidateQueries({ queryKey: [scope, 'gql'] });
        crm.reloadShell();
        crm.tell('ok', t('Contact deleted.'));
        go('contacts');
      } else if (typeof what === 'number') {
        const r = (await delEvent.mutateAsync({ input: { id: what } })).flxContactEventDelete;
        if (!r || r.errors.length) throw new Error(errText(r?.errors));
        tl.reload();
      }
    } catch (err) {
      crm.fail(err);
    }
  };

  let lastDay = '';
  const tz = siteTimeZone(shell.flxCrmMeta.timezone);
  const none = <span className="flxpt-muted">—</span>;
  const details: [string, ReactNode][] = [
    [t('Full name'), c.rawName || none],
    [t('E-mail'), c.email ? <a href={'mailto:' + c.email}>{c.email}</a> : none],
    [t('Phone'), c.phone ? <a href={'tel:' + c.phone.e164}>{c.phone.display}</a> : none],
    [t('Organisation'), c.company || none],
    [t('City'), c.city || none],
    [t('Roles'), c.roles?.length ? <RoleBadges keys={c.roles} /> : none],
    [
      t('Contact consents'),
      <span key="consents" className="flxcrm-consents">
        {shell.flxCrmMeta.consents.map((x) => {
          const on = c.consent?.[x.key as keyof Form['consent']] ?? false;
          return (
            <span key={x.key} data-on={on || undefined}>
              {on ? <CheckIcon size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
              {x.label}
              <span className="sr-only">{on ? t('allowed') : t('not allowed')}</span>
            </span>
          );
        })}
        {c.consentAt && <small>{t('Last changed: %s', c.consentAt.label)}</small>}
      </span>,
    ],
    [t('Owner'), c.ownerName || none],
    [t('Short note'), c.note?.trim() ? c.note : none],
  ];
  return (
    <>
      <Button asChild variant="outline" size="sm" className="flxcrm-back">
        <a href={href('contacts')}>
          <ArrowLeft aria-hidden="true" className="flxpt-flip" />
          {t('Contacts')}
        </a>
      </Button>
      <Section>
        <div className="flxcrm-hero">
          <Avatar name={c.name} size={60} />
          <div className="flxpt-cell">
            <h2 aria-level={1}>{c.name}</h2>
            <span className="flxpt-row">
              <RoleBadges keys={c.roles ?? []} />
              {c.status === 'ARCHIVED' && <StatusBadge>{t('Archived')}</StatusBadge>}
              {c.segmentLabel && paid && <StatusBadge tone="info">{c.segmentLabel}</StatusBadge>}
            </span>
            <span className="flxcrm-contact">
              {c.email && (
                <a href={'mailto:' + c.email}>
                  <Mail size={14} aria-hidden="true" />
                  {c.email}
                </a>
              )}
              {c.phone && (
                <a href={'tel:' + c.phone.e164}>
                  <Phone size={14} aria-hidden="true" />
                  {c.phone.display}
                </a>
              )}
              {c.company && <span>{c.company}</span>}
              {c.city && <span>{c.city}</span>}
              <span className="flxpt-muted">{t('Since %1$s · %2$s', c.createdAt?.label ?? '—', c.sourceLabel ?? t('Added by hand.'))}</span>
            </span>
          </div>
          <div className="flxpt-row">
            {wa && (
              <Button asChild variant="outline">
                <a href={'https://wa.me/' + wa} target="_blank" rel="noopener">
                  <MessageCircle aria-hidden="true" />
                  {t('WhatsApp')}
                </a>
              </Button>
            )}
            {c.email && can && (
              <Button asChild variant="outline">
                <a href={'mailto:' + c.email}>
                  <Mail aria-hidden="true" />
                  {t('Write an e-mail')}
                </a>
              </Button>
            )}
            <PersonSections sections={c.sections} placement="ACTIONS" />
            {can && (
              <RowMenu label={t('More actions')} name={c.name}>
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirm('contact')}>
                  {t('Delete permanently')}
                </DropdownMenuItem>
              </RowMenu>
            )}
          </div>
        </div>
      </Section>

      <StatGroup className="flxcrm-six">
        <Stat icon={<Coins aria-hidden="true" />} label={t('Total value')} value={paid && c.ltv ? c.ltv.formatted : '—'} note={[c.donations ? t('%s donations', num(c.donations)) : '', c.orders ? t('%s orders', num(c.orders)) : ''].filter(Boolean).join(' · ')} />
        <Stat icon={<Heart aria-hidden="true" />} label={t('First payment')} value={paid && c.firstPaidAt ? new Date(c.firstPaidAt.iso).toLocaleDateString(crm.lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz }) : '—'} />
        <Stat icon={<Clock aria-hidden="true" />} label={t('Last payment')} value={paid && c.lastPaidAt ? c.lastPaidAt.relative : '—'} note={c.avgGapDays ? t('once every %s days on average', num(c.avgGapDays)) : ''} />
        <Stat icon={<CircleAlert aria-hidden="true" />} label={t('Churn risk')} value={paid ? percent(c.churn ?? 0) : '—'} tone={paid && c.atRisk ? 'warning' : 'default'} />
        <Stat icon={<ChartLine aria-hidden="true" />} label={t('RFM')} value={paid && c.rfm && c.rfm.recency ? `${c.rfm.recency} · ${c.rfm.frequency} · ${c.rfm.monetary}` : '—'} note={t('recency · frequency · value (1–5)')} />
        <Stat icon={<TrendingUp aria-hidden="true" />} label={t('Last activity')} value={c.lastActivityAt?.relative ?? '—'} />
      </StatGroup>

      <div className="flxcrm-profile">
        <div className="flxpt-stack">
          <PersonSections sections={c.sections} placement="MAIN_BEFORE" />
          <Section
            title={t('Timeline')}
            icon={Clock}
            actions={<Segmented size="sm" aria-label={t('Timeline')} value={filter} onValueChange={setFilter} options={shell.flxCrmMeta.timelineFilters.map((x) => ({ value: x.key, label: x.label }))} />}
          >
            {can && (
              <form className="flxcrm-composer" onSubmit={(e) => void addNote(e)}>
                <Textarea id="flxcrm-note" aria-label={t('Note')} rows={2} value={note} required placeholder={t('Add a note: talked on the phone, call again about the qurban…')} onChange={(e) => setNote(e.currentTarget.value)} />
                <div className="flxpt-row is-end">
                  <SelectField className="flxcrm-pick" value={noteType} aria-label={t('Type')} onValueChange={(next) => setNoteType(next as FlxContactNoteType)}>
                    {manual.map((m) => (
                      <SelectOption key={m.key} value={NOTE_TYPES[m.key] ?? 'NOTE'}>
                        {m.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                  <Button type="submit" disabled={addEvent.isPending}>
                    {t('Add')}
                  </Button>
                </div>
              </form>
            )}
            {tl.loading && tl.events.length === 0 ? (
              <Loading />
            ) : tl.events.length === 0 ? (
              <EmptyBox icon={Clock} title={t('No events for this filter.')} />
            ) : (
              <ol className="flxcrm-timeline">
                {tl.events.map((e) => {
                  const d = new Date(e.at.iso);
                  const day = d.toLocaleDateString(crm.lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: tz });
                  const head = day !== lastDay;
                  lastDay = day;
                  return (
                    <li key={e.databaseId}>
                      {head && <h3>{day}</h3>}
                      <EventIcon icon={e.icon} type={e.type} />
                      <div className="flxpt-cell">
                        <span className="flxpt-row">
                          <strong>{e.typeLabel}</strong>
                          {e.amount && e.amount.amount > 0 && (
                            <>
                              <Money value={e.amount} strike={!e.paid} />
                              {!e.paid && e.status && <StatusBadge tone="warn">{statusLabel(t, e.status)}</StatusBadge>}
                            </>
                          )}
                          <small className="is-last">
                            <time dateTime={e.at.iso}>{d.toLocaleTimeString(crm.lang, { hour: '2-digit', minute: '2-digit', timeZone: tz })}</time>
                          </small>
                        </span>
                        {e.title && <p>{e.url ? <a href={e.url}>{e.title}</a> : e.title}</p>}
                        {e.body && e.body.trim() !== e.title && e.body.split(/\n+/).map((l, i) => <p key={i}>{l}</p>)}
                        {e.answers.length > 0 && (
                          <details>
                            <summary>{t('Answers')}</summary>
                            <dl className="flxcrm-details">
                              {e.answers.map((a, i) => (
                                <div key={i}>
                                  <dt>{a.question}</dt>
                                  <dd>{a.answer}</dd>
                                </div>
                              ))}
                            </dl>
                          </details>
                        )}
                        {(e.userName || e.deletable) && (
                          <span className="flxpt-row">
                            {e.userName && <small>{e.userName}</small>}
                            {e.deletable && can && (
                              <Button variant="ghost" size="sm" type="button" className="flxcrm-danger" onClick={() => setConfirm(e.databaseId)}>
                                {t('Delete')}
                              </Button>
                            )}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            {tl.more && (
              <div className="flxcrm-center">
                <Button variant="outline" type="button" disabled={tl.loading} onClick={tl.loadMore}>
                  {tl.loading ? t('Loading…') : t('Load more')}
                </Button>
              </div>
            )}
          </Section>
          <PersonSections sections={c.sections} placement="MAIN" />
        </div>

        <aside className="flxpt-stack">
          <Section
            title={t('Details')}
            icon={User}
            actions={
              can && (
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setF(formOf(c));
                    setEditError('');
                    setEditing(true);
                  }}
                >
                  <Pencil aria-hidden="true" />
                  {t('Edit')}
                </Button>
              )
            }
          >
            <dl className="flxcrm-details">
              {details.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section title={t('Tags')} icon={Tag}>
            {(c.tags ?? []).length === 0 ? (
              <p className="flxpt-muted">{t('No tags.')}</p>
            ) : (
              <span className="flxcrm-badges">
                {(c.tags ?? []).map((x) => (
                  <ColorBadge tag key={x.databaseId} color={x.color}>
                    <a href={href('contacts?tag=' + x.databaseId)}>{x.name}</a>
                    {can && (
                      <Button variant="ghost" size="icon-xs" type="button" aria-label={t('Remove the %s tag', x.name)} onClick={() => void removeTag(x.databaseId)}>
                        <X aria-hidden="true" />
                      </Button>
                    )}
                  </ColorBadge>
                ))}
              </span>
            )}
            {can && (
              <form className="flxpt-row is-tight" onSubmit={(e) => void addTags(e)}>
                <Input type="text" list="flxcrm-tag-list" value={tag} placeholder={t('Add tags (comma for several)')} aria-label={t('Add tag')} onChange={(e) => setTag(e.currentTarget.value)} />
                <datalist id="flxcrm-tag-list">
                  {shell.flxTags.map((x) => (
                    <option key={x.databaseId} value={x.name} />
                  ))}
                </datalist>
                <Button type="submit" variant="outline" disabled={addTag.isPending}>
                  {t('Add')}
                </Button>
              </form>
            )}
          </Section>

          <Section title={t('Sources')} icon={Link2}>
            {(c.sources ?? []).length === 0 && !c.userId && <p className="flxpt-muted">{t('Added by hand.')}</p>}
            {(c.sources ?? []).length > 0 && <ItemList items={(c.sources ?? []).map((s, i) => ({ key: i, href: s.url, title: <strong>{s.label}</strong>, sub: s.date }))} />}
            {(c.utmSource || c.utmCampaign) && (
              <p className="flxpt-muted">
                {t('First campaign')}: {[c.utmSource, c.utmCampaign].filter(Boolean).join(' / ')}
              </p>
            )}
          </Section>
          <PersonSections sections={c.sections} placement="SIDE" />
        </aside>
      </div>

      {editing && (
        <FormSheet
          title={t('Edit')}
          text={c.name}
          size="lg"
          busy={update.isPending}
          onClose={() => setEditing(false)}
          footer={
            <>
              <Button variant="outline" type="button" disabled={update.isPending} onClick={() => setEditing(false)}>
                {t('Cancel')}
              </Button>
              <Button type="submit" form="flxcrm-edit" disabled={update.isPending}>
                {t('Save')}
              </Button>
            </>
          }
        >
          <form id="flxcrm-edit" className="flxpt-stack" onSubmit={(e) => void save(e)}>
            <Fields f={f} set={setF} />
          </form>
          {editError && <Note kind="bad">{editError}</Note>}
        </FormSheet>
      )}
      {confirm !== '' && (
        <ConfirmDialog
          title={confirm === 'contact' ? t('Delete contact') : t('Delete entry')}
          text={confirm === 'contact' ? t('Donations and orders stay in their own plugins; only the CRM card is deleted.') : t('This timeline entry will be deleted.')}
          cancel={t('Cancel')}
          action={t('Delete')}
          onConfirm={() => void confirmed()}
          onClose={() => setConfirm('')}
        />
      )}
    </>
  );
}

function statusLabel(t: (s: string) => string, st: string): string {
  const m: Record<string, string> = {
    pending: t('Pending'),
    'on-hold': t('On hold'),
    failed: t('Failed'),
    canceled: t('Cancelled'),
    cancelled: t('Cancelled'),
    refunded: t('Refunded'),
    partially_refunded: t('Partly refunded'),
  };
  return m[st] ?? st;
}

