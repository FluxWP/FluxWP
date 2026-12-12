// Partners (tracking module, ?page=flxb-partners): the list and the Settlement tab (per period what was sent to
// each partner or came in through it, its cost or gift price, what was paid and what is open; the month cards
// and one partner's records), and the partner editor (?id=N, ?tab=edit) with its agreements and payments.
// PHP preloads the page of the address (FLXB_Admin::preload_partners()); the CSV stays a download.
// 2.65.0: Users › Organizations (Orgs, ?page=flxb-orgs) is the same list seen from the people side: kind tabs,
// search, people / lead / accountant columns; the drawer adds the organization's people and short figures.
import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxDonatePartner,
  FlxDonatePartners,
  FlxDonatePartnerSettlement,
  FlxDonationPartnerPaymentAdd,
  FlxDonationPartnerPaymentDelete,
  FlxDonationPartnerPriceAdd,
  FlxDonationPartnerPriceDelete,
  FlxDonationPartnerPriceToggle,
  FlxDonationPartnerReprice,
  FlxDonationPartnerSave,
} from '@fluxwp/graphql/operations';
import type { FlxDonatePartnerQuery, FlxDonatePartnersQuery } from '@fluxwp/graphql/types';
import { Avatar, Check, DatePicker, ListBar, Loading, Modal, Screen, Select, Tabs, type ScreenBack, type SelectOption } from '@fluxwp/ui';
import { Badge, Button, Card, CardDescription, CardHeader, CardTitle, Input, Label, NativeSelect, NativeSelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Phone, phoneOf } from './Add';
import { donationBadgeVariant, Ico, useBackButton, useDonate } from './shared';
import { Failed } from './Subscriptions';

type Tab = 'list' | 'settle';
type Settle = { kind: 'service' | 'source'; period: string; partner: number };
const NONE = '';
const PAGE = 'admin.php?page=flxb-partners';

/** A redirect notice in the start page (notice=ok:<text>) shows once; the address loses flxb_msg. */
export function useStartNotice(query: string) {
  const host = useHost();
  const { told } = useDonate();
  useEffect(() => {
    const n = new URLSearchParams(query).get('notice') ?? '';
    const i = n.indexOf(':');
    if (i > 0) told({ kind: n.slice(0, i) === 'ok' ? 'ok' : 'error', text: n.slice(i + 1) });
    if (host.mode === 'wp' && typeof history !== 'undefined') {
      const u = new URL(location.href);
      if (u.searchParams.has('flxb_msg')) {
        u.searchParams.delete('flxb_msg');
        u.searchParams.delete('flxb_err');
        history.replaceState(history.state, '', u.pathname + u.search);
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

/** start page 'settle?kind=&period=&partner=' → the settlement filter (as PHP preloads it). */
function settleOf(query: string): Settle {
  const q = new URLSearchParams(query);
  return { kind: q.get('kind') === 'source' ? 'source' : 'service', period: q.get('period') ?? '', partner: Number(q.get('partner')) || 0 };
}

export function Partners({ page, query, notice }: { page: 'partners' | 'settle'; query: string; notice: ReactNode }) {
  const host = useHost();
  const { t } = useDonate();
  useStartNotice(query);
  const [tab, setTab] = useState<Tab>(page === 'settle' ? 'settle' : 'list');
  const [settle, setSettle] = useState<Settle>(() => settleOf(page === 'settle' ? query : ''));
  // The partner drawer: null closed, 0 a new partner, N that partner (the list stays behind it).
  const [open, setOpen] = useState<number | null>(null);
  const list = useFlxQuery(FlxDonatePartners, {}, { enabled: tab === 'list' });
  const label = list.data?.flxDonationPartners.partnerLabel ?? '';

  // The address follows the tab and the settlement filter (classic arguments: tab, kind, month / from+to, partner).
  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-partners') return;
    const next = new URLSearchParams({ page: 'flxb-partners' });
    if (tab === 'settle') {
      next.set('tab', 'settle');
      next.set('kind', settle.kind);
      const m = settle.period.match(/^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/);
      if (m) {
        next.set('from', m[1] ?? '');
        next.set('to', m[2] ?? '');
      } else if (settle.period) next.set('month', settle.period);
      if (settle.partner) next.set('partner', String(settle.partner));
    }
    const s = '?' + next.toString();
    if (u.search !== s) history.replaceState(history.state, '', u.pathname + s);
  }, [tab, settle, host.mode]);

  const canManage = list.data?.flxDonationPartners.canManage ?? false;
  return (
    <Screen<Tab>
      className="flxdn"
      width="wide"
      icon={host.appIcon}
      title={t('Partners')}
      subtitle={label ? t('Who brings gifts in and who carries the work out (%s), their agreed prices and payments.', label) : undefined}
      actions={
        canManage ? (
          <Button type="button" onClick={() => setOpen(0)}>
            <Ico name="plus" size={15} /> {t('New partner')}
          </Button>
        ) : null
      }
      notice={open === null ? notice : null}
      tabs={[
        { id: 'list', label: t('Partners') },
        { id: 'settle', label: t('Settlement') },
      ]}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'settle' ? <Settlement value={settle} onChange={setSettle} /> : list.data ? <List data={list.data.flxDonationPartners} onOpen={setOpen} /> : list.isError ? <Failed retry={() => void list.refetch()} /> : <Loading />}
      {open !== null ? (
        <PartnerDrawer
          id={open}
          notice={notice}
          onOpen={setOpen}
          onClose={() => setOpen(null)}
          onSettle={(pid) => {
            setSettle({ kind: 'service', period: NONE, partner: pid });
            setTab('settle');
            setOpen(null);
          }}
        />
      ) : null}
    </Screen>
  );
}

function List({ data, onOpen }: { data: FlxDonatePartnersQuery['flxDonationPartners']; onOpen: (id: number) => void }) {
  const { t } = useDonate();
  if (!data.items.length) {
    return (
      <Card className="flxdn-panel">
        <div className="flxdn-emptystate">
          <Ico name="users" size={32} />
          <h2>{t('No partners yet')}</h2>
          <p>{t('Add the places or organisations that carry the work out, and the offices that bring gifts in.')}</p>
        </div>
      </Card>
    );
  }
  return (
    <Card className="flxdn-panel">
      <div className="flxdn-tablewrap">
        <Table className="flxdn-table">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t('Name')}</TableHead>
              <TableHead scope="col">{t('Role')}</TableHead>
              <TableHead scope="col">{t('Donation types')}</TableHead>
              <TableHead scope="col">{t('Agreement')}</TableHead>
              <TableHead scope="col">{t('Contact')}</TableHead>
              <TableHead scope="col">{t('Status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((p) => (
              <TableRow
                key={p.databaseId}
                className="flxdn-row-click"
                tabIndex={0}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a,button')) return;
                  onOpen(p.databaseId);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(p.databaseId);
                }}
              >
                <TableCell className="flxdn-col-main">
                  <Button variant="link" size="sm" type="button" className="flxdn-linkbtn" onClick={() => onOpen(p.databaseId)}>
                    {p.name}
                  </Button>
                  {p.group ? <span className="flxdn-sub2">{p.group}</span> : null}
                </TableCell>
                <TableCell data-label={t('Role')}>
                  <span>{p.roles}</span>
                </TableCell>
                <TableCell data-label={t('Donation types')}>
                  <span>{p.types}</span>
                </TableCell>
                <TableCell data-label={t('Agreement')}>
                  <span>{p.agreement}</span>
                </TableCell>
                <TableCell data-label={t('Contact')}>
                  <span>{p.contact}</span>
                </TableCell>
                <TableCell data-label={t('Status')}>
                  <span>{p.active ? <Badge variant="success-light" radius="full">{t('Active')}</Badge> : <Badge variant="secondary" radius="full">{t('Passive')}</Badge>}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

function Settlement({ value, onChange }: { value: Settle; onChange: (s: Settle) => void }) {
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const vars = { kind: value.kind.toUpperCase(), period: value.period, partnerId: value.partner };
  const q = useFlxQuery(FlxDonatePartnerSettlement, vars, { placeholderData: keepPreviousData });
  const s = q.data?.flxDonationPartnerSettlement;
  const [from, setFrom] = useState(NONE);
  const [to, setTo] = useState(NONE);
  const [pid, setPid] = useState(String(value.partner || ''));
  useEffect(() => {
    if (s) {
      setFrom(s.from);
      setTo(s.to);
    }
  }, [s?.from, s?.to]); // eslint-disable-line react-hooks/exhaustive-deps

  const reprice = useFlxMutation(FlxDonationPartnerReprice, {
    onSuccess: (r) => {
      const err = r.flxDonationPartnerReprice?.errors?.[0]?.message;
      told(err ? { kind: 'error', text: err } : { kind: 'ok', text: r.flxDonationPartnerReprice?.message || t('Saved.') });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonatePartnerSettlement) });
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });

  if (!s) return q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />;
  const service = value.kind === 'service';
  const show = (e: FormEvent) => {
    e.preventDefault();
    const day = /^\d{4}-\d{2}-\d{2}$/;
    onChange({ ...value, period: day.test(from) && day.test(to) ? from + '..' + to : value.period, partner: Number(pid) || 0 });
  };
  const kinds: { k: Settle['kind']; l: string }[] = [
    { k: 'service', l: t('%s (cost)', s.partnerLabel) },
    { k: 'source', l: t('Brought in (gift price)') },
  ];
  return (
    <div className={q.isFetching ? 'is-busy' : undefined}>
      <div className="flxdn-seg">
        {kinds.map((x) => (
          <Button variant="ghost" size="sm" key={x.k} type="button" className={x.k === value.kind ? 'is-on' : undefined} onClick={() => onChange({ kind: x.k, period: /^\d{4}-\d{2}$/.test(value.period) ? value.period : NONE, partner: 0 })}>
            {x.l}
          </Button>
        ))}
      </div>
      <div className="flxdn-months">
        {s.months.map((m) => (
          <Button variant="ghost" size="sm" key={m.key} type="button" className={'flxdn-month' + (m.key === s.period ? ' is-on' : '')} onClick={() => onChange({ ...value, period: m.key })}>
            <b>{m.label}</b>
            <span>{m.count}</span>
            <small>{m.sum}</small>
          </Button>
        ))}
      </div>
      <form className="flxdn-filters" onSubmit={show}>
        <Label>
          {t('From')} <DatePicker value={from} onChange={setFrom} aria-label={t('From')} />
        </Label>
        <Label>
          {t('To')} <DatePicker value={to} onChange={setTo} aria-label={t('To')} />
        </Label>
        <Label>
          <NativeSelect value={pid} onChange={(e) => setPid(e.target.value)} aria-label={t('Partner')}>
            <NativeSelectOption value="">{t('All partners')}</NativeSelectOption>
            {s.partners.map((p) => (
              <NativeSelectOption key={p.value} value={p.value}>
                {p.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Label>
        <div className="flxdn-filters__end">
          <Button type="submit">
            {t('Show')}
          </Button>{' '}
          <Button variant="outline" asChild>
            <a href={s.csvUrl}><Ico name="download" /> {t('CSV')}</a>
          </Button>
        </div>
      </form>
      <Card className="flxdn-panel">
        {!s.rows.length ? (
          <div className="flxdn-emptystate">
            <h2>{t('Nothing in this period')}</h2>
          </div>
        ) : (
          <div className="flxdn-tablewrap">
            <Table className="flxdn-table">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('Partner')}</TableHead>
                  <TableHead scope="col" className="num">
                    {t('Records')}
                  </TableHead>
                  <TableHead scope="col" className="num">
                    {service ? t('Cost') : t('Gift price')}
                  </TableHead>
                  <TableHead scope="col" className="num">
                    {service ? t('Paid') : t('Received')}
                  </TableHead>
                  <TableHead scope="col" className="num">
                    {t('Open')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.rows.map((r) => (
                  <TableRow key={r.partnerId}>
                    <TableCell className="flxdn-col-main">
                      <Button variant="link" size="sm" type="button" className="flxdn-linkbtn" onClick={() => onChange({ ...value, period: s.period, partner: r.partnerId })}>
                        {r.name}
                      </Button>
                      {r.note ? <span className="flxdn-sub2">{r.note}</span> : null}
                      {r.uncosted ? <span className="flxdn-sub2">{r.uncosted}</span> : null}
                    </TableCell>
                    <TableCell className="num" data-label={t('Records')}>
                      {r.count}
                    </TableCell>
                    <TableCell className="num" data-label={service ? t('Cost') : t('Gift price')}>
                      {r.sum}
                    </TableCell>
                    <TableCell className="num" data-label={service ? t('Paid') : t('Received')}>
                      {r.moved}
                    </TableCell>
                    <TableCell className="num" data-label={t('Open')}>
                      <b>{r.open}</b>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
      {s.detail && s.detail.items.length ? (
        <Card className="flxdn-card flxdn-card--gap">
          <CardHeader className="flxdn-card__head">
            <CardTitle role="heading" aria-level={2} className="flxdn-card__title">{s.detail.name}</CardTitle>
            {s.detail.canReprice ? (
              <Button variant="outline" size="sm" type="button" disabled={reprice.isPending} onClick={() => reprice.mutate({ input: { partnerId: value.partner, period: s.period } })}>
                {t('Re-read prices from the agreements')}
              </Button>
            ) : null}
          </CardHeader>
          <div className="flxdn-tablewrap">
            <Table className="flxdn-table flxdn-table--compact">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('Date')}</TableHead>
                  <TableHead scope="col">{t('Code')}</TableHead>
                  <TableHead scope="col">{t('On behalf of')}</TableHead>
                  <TableHead scope="col">{t('Option')}</TableHead>
                  <TableHead scope="col">{t('Status')}</TableHead>
                  <TableHead scope="col" className="num">
                    {t('Price')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.detail.items.map((x, i) => (
                  <TableRow key={x.code + i}>
                    <TableCell data-label={t('Date')}>{x.date}</TableCell>
                    <TableCell data-label={t('Code')}>
                      <a className="flxdn-mono" href={x.trackUrl}>
                        {x.code}
                      </a>
                    </TableCell>
                    <TableCell data-label={t('On behalf of')}>{x.beneficiary}</TableCell>
                    <TableCell data-label={t('Option')}>{x.option}</TableCell>
                    <TableCell data-label={t('Status')}>
                      <Badge variant={donationBadgeVariant(x.tone)} radius="full">{x.status}</Badge>
                    </TableCell>
                    <TableCell className="num" data-label={t('Price')}>
                      {x.price}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

type P = NonNullable<FlxDonatePartnerQuery['flxDonationPartner']>;

export function Partner({ id, query, notice }: { id: number; query: string; notice: ReactNode }) {
  const host = useHost();
  const { t } = useDonate();
  useStartNotice(query);
  const q = useFlxQuery(FlxDonatePartner, { id });
  const p = q.data?.flxDonationPartner;
  const back = useBackButton(PAGE, t('Partners'));
  if (!q.data) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={id ? t('Partners') : t('New partner')} notice={notice}>
        {q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  if (!p) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Partner not found.')} notice={notice} backButton={back}>
        {null}
      </Screen>
    );
  }
  return <Editor key={p.databaseId} p={p} back={back} notice={notice} />;
}

function Editor({ p, back, notice, drawer, onSettle, asOrg }: { p: P; back?: ScreenBack | undefined; notice: ReactNode; drawer?: { onSaved: (id: number) => void }; onSettle?: (id: number) => void; asOrg?: boolean }) {
  const host = useHost();
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const can = p.canManage;
  const formRef = useRef<HTMLFormElement>(null);
  const [v, setV] = useState({
    name: p.name,
    pkey: p.pkey,
    group: p.group,
    // 2.65.0: a new one from Users › Organizations is an organization (brings gifts in), not a service place.
    isService: asOrg && !p.databaseId ? false : p.isService,
    isSource: asOrg && !p.databaseId ? true : p.isSource,
    typeIds: p.typeIds,
    contactName: p.contactName,
    phone: p.phone,
    email: p.email,
    currency: p.currency,
    active: p.active,
    note: p.note,
    lead: p.lead,
    accounting: p.accounting,
  });
  const set = <K extends keyof typeof v>(k: K, x: (typeof v)[K]) => setV((d) => ({ ...d, [k]: x }));
  const [pay, setPay] = useState({ received: false, date: p.today, amount: NONE, currency: p.currency, note: NONE });
  const [agr, setAgr] = useState({ typeOption: '0|', validFrom: p.today, price: NONE, currency: p.currency, note: NONE, side: p.isSource && !p.isService ? 'SOURCE' : 'SERVICE', rule: 'FIXED' as 'NONE' | 'COST' | 'FIXED' });
  const agrSource = agr.side === 'SOURCE';
  const agrFixed = !agrSource || agr.rule !== 'NONE';
  const agrDiff = agrSource && agr.rule === 'COST';
  const staffChoices: SelectOption[] = [{ value: '0', label: t('Nobody') }, ...p.staff];
  const [ask, setAsk] = useState<{ kind: 'price' | 'payment'; id: number } | null>(null);

  const fail = (e: Error) => told({ kind: 'error', text: e.message || t('The action could not be completed.') });
  const reload = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonatePartner) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonatePartners) });
  };
  /** A mutation result: the first error, or the message and a refetch; true when it went through. */
  const done = (res: { message?: string | null; errors?: { message: string }[] | null } | null | undefined): boolean => {
    const err = res?.errors?.[0]?.message;
    if (err || !res?.message) {
      told({ kind: 'error', text: err || t('The action could not be completed.') });
      return false;
    }
    told({ kind: 'ok', text: res.message });
    reload();
    return true;
  };

  const save = useFlxMutation(FlxDonationPartnerSave, {
    onSuccess: (r) => {
      const res = r.flxDonationPartnerSave;
      if (!p.databaseId && res?.databaseId && !res.errors?.length) {
        if (drawer) {
          told({ kind: 'ok', text: res.message || t('Saved.') });
          reload();
          drawer.onSaved(res.databaseId);
          return;
        }
        if (host.mode === 'wp' && typeof location !== 'undefined') location.assign(PAGE + '&id=' + res.databaseId + '&flxb_msg=saved');
        else host.openUrl(PAGE + '&id=' + res.databaseId);
        return;
      }
      done(res);
    },
    onError: fail,
  });
  const priceAdd = useFlxMutation(FlxDonationPartnerPriceAdd, {
    onSuccess: (r) => {
      if (done(r.flxDonationPartnerPriceAdd)) setAgr((a) => ({ ...a, price: NONE, note: NONE }));
    },
    onError: fail,
  });
  const priceToggle = useFlxMutation(FlxDonationPartnerPriceToggle, { onSuccess: (r) => void done(r.flxDonationPartnerPriceToggle), onError: fail });
  const priceDelete = useFlxMutation(FlxDonationPartnerPriceDelete, {
    onSuccess: (r) => {
      setAsk(null);
      done(r.flxDonationPartnerPriceDelete);
    },
    onError: fail,
  });
  const payAdd = useFlxMutation(FlxDonationPartnerPaymentAdd, {
    onSuccess: (r) => {
      if (done(r.flxDonationPartnerPaymentAdd)) setPay((a) => ({ ...a, amount: NONE, note: NONE }));
    },
    onError: fail,
  });
  const payDelete = useFlxMutation(FlxDonationPartnerPaymentDelete, {
    onSuccess: (r) => {
      setAsk(null);
      done(r.flxDonationPartnerPaymentDelete);
    },
    onError: fail,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ input: { id: p.databaseId, ...v, phone: phoneOf(formRef.current, 'partner') } });
  };
  const toggleType = (tid: number, on: boolean) => set('typeIds', on ? [...v.typeIds, tid] : v.typeIds.filter((x) => x !== tid));
  const curSelect = (id: string, value: string, onChange: (c: string) => void) => (
    <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {(p.currencies.includes(value) ? p.currencies : [...p.currencies, value]).map((c) => (
        <NativeSelectOption key={c} value={c}>
          {c}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
  const busyDel = priceDelete.isPending || payDelete.isPending;
  const typeChoices = groupTypeOptions(p.types, p.typeOptions, t('All options'));

  const summary = p.databaseId ? (
    <div className="flxdn-psum">
      <div className="flxdn-psum__chips">
        {p.isService ? <Badge variant="success-light" radius="full">{t('Carries the work out (%s)', p.partnerLabel)}</Badge> : null}
        {p.isSource ? <Badge variant="success-light" radius="full">{t('Brings gifts in (office, organization)')}</Badge> : null}
        {p.active ? <Badge variant="success-light" radius="full">{t('Active')}</Badge> : <Badge variant="secondary" radius="full">{t('Passive')}</Badge>}
        <Badge variant="secondary" radius="full">
          {t('Agreements')}: {p.agreements.length}
        </Badge>
        <Badge variant="secondary" radius="full">
          {t('Payments')}: {p.payments.length}
        </Badge>
      </div>
      {onSettle ? (
        <Button variant="outline" size="sm" type="button" onClick={() => onSettle(p.databaseId)}>
          {t('Settlement')}
        </Button>
      ) : null}
      {p.stats.length ? (
        <dl className="flxdn-pstats">
          {p.stats.map((x) => (
            <div key={x.label}>
              <dt>{x.label}</dt>
              <dd>{x.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  ) : null;

  const body = (
    <>
      {summary}
      {p.databaseId && (p.isSource || p.members.length) ? <Members p={p} /> : null}
      <div className="flxdn-grid flxdn-grid--1-1">
        <Card className="flxdn-card">
          <CardHeader className="flxdn-card__head">
            <CardTitle role="heading" aria-level={2} className="flxdn-card__title">{asOrg ? t('Organization') : t('Partner')}</CardTitle>
          </CardHeader>
          <form className="flxdn-form flxdn-pform" ref={formRef} onSubmit={submit} autoComplete="off">
            <fieldset disabled={!can} className="flxdn-fieldset flxdn-pform__sections">
              <div className="flxdn-psect">
                <div className="flxdn-fields-2">
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pn">{t('Name')}</Label>
                    <Input id="flxdn-pn" type="text" maxLength={190} required autoFocus={!p.databaseId} value={v.name} onChange={(e) => set('name', e.target.value)} />
                  </div>
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pg">{t('Group')}</Label>
                    <Input id="flxdn-pg" type="text" maxLength={190} value={v.group} onChange={(e) => set('group', e.target.value)} />
                    <p className="flxdn-help">{t('Optional, for reports (e.g. country or region).')}</p>
                  </div>
                </div>
              </div>
              <div className="flxdn-psect">
                <h3 className="flxdn-psect__title">{t('Role')}</h3>
                <div className="flxdn-rolebox">
                  <Check switch checked={v.isService} onChange={(x) => set('isService', x)}>
                    {t('Carries the work out (%s)', p.partnerLabel)}
                  </Check>
                  <Check switch checked={v.isSource} onChange={(x) => set('isSource', x)}>
                    {t('Brings gifts in (office, organization)')}
                  </Check>
                </div>
              </div>
              {v.isSource ? (
                <div className="flxdn-psect">
                  <h3 className="flxdn-psect__title">{t('Responsible people')}</h3>
                  <div className="flxdn-fields-2">
                    <div className="flxdn-field">
                      <Label htmlFor="flxdn-plead">{t('Lead')}</Label>
                      <Select id="flxdn-plead" value={String(v.lead)} onChange={(x) => set('lead', Number(x))} options={staffChoices} />
                    </div>
                    <div className="flxdn-field">
                      <Label htmlFor="flxdn-pacc">{t('Accounting')}</Label>
                      <Select id="flxdn-pacc" value={String(v.accounting)} onChange={(x) => set('accounting', Number(x))} options={staffChoices} />
                    </div>
                  </div>
                </div>
              ) : null}
              <div className="flxdn-psect">
                <h3 className="flxdn-psect__title">{t('Donation types')}</h3>
                <div className="flxdn-checks">
                  {p.types.map((ty) => (
                    <Check key={ty.value} checked={v.typeIds.includes(Number(ty.value))} onChange={(x) => toggleType(Number(ty.value), x)}>
                      {ty.label}
                    </Check>
                  ))}
                </div>
                <p className="flxdn-help">{t('None ticked = all types.')}</p>
              </div>
              <div className="flxdn-psect">
                <h3 className="flxdn-psect__title">{t('Contact')}</h3>
                <div className="flxdn-fields-2">
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pc">{t('Contact person')}</Label>
                    <Input id="flxdn-pc" type="text" maxLength={190} autoComplete="off" value={v.contactName} onChange={(e) => set('contactName', e.target.value)} />
                  </div>
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pp">{t('Phone (WhatsApp)')}</Label>
                    <Phone id="flxdn-pp" k="partner" value={v.phone} label={t('Phone (WhatsApp)')} />
                  </div>
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pe">{t('E-mail')}</Label>
                    <Input id="flxdn-pe" type="email" maxLength={190} autoComplete="off" value={v.email} onChange={(e) => set('email', e.target.value)} />
                  </div>
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pcur">{t('Currency')}</Label>
                    {curSelect('flxdn-pcur', v.currency, (c) => set('currency', c))}
                  </div>
                </div>
              </div>
              <div className="flxdn-psect">
                <h3 className="flxdn-psect__title">{t('Note')}</h3>
                <div className="flxdn-field">
                  <Textarea id="flxdn-pnote" rows={2} aria-label={t('Note')} value={v.note} onChange={(e) => set('note', e.target.value)} />
                </div>
                <div className="flxdn-fields-2 flxdn-fields-2--end">
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pk">{t('Key')}</Label>
                    <Input id="flxdn-pk" type="text" maxLength={64} value={v.pkey} onChange={(e) => set('pkey', e.target.value)} />
                    <p className="flxdn-help">{t('Optional. Presets and imports find the partner by it.')}</p>
                  </div>
                  <div className="flxdn-field flxdn-field--switch">
                    <Check switch checked={v.active} onChange={(x) => set('active', x)}>
                      {t('Active')}
                    </Check>
                  </div>
                </div>
              </div>
            </fieldset>
            {can ? (
              <div className="flxdn-formactions">
                <Button type="submit" disabled={save.isPending}>
                  {t('Save')}
                </Button>
              </div>
            ) : null}
          </form>
        </Card>

        {p.databaseId ? (
          <Card className="flxdn-card">
            <CardHeader className="flxdn-card__head">
              <div>
                <CardTitle role="heading" aria-level={2} className="flxdn-card__title">{t('Payments')}</CardTitle>
                <CardDescription className="flxdn-card__hint">{t('Money paid to the partner, or received from it. The settlement subtracts it.')}</CardDescription>
              </div>
            </CardHeader>
            {p.payments.length ? (
              <div className="flxdn-tablewrap flxdn-tablewrap--mid">
                <Table className="flxdn-table flxdn-table--compact">
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">{t('Date')}</TableHead>
                      <TableHead scope="col">{t('Direction')}</TableHead>
                      <TableHead scope="col" className="num">
                        {t('Amount')}
                      </TableHead>
                      <TableHead scope="col">{t('Note')}</TableHead>
                      <TableHead scope="col">
                        <span className="screen-reader-text">{t('Actions')}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {p.payments.map((py) => (
                      <TableRow key={py.databaseId}>
                        <TableCell data-label={t('Date')}>{py.date}</TableCell>
                        <TableCell data-label={t('Direction')}>{py.direction}</TableCell>
                        <TableCell className="num" data-label={t('Amount')}>
                          {py.amount}
                        </TableCell>
                        <TableCell data-label={t('Note')}>{py.note}</TableCell>
                        <TableCell>
                          {can ? (
                            <Button variant="link" size="sm" type="button" className="flxdn-linkbtn flxdn-linkbtn--danger" onClick={() => setAsk({ kind: 'payment', id: py.databaseId })}>
                              {t('Delete')}
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : null}
            {can ? (
              <form
                className="flxdn-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  payAdd.mutate({ input: { partnerId: p.databaseId, ...pay } });
                }}
              >
                <div className="flxdn-fields-2">
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pay-dir">{t('Direction')}</Label>
                    <NativeSelect id="flxdn-pay-dir" value={pay.received ? 'in' : 'out'} onChange={(e) => setPay({ ...pay, received: e.target.value === 'in' })}>
                      <NativeSelectOption value="out">{t('We paid')}</NativeSelectOption>
                      <NativeSelectOption value="in">{t('We received')}</NativeSelectOption>
                    </NativeSelect>
                  </div>
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pay-date">{t('Date')}</Label>
                    <DatePicker id="flxdn-pay-date" value={pay.date} onChange={(x: string) => setPay({ ...pay, date: x })} />
                  </div>
                </div>
                <div className="flxdn-fields-amount">
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pay-amt">{t('Amount')}</Label>
                    <Input id="flxdn-pay-amt" type="text" inputMode="decimal" required value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
                  </div>
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-pay-cur">{t('Currency')}</Label>
                    {curSelect('flxdn-pay-cur', pay.currency, (c) => setPay({ ...pay, currency: c }))}
                  </div>
                </div>
                <div className="flxdn-field">
                  <Label htmlFor="flxdn-pay-note">{t('Note')}</Label>
                  <Input id="flxdn-pay-note" type="text" maxLength={190} value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
                </div>
                <div className="flxdn-formactions">
                  <Button variant="outline" type="submit" disabled={payAdd.isPending}>
                    {t('Add payment')}
                  </Button>
                </div>
              </form>
            ) : null}
          </Card>
        ) : (
          <div />
        )}
      </div>

      {p.databaseId ? (
        <Card className="flxdn-card flxdn-card--gap">
          <CardHeader className="flxdn-card__head">
            <div>
              <CardTitle role="heading" aria-level={2} className="flxdn-card__title">{t('Agreements')}</CardTitle>
              <CardDescription className="flxdn-card__hint">
                {p.isSource
                  ? t('Dated agreements: what the organization owes us per record (no charge, the service place\'s price or a fixed price) and, for a service place, what the work costs us. A later agreement leaves past months as they were.')
                  : t('Agreed cost per type and option. The price valid on the day an item is sent is kept on the item. A partner whose agreements for a type are all switched off gets no new work for it.')}
              </CardDescription>
            </div>
          </CardHeader>
          {p.agreements.length ? (
            <div className="flxdn-tablewrap flxdn-tablewrap--mid">
              <Table className="flxdn-table flxdn-table--compact">
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{t('Donation type')}</TableHead>
                    <TableHead scope="col">{t('Option')}</TableHead>
                    <TableHead scope="col" className="num">
                      {t('Price')}
                    </TableHead>
                    <TableHead scope="col">{t('Valid from')}</TableHead>
                    <TableHead scope="col">{t('Status')}</TableHead>
                    <TableHead scope="col">{t('Note')}</TableHead>
                    <TableHead scope="col">
                      <span className="screen-reader-text">{t('Actions')}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {p.agreements.map((a) => {
                    const pill = a.active ? <Badge variant="success-light" radius="full">{t('Active')}</Badge> : <Badge variant="secondary" radius="full">{t('Passive')}</Badge>;
                    return (
                      <TableRow key={a.databaseId}>
                        <TableCell data-label={t('Donation type')}>
                          {a.type}
                          {p.isSource ? <span className="flxdn-sub2">{a.side === 'SOURCE' ? t('Organization owes us') : t('Costs us')}</span> : null}
                        </TableCell>
                        <TableCell data-label={t('Option')}>{a.option}</TableCell>
                        <TableCell className="num" data-label={t('Price')}>
                          {a.price}
                        </TableCell>
                        <TableCell data-label={t('Valid from')}>{a.validFrom}</TableCell>
                        <TableCell data-label={t('Status')}>
                          {can ? (
                            <Button variant="link" size="sm" type="button" className="flxdn-linkbtn" disabled={priceToggle.isPending} onClick={() => priceToggle.mutate({ input: { id: a.databaseId } })}>
                              {pill}
                            </Button>
                          ) : (
                            pill
                          )}
                        </TableCell>
                        <TableCell data-label={t('Note')}>{a.note}</TableCell>
                        <TableCell>
                          {can ? (
                            <Button variant="link" size="sm" type="button" className="flxdn-linkbtn flxdn-linkbtn--danger" onClick={() => setAsk({ kind: 'price', id: a.databaseId })}>
                              {t('Delete')}
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : null}
          {can ? (
            <form
              className="flxdn-form"
              onSubmit={(e) => {
                e.preventDefault();
                priceAdd.mutate({ input: { partnerId: p.databaseId, typeOption: agr.typeOption, validFrom: agr.validFrom, price: agrFixed ? agr.price || '0' : '0', currency: agr.currency, note: agr.note, side: agr.side, rule: agrSource ? agr.rule : 'FIXED' } });
              }}
            >
              {p.isSource && p.isService ? (
                <div className="flxdn-field">
                  <Label htmlFor="flxdn-agr-side">{t('Agreement')}</Label>
                  <NativeSelect id="flxdn-agr-side" value={agr.side} onChange={(e) => setAgr({ ...agr, side: e.target.value })}>
                    <NativeSelectOption value="SERVICE">{t('What the work costs us (%s)', p.partnerLabel)}</NativeSelectOption>
                    <NativeSelectOption value="SOURCE">{t('What the organization owes us')}</NativeSelectOption>
                  </NativeSelect>
                </div>
              ) : null}
              {agrSource ? (
                <div className="flxdn-field" role="radiogroup" aria-label={t('Price rule')}>
                  <span className="flxdn-label">{t('Price rule')}</span>
                  <div className="flxdn-rolebox">
                    {(
                      [
                        ['NONE', t('No charge (main organization)'), t('Only the service place\'s cost is written; the organization owes nothing.')],
                        ['FIXED', t('Price per record'), t('Like a service place agreement: the price below per record, by type and option (e.g. we pay 25 $, it owes 30 $).')],
                        ['COST', t('The service place\'s price + difference'), t('The organization owes what the place costs us plus the difference below (25 $ + 5 $ = 30 $; leave 0 for the same price).')],
                      ] as const
                    ).map(([k, label, help]) => (
                      <Check key={k} radio checked={agr.rule === k} onChange={() => setAgr({ ...agr, rule: k })} note={help}>
                        {label}
                      </Check>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="flxdn-fields-2">
                <div className="flxdn-field">
                  <Label htmlFor="flxdn-agr-type">{t('Donation type and option')}</Label>
                  <Select id="flxdn-agr-type" value={agr.typeOption} onChange={(x) => setAgr({ ...agr, typeOption: x })} options={typeChoices} />
                </div>
                <div className="flxdn-field">
                  <Label htmlFor="flxdn-agr-from">{t('Valid from')}</Label>
                  <DatePicker id="flxdn-agr-from" value={agr.validFrom} onChange={(x: string) => setAgr({ ...agr, validFrom: x })} />
                </div>
              </div>
              {agrFixed ? (
                <div className="flxdn-fields-amount">
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-agr-price">{agrDiff ? t('Difference') : t('Price')}</Label>
                    <Input id="flxdn-agr-price" type="text" inputMode="decimal" required={!agrDiff} placeholder={agrDiff ? '0' : undefined} value={agr.price} onChange={(e) => setAgr({ ...agr, price: e.target.value })} />
                  </div>
                  <div className="flxdn-field">
                    <Label htmlFor="flxdn-agr-cur">{t('Currency')}</Label>
                    {curSelect('flxdn-agr-cur', agr.currency, (c) => setAgr({ ...agr, currency: c }))}
                  </div>
                </div>
              ) : null}
              <div className="flxdn-field">
                <Label htmlFor="flxdn-agr-note">{t('Note')}</Label>
                <Input id="flxdn-agr-note" type="text" maxLength={190} value={agr.note} onChange={(e) => setAgr({ ...agr, note: e.target.value })} />
              </div>
              <div className="flxdn-formactions">
                <Button type="submit" disabled={priceAdd.isPending}>
                  {t('Add agreement')}
                </Button>
              </div>
            </form>
          ) : null}
        </Card>
      ) : null}

      {ask ? (
        <Modal title={t('Delete')} onClose={() => !busyDel && setAsk(null)}>
          <p>{ask.kind === 'price' ? t('Delete this agreement? Items already sent keep their price.') : t('Delete this payment?')}</p>
          <div className="flxdn-actions">
            <Button variant="outline" type="button" disabled={busyDel} onClick={() => setAsk(null)}>
              {t('Close')}
            </Button>
            <Button variant="destructive"
              type="button"
              disabled={busyDel}
              onClick={() => (ask.kind === 'price' ? priceDelete.mutate({ input: { id: ask.id } }) : payDelete.mutate({ input: { id: ask.id } }))}
            >
              {t('Delete')}
            </Button>
          </div>
        </Modal>
      ) : null}
    </>
  );

  return drawer ? (
    <>
      {notice}
      {body}
    </>
  ) : (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={p.databaseId ? p.name : t('New partner')} backButton={back} notice={notice}>
      {body}
    </Screen>
  );
}

/** The partner drawer: details, agreements and payments of one partner (or the new partner form) beside the list. */
function PartnerDrawer({ id, notice, onOpen, onClose, onSettle, asOrg }: { id: number; notice: ReactNode; onOpen: (id: number) => void; onClose: () => void; onSettle: (id: number) => void; asOrg?: boolean }) {
  const host = useHost();
  const { t, open } = useDonate();
  const q = useFlxQuery(FlxDonatePartner, { id });
  const p = q.data?.flxDonationPartner;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.overlay')) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const title = id ? p?.name || t('Partners') : asOrg ? t('New organization') : t('New partner');
  const href = PAGE + '&id=' + id;
  return (
    <div
      className={'flxdn flxdn-drawer-back' + (shown ? ' is-open' : '')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flxdn-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header className="flxdn-drawer__head">
          <div className="flxdn-drawer__titles">
            <h2 className="flxdn-drawer__title">
              <span>{title}</span>
            </h2>
            {p?.group ? <p className="flxdn-drawer__sub">{p.group}</p> : null}
          </div>
          <div className="flxdn-drawer__actions">
            {id ? (
              <a
                className="flxdn-drawer__btn"
                href={href}
                target={host.mode === 'wp' ? '_blank' : undefined}
                rel={host.mode === 'wp' ? 'noopener noreferrer' : undefined}
                title={t('Open in new page')}
                aria-label={t('Open in new page')}
                onClick={
                  host.mode === 'wp'
                    ? undefined
                    : (e: MouseEvent<HTMLAnchorElement>) => {
                        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        onClose();
                        open(href);
                      }
                }
              >
                <Ico name="external" size={16} />
              </a>
            ) : null}
            <Button variant="ghost" size="icon" type="button" className="flxdn-drawer__btn" onClick={onClose} title={t('Close')} aria-label={t('Close')}>
              ×
            </Button>
          </div>
        </header>
        <div className="flxdn-drawer__body">
          {!q.data ? q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading /> : !p ? <p className="flxdn-muted">{t('Partner not found.')}</p> : <Editor key={p.databaseId} p={p} notice={notice} drawer={{ onSaved: onOpen }} onSettle={onSettle} asOrg={asOrg} />}
        </div>
      </aside>
    </div>
  );
}

/** "type|option" choices under their donation type ("Küçükbaş Kurban" → Tüm seçenekler, Adak, Şifa …) for the shared Select. */
export function groupTypeOptions(types: { value: string; label: string }[], opts: { value: string; label: string }[], allLabel: string): SelectOption[] {
  const titles = new Map(types.map((x) => [x.value, x.label]));
  return opts.map((o) => {
    const [tid = '0', key = ''] = o.value.split('|');
    const group = tid !== '0' ? titles.get(tid) : undefined;
    if (!group) return o;
    const label = key === '' ? allLabel : o.label.startsWith(group + ' — ') ? o.label.slice(group.length + 3) : o.label;
    return { value: o.value, label, group };
  });
}

/** 2.65.0: the people of an organization (their organization on the Users screen), with lead and accountant marked. */
function Members({ p }: { p: P }) {
  const { t } = useDonate();
  return (
    <Card className="flxdn-card flxdn-members-card">
      <CardHeader className="flxdn-card__head">
        <div>
          <CardTitle role="heading" aria-level={2} className="flxdn-card__title">
            {t('People')} <Badge variant="secondary" radius="full">{p.members.length}</Badge>
          </CardTitle>
          <CardDescription className="flxdn-card__hint">{t('Site users whose organization is this one. The organization of a person is chosen on the Users screen.')}</CardDescription>
        </div>
        {p.usersUrl ? (
          <Button variant="outline" size="sm" asChild>
            <a href={p.usersUrl}>{t('Users')}</a>
          </Button>
        ) : null}
      </CardHeader>
      {!p.members.length ? (
        <p className="flxdn-muted">{t('Nobody is in this organization yet.')}</p>
      ) : (
        <div className="flxdn-tablewrap flxdn-tablewrap--mid">
          <Table className="flxdn-table flxdn-table--compact flxdn-members">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{t('Name')}</TableHead>
                <TableHead scope="col">{t('Role')}</TableHead>
                <TableHead scope="col">{t('WhatsApp')}</TableHead>
                <TableHead scope="col">{t('E-mail')}</TableHead>
                <TableHead scope="col">IBAN</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {p.members.map((m) => (
                <TableRow key={m.databaseId}>
                  <TableCell className="flxdn-col-main">
                    <span className="flxdn-member">
                      <Avatar name={m.name} size={30} />
                      <span>
                        {m.url ? (
                          <a className="flxdn-linkbtn" href={m.url}>
                            {m.name}
                          </a>
                        ) : (
                          <b>{m.name}</b>
                        )}
                        {m.lead ? <Badge variant="success-light" radius="full">{t('Lead')}</Badge> : null}
                        {m.accounting ? <Badge variant="info-light" radius="full">{t('Accounting')}</Badge> : null}
                        <span className="flxdn-sub2">@{m.login}</span>
                      </span>
                    </span>
                  </TableCell>
                  <TableCell data-label={t('Role')}>{m.roles || <span className="flxdn-muted">—</span>}</TableCell>
                  <TableCell data-label={t('WhatsApp')}>
                    {m.phone ? (
                      <a href={'https://wa.me/' + m.whatsapp} target="_blank" rel="noreferrer">
                        {m.phone}
                      </a>
                    ) : (
                      <span className="flxdn-muted">—</span>
                    )}
                  </TableCell>
                  <TableCell data-label={t('E-mail')}>{m.email ? <a href={'mailto:' + m.email}>{m.email}</a> : <span className="flxdn-muted">—</span>}</TableCell>
                  <TableCell data-label="IBAN">{m.ibanEnd ? <span className="flxdn-mono">…{m.ibanEnd}</span> : <span className="flxdn-muted">—</span>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

type OrgKind = 'all' | 'source' | 'service';

/**
 * 2.65.0: Users › Organizations: the organizations (bring gifts in) and service places with their people, lead and
 * accountant; a row opens the partner drawer with the people and short figures. Same data as Partners.
 */
export function Orgs({ notice }: { notice: ReactNode }) {
  const host = useHost();
  const { t, lang, open: go } = useDonate();
  const list = useFlxQuery(FlxDonatePartners, {});
  const [kind, setKind] = useState<OrgKind>('all');
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const d = list.data?.flxDonationPartners;
  if (!d) return <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Organizations')} notice={notice}>{list.isError ? <Failed retry={() => void list.refetch()} /> : <Loading />}</Screen>;

  const fold = (x: string) => x.toLocaleLowerCase(lang);
  const q = fold(typed.trim());
  const ofKind = (k: OrgKind) => d.items.filter((p) => k === 'all' || (k === 'source' ? p.isSource : p.isService));
  const rows = ofKind(kind).filter((p) => !q || fold(p.name + ' ' + p.group + ' ' + p.lead + ' ' + p.accounting + ' ' + p.contact).includes(q));
  const num = (n: number) => n.toLocaleString(lang);
  const kinds: { id: OrgKind; label: string }[] = [
    { id: 'all', label: t('All') },
    { id: 'source', label: t('Organizations') },
    { id: 'service', label: d.partnerLabel || t('Service places') },
  ];
  const settle = (pid: number) => {
    const p = d.items.find((x) => x.databaseId === pid);
    go(PAGE + '&tab=settle&kind=' + (p && !p.isSource ? 'service' : 'source') + '&partner=' + pid);
  };

  return (
    <Screen
      className="flxdn flxdn-orgs"
      width="wide"
      icon={host.appIcon}
      title={t('Organizations')}
      subtitle={t('Organizations and service places, their people, responsible staff and agreements. A row opens the organization.')}
      actions={
        d.canManage ? (
          <Button type="button" onClick={() => setOpen(0)}>
            <Ico name="plus" size={15} /> {t('New organization')}
          </Button>
        ) : null
      }
      notice={open === null ? notice : null}
    >
      <Tabs<OrgKind> size="seg" label={t('Kind')} current={kind} onChange={setKind} items={kinds.map((k) => ({ id: k.id, label: k.label, badge: num(ofKind(k.id).length) }))} />
      <ListBar
        id="flxb-orgs"
        searchLabel={false}
        onSubmit={() => undefined}
        onClear={typed ? () => setTyped('') : undefined}
        search={<Input type="search" value={typed} onChange={(e) => setTyped(e.currentTarget.value)} placeholder={t('Search by name, group or person')} aria-label={t('Search')} />}
      />
      <Card className="flxdn-panel">
        {!rows.length ? (
          <div className="flxdn-emptystate">
            <Ico name="users" size={32} />
            <h2>{d.items.length ? t('Nothing matches.') : t('No organizations yet')}</h2>
            {d.items.length ? null : <p>{t('Add the offices and organizations that bring gifts in, and the places that carry the work out.')}</p>}
          </div>
        ) : (
          <div className="flxdn-tablewrap">
            <Table className="flxdn-table">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('Name')}</TableHead>
                  <TableHead scope="col">{t('Kind')}</TableHead>
                  <TableHead scope="col" className="num">
                    {t('People')}
                  </TableHead>
                  <TableHead scope="col">{t('Lead')}</TableHead>
                  <TableHead scope="col">{t('Accounting')}</TableHead>
                  <TableHead scope="col">{t('Agreement')}</TableHead>
                  <TableHead scope="col">{t('Status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow
                    key={p.databaseId}
                    className="flxdn-row-click"
                    tabIndex={0}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('a,button')) return;
                      setOpen(p.databaseId);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && e.target === e.currentTarget) setOpen(p.databaseId);
                    }}
                  >
                    <TableCell className="flxdn-col-main">
                      <Button variant="link" size="sm" type="button" className="flxdn-linkbtn" onClick={() => setOpen(p.databaseId)}>
                        {p.name}
                      </Button>
                      {p.group ? <span className="flxdn-sub2">{p.group}</span> : null}
                    </TableCell>
                    <TableCell data-label={t('Kind')}>
                      <span className="flxdn-orgkind">
                        {p.isSource ? <Badge variant="info-light" radius="full">{t('Organization')}</Badge> : null}
                        {p.isService ? <Badge variant="success-light" radius="full">{d.partnerLabel || t('Service place')}</Badge> : null}
                      </span>
                    </TableCell>
                    <TableCell className="num" data-label={t('People')}>
                      {p.people ? num(p.people) : <span className="flxdn-muted">—</span>}
                    </TableCell>
                    <TableCell data-label={t('Lead')}>{p.lead || <span className="flxdn-muted">—</span>}</TableCell>
                    <TableCell data-label={t('Accounting')}>{p.accounting || <span className="flxdn-muted">—</span>}</TableCell>
                    <TableCell data-label={t('Agreement')}>{p.agreement}</TableCell>
                    <TableCell data-label={t('Status')}>{p.active ? <Badge variant="success-light" radius="full">{t('Active')}</Badge> : <Badge variant="secondary" radius="full">{t('Passive')}</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
      {open !== null ? <PartnerDrawer id={open} notice={notice} onOpen={setOpen} onClose={() => setOpen(null)} onSettle={settle} asOrg /> : null}
    </Screen>
  );
}
