// Partners (tracking module, ?page=flxb-partners): the list and the Settlement tab (per period what was sent to
// each partner or came in through it, its cost or gift price, what was paid and what is open; the month cards
// and one partner's records), and the partner editor (?id=N, ?tab=edit) with its agreements and payments.
// PHP preloads the page of the address (FLXB_Admin::preload_partners()); the CSV stays a download.
// 2.65.0: Users › Organizations (Orgs, ?page=flxb-orgs) is the same list seen from the people side: kind tabs,
// search, people / lead / accountant columns; the drawer adds the organization's people and short figures.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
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
import type { FlxDonatePartnerQuery, FlxDonatePartnerSettlementQuery, FlxDonatePartnersQuery } from '@fluxwp/graphql/types';
import { Avatar, Check, DataTable, DatePicker, ListFilters, Loading, Screen, Select, Tabs, type DataTableColumn, type ScreenBack, type SelectOption as SearchOption } from '@fluxwp/ui';
import { Badge, Button, Field, Input, Label, Segmented, SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea } from '@fluxwp/ui/reui';
import { Download, ExternalLink, Plus, Trash2, Users } from 'lucide-react';
import { useHost } from '../host';
import { ConfirmDialog, EmptyBox, FieldGroup, FormSheet, Section, StatusBadge } from '../parts';
import { Phone, phoneOf } from './Add';
import { Facts, Failed, Go, Pill, Save, useBackButton, useDirty, useDonate, useTold } from './shared';

type Tab = 'list' | 'settle';
type Sum = FlxDonatePartnerSettlementQuery['flxDonationPartnerSettlement']['rows'][number];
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
            <Plus aria-hidden="true" /> {t('New partner')}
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

type Item = FlxDonatePartnersQuery['flxDonationPartners']['items'][number];

const none = <span className="flxpt-muted">—</span>;

function Active({ on }: { on: boolean }) {
  const { t } = useDonate();
  return <StatusBadge tone={on ? 'ok' : undefined}>{on ? t('Active') : t('Passive')}</StatusBadge>;
}

/** The name opens the record; the group is under it. */
function nameColumn(label: string, onOpen: (id: number) => void): DataTableColumn<Item> {
  return {
    id: 'name',
    label,
    className: 'flxdn-who',
    render: (p) => (
      <div className="flxpt-cell">
        <Button variant="link" size={null} type="button" className="flxpt-link" onClick={() => onOpen(p.databaseId)}>
          {p.name}
        </Button>
        {p.group ? <small>{p.group}</small> : null}
      </div>
    ),
  };
}

function List({ data, onOpen }: { data: FlxDonatePartnersQuery['flxDonationPartners']; onOpen: (id: number) => void }) {
  const { t } = useDonate();
  const columns: DataTableColumn<Item>[] = [
    nameColumn(t('Name'), onOpen),
    { id: 'role', label: t('Role'), render: (p) => p.roles || none },
    { id: 'types', label: t('Donation types'), className: 'flxpt-block', render: (p) => p.types || none },
    { id: 'agreement', label: t('Agreement'), render: (p) => p.agreement || none },
    { id: 'contact', label: t('Contact'), render: (p) => p.contact || none },
    { id: 'status', label: t('Status'), render: (p) => <Active on={p.active} /> },
  ];
  return (
    <DataTable
      id="flxb-partners"
      label={t('Partners')}
      rows={data.items}
      rowId={(p) => String(p.databaseId)}
      columns={columns}
      onRowClick={(p) => onOpen(p.databaseId)}
      status={data.items.length ? undefined : <EmptyBox icon={Users} title={t('No partners yet')} body={t('Add the places or organisations that carry the work out, and the offices that bring gifts in.')} />}
    />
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
  const kinds: { value: Settle['kind']; label: string }[] = [
    { value: 'service', label: t('%s (cost)', s.partnerLabel) },
    { value: 'source', label: t('Brought in (gift price)') },
  ];
  const pick = (id: number) => onChange({ ...value, period: s.period, partner: id });
  const money = (id: string, label: string, get: (r: Sum) => ReactNode): DataTableColumn<Sum> => ({ id, label, className: 'flxpt-num', render: (r) => <span className="flxpt-amount">{get(r)}</span> });
  const sums: DataTableColumn<Sum>[] = [
    {
      id: 'partner',
      label: t('Partner'),
      className: 'flxdn-who',
      render: (r) => (
        <div className="flxpt-cell">
          <Button variant="link" size={null} type="button" className="flxpt-link" onClick={() => pick(r.partnerId)}>
            {r.name}
          </Button>
          {r.note ? <small>{r.note}</small> : null}
          {r.uncosted ? <small>{r.uncosted}</small> : null}
        </div>
      ),
    },
    { id: 'records', label: t('Records'), className: 'flxpt-num', render: (r) => r.count },
    money('sum', service ? t('Cost') : t('Gift price'), (r) => r.sum),
    money('moved', service ? t('Paid') : t('Received'), (r) => r.moved),
    money('open', t('Open'), (r) => r.open),
  ];
  return (
    <div className="flxpt-stack" aria-busy={q.isFetching}>
      <Segmented aria-label={t('Settlement')} value={value.kind} onValueChange={(k) => onChange({ kind: k, period: /^\d{4}-\d{2}$/.test(value.period) ? value.period : NONE, partner: 0 })} options={kinds} />
      <div className="flxdn-months" role="group" aria-label={t('Period')}>
        {s.months.map((m) => (
          <Button variant="outline" size={null} key={m.key} type="button" className="flxdn-month" aria-pressed={m.key === s.period} onClick={() => onChange({ ...value, period: m.key })}>
            <span>{m.label}</span>
            <b>{m.count}</b>
            <small>{m.sum}</small>
          </Button>
        ))}
      </div>
      <form className="flxdn-period" onSubmit={show}>
        <Label>
          {t('From')} <DatePicker value={from} onChange={setFrom} aria-label={t('From')} />
        </Label>
        <Label>
          {t('To')} <DatePicker value={to} onChange={setTo} aria-label={t('To')} />
        </Label>
        <Label>
          {t('Partner')}
          <SelectField value={pid} onValueChange={setPid} aria-label={t('Partner')}>
            <SelectOption value="">{t('All partners')}</SelectOption>
            {s.partners.map((p) => (
              <SelectOption key={p.value} value={p.value}>
                {p.label}
              </SelectOption>
            ))}
          </SelectField>
        </Label>
        <Button type="submit">{t('Show')}</Button>
        <Button variant="outline" asChild>
          <a href={s.csvUrl}>
            <Download aria-hidden="true" /> {t('CSV')}
          </a>
        </Button>
      </form>
      <DataTable
        id="flxb-settlement"
        label={t('Settlement')}
        rows={s.rows}
        rowId={(r) => String(r.partnerId)}
        columns={sums}
        onRowClick={(r) => pick(r.partnerId)}
        busy={q.isFetching}
        status={s.rows.length ? undefined : <EmptyBox title={t('Nothing in this period')} />}
      />
      {s.detail && s.detail.items.length ? (
        <DataTable
          id="flxb-settlement-records"
          label={s.detail.name}
          rows={s.detail.items.map((x, i) => ({ ...x, key: x.code + i }))}
          rowId={(x) => x.key}
          columns={[
            { id: 'code', label: t('Code'), render: (x) => <Go href={x.trackUrl}><code>{x.code}</code></Go> },
            { id: 'date', label: t('Date'), className: 'flxpt-nowrap', render: (x) => x.date },
            { id: 'who', label: t('On behalf of'), render: (x) => x.beneficiary || none },
            { id: 'option', label: t('Option'), render: (x) => x.option || none },
            { id: 'status', label: t('Status'), render: (x) => <Pill tone={x.tone}>{x.status}</Pill> },
            { id: 'price', label: t('Price'), className: 'flxpt-num', render: (x) => <span className="flxpt-amount">{x.price}</span> },
          ]}
          header={
            <>
              <h2 className="flxpt-head">{s.detail.name}</h2>
              {s.detail.canReprice ? (
                <Button variant="outline" size="sm" type="button" disabled={reprice.isPending} onClick={() => reprice.mutate({ input: { partnerId: value.partner, period: s.period } })}>
                  {t('Re-read prices from the agreements')}
                </Button>
              ) : null}
            </>
          }
        />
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
  const staffChoices: SearchOption[] = [{ value: '0', label: t('Nobody') }, ...p.staff];
  const [ask, setAsk] = useState<{ kind: 'price' | 'payment'; id: number } | null>(null);

  const fail = (e: Error) => told({ kind: 'error', text: e.message || t('The action could not be completed.') });
  const reload = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonatePartner) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonatePartners) });
  };
  const say = useTold();
  /** A mutation result: the notice, and a refetch when it went through. */
  const done = (res: Parameters<typeof say>[0]): boolean => {
    const ok = say(res);
    if (ok) reload();
    return ok;
  };
  const [dirty, saved] = useDirty(v);

  const save = useFlxMutation(FlxDonationPartnerSave, {
    onSuccess: (r) => {
      const res = r.flxDonationPartnerSave;
      if (!p.databaseId && res?.databaseId && !res.errors?.length) {
        saved();
        if (drawer) {
          told({ kind: 'ok', text: res.message || t('Saved.') });
          reload();
          drawer.onSaved(res.databaseId);
          return;
        }
        // After the render that takes the "unsaved changes" question away.
        if (host.mode === 'wp' && typeof location !== 'undefined') setTimeout(() => location.assign(PAGE + '&id=' + res.databaseId + '&flxb_msg=saved'), 50);
        else host.openUrl(PAGE + '&id=' + res.databaseId);
        return;
      }
      if (done(res)) saved();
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
    <SelectField id={id} value={value} onValueChange={onChange} aria-label={t('Currency')}>
      {(p.currencies.includes(value) ? p.currencies : [...p.currencies, value]).map((c) => (
        <SelectOption key={c} value={c}>
          {c}
        </SelectOption>
      ))}
    </SelectField>
  );
  const busyDel = priceDelete.isPending || payDelete.isPending;
  const typeChoices = groupTypeOptions(p.types, p.typeOptions, t('All options'));

  const summary = p.databaseId ? (
    <Section>
      <div className="flxpt-row">
        {p.isService ? <StatusBadge tone="ok">{t('Carries the work out (%s)', p.partnerLabel)}</StatusBadge> : null}
        {p.isSource ? <StatusBadge tone="info">{t('Brings gifts in (office, organization)')}</StatusBadge> : null}
        <Active on={p.active} />
        <StatusBadge>
          {t('Agreements')}: {p.agreements.length}
        </StatusBadge>
        <StatusBadge>
          {t('Payments')}: {p.payments.length}
        </StatusBadge>
        {onSettle ? (
          <Button variant="outline" size="sm" type="button" className="is-last" onClick={() => onSettle(p.databaseId)}>
            {t('Settlement')}
          </Button>
        ) : null}
      </div>
      {p.stats.length ? <Facts className="is-tiles" rows={p.stats} /> : null}
    </Section>
  ) : null;

  const details = (
    <Section title={asOrg ? t('Organization') : t('Partner')}>
      <form className="flxpt-stack" ref={formRef} onSubmit={submit} autoComplete="off">
        <fieldset disabled={!can} className="flxpt-stack flxdn-fieldset">
          <div className="flxpt-fields">
            <Field label={t('Name')}>
              <Input type="text" maxLength={190} required autoFocus={!p.databaseId} value={v.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label={t('Group')} help={t('Optional, for reports (e.g. country or region).')}>
              <Input type="text" maxLength={190} value={v.group} onChange={(e) => set('group', e.target.value)} />
            </Field>
          </div>
          <FieldGroup title={t('Role')}>
            <Check switch checked={v.isService} onChange={(x) => set('isService', x)}>
              {t('Carries the work out (%s)', p.partnerLabel)}
            </Check>
            <Check switch checked={v.isSource} onChange={(x) => set('isSource', x)}>
              {t('Brings gifts in (office, organization)')}
            </Check>
          </FieldGroup>
          {v.isSource ? (
            <FieldGroup title={t('Responsible people')}>
              <div className="flxpt-fields">
                <Field label={t('Lead')}>
                  <Select value={String(v.lead)} onChange={(x) => set('lead', Number(x))} options={staffChoices} />
                </Field>
                <Field label={t('Accounting')}>
                  <Select value={String(v.accounting)} onChange={(x) => set('accounting', Number(x))} options={staffChoices} />
                </Field>
              </div>
            </FieldGroup>
          ) : null}
          <FieldGroup title={t('Donation types')}>
            <div className="flxdn-checks">
              {p.types.map((ty) => (
                <Check key={ty.value} checked={v.typeIds.includes(Number(ty.value))} onChange={(x) => toggleType(Number(ty.value), x)}>
                  {ty.label}
                </Check>
              ))}
            </div>
            <p className="flxpt-muted">{t('None ticked = all types.')}</p>
          </FieldGroup>
          <FieldGroup title={t('Contact')}>
            <div className="flxpt-fields">
              <Field label={t('Contact person')}>
                <Input type="text" maxLength={190} autoComplete="off" value={v.contactName} onChange={(e) => set('contactName', e.target.value)} />
              </Field>
              <Field label={t('Phone (WhatsApp)')}>
                <Phone k="partner" value={v.phone} label={t('Phone (WhatsApp)')} />
              </Field>
              <Field label={t('E-mail')}>
                <Input type="email" maxLength={190} autoComplete="off" value={v.email} onChange={(e) => set('email', e.target.value)} />
              </Field>
              <Field label={t('Currency')}>{curSelect('flxdn-pcur', v.currency, (c) => set('currency', c))}</Field>
            </div>
          </FieldGroup>
          <FieldGroup title={t('Note')}>
            <Textarea rows={2} aria-label={t('Note')} value={v.note} onChange={(e) => set('note', e.target.value)} />
            <Field label={t('Key')} help={t('Optional. Presets and imports find the partner by it.')}>
              <Input type="text" maxLength={64} value={v.pkey} onChange={(e) => set('pkey', e.target.value)} />
            </Field>
            <Check switch checked={v.active} onChange={(x) => set('active', x)}>
              {t('Active')}
            </Check>
          </FieldGroup>
        </fieldset>
        {can ? <Save label={t('Save')} busy={save.isPending} dirty={dirty} /> : null}
      </form>
    </Section>
  );

  const del = (kind: 'price' | 'payment', id: number, name: string) =>
    can ? (
      <Button variant="ghost" size="icon-sm" type="button" title={t('Delete')} aria-label={t('Delete') + ' · ' + name} onClick={() => setAsk({ kind, id })}>
        <Trash2 aria-hidden="true" />
      </Button>
    ) : null;

  const payments = (
    <Section title={t('Payments')} description={t('Money paid to the partner, or received from it. The settlement subtracts it.')}>
      {p.payments.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t('Date')}</TableHead>
              <TableHead scope="col">{t('Direction')}</TableHead>
              <TableHead scope="col" className="flxpt-num">
                {t('Amount')}
              </TableHead>
              <TableHead scope="col">
                <span className="screen-reader-text">{t('Actions')}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {p.payments.map((py) => (
              <TableRow key={py.databaseId}>
                <TableCell>
                  <div className="flxpt-cell">
                    <span className="flxpt-nowrap">{py.date}</span>
                    {py.note ? <small>{py.note}</small> : null}
                  </div>
                </TableCell>
                <TableCell>{py.direction}</TableCell>
                <TableCell className="flxpt-num">
                  <span className="flxpt-amount">{py.amount}</span>
                </TableCell>
                <TableCell className="flxpt-num">{del('payment', py.databaseId, py.date + ' ' + py.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
      {can ? (
        <form
          className="flxpt-stack"
          onSubmit={(e) => {
            e.preventDefault();
            payAdd.mutate({ input: { partnerId: p.databaseId, ...pay } });
          }}
        >
          <div className="flxpt-fields">
            <Field label={t('Direction')}>
              <SelectField value={pay.received ? 'in' : 'out'} onValueChange={(next) => setPay({ ...pay, received: next === 'in' })}>
                <SelectOption value="out">{t('We paid')}</SelectOption>
                <SelectOption value="in">{t('We received')}</SelectOption>
              </SelectField>
            </Field>
            <Field label={t('Date')}>
              <DatePicker value={pay.date} onChange={(x: string) => setPay({ ...pay, date: x })} />
            </Field>
          </div>
          <div className="flxdn-amount">
            <Field label={t('Amount')}>
              <Input type="text" inputMode="decimal" required value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
            </Field>
            <Field label={t('Currency')}>{curSelect('flxdn-pay-cur', pay.currency, (c) => setPay({ ...pay, currency: c }))}</Field>
          </div>
          <Field label={t('Note')}>
            <Input type="text" maxLength={190} value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
          </Field>
          <Button variant="outline" type="submit" className="flxdn-start" disabled={payAdd.isPending}>
            {t('Add payment')}
          </Button>
        </form>
      ) : null}
    </Section>
  );

  const agreements = (
    <Section
      title={t('Agreements')}
      description={
        p.isSource
          ? t('Dated agreements: what the organization owes us per record (no charge, the service place\'s price or a fixed price) and, for a service place, what the work costs us. A later agreement leaves past months as they were.')
          : t('Agreed cost per type and option. The price valid on the day an item is sent is kept on the item. A partner whose agreements for a type are all switched off gets no new work for it.')
      }
    >
      {p.agreements.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t('Donation type')}</TableHead>
              <TableHead scope="col" className="flxpt-num">
                {t('Price')}
              </TableHead>
              <TableHead scope="col">{t('Valid from')}</TableHead>
              <TableHead scope="col">{t('Active')}</TableHead>
              <TableHead scope="col">
                <span className="screen-reader-text">{t('Actions')}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {p.agreements.map((a) => (
              <TableRow key={a.databaseId} className={a.active ? undefined : 'is-off'}>
                <TableCell>
                  <div className="flxpt-cell">
                    <span>{[a.type, a.option].filter(Boolean).join(' · ')}</span>
                    {p.isSource ? <small>{a.side === 'SOURCE' ? t('Organization owes us') : t('Costs us')}</small> : null}
                    {a.note ? <small>{a.note}</small> : null}
                  </div>
                </TableCell>
                <TableCell className="flxpt-num">
                  <span className="flxpt-amount">{a.price}</span>
                </TableCell>
                <TableCell className="flxpt-nowrap">{a.validFrom}</TableCell>
                <TableCell>
                  {can ? (
                    <Check switch checked={a.active} disabled={priceToggle.isPending} onChange={() => priceToggle.mutate({ input: { id: a.databaseId } })} aria-label={t('Active') + ' · ' + a.type + ' ' + a.option} />
                  ) : (
                    <Active on={a.active} />
                  )}
                </TableCell>
                <TableCell className="flxpt-num">{del('price', a.databaseId, a.type + ' ' + a.option)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
      {can ? (
        <form
          className="flxpt-stack"
          onSubmit={(e) => {
            e.preventDefault();
            priceAdd.mutate({ input: { partnerId: p.databaseId, typeOption: agr.typeOption, validFrom: agr.validFrom, price: agrFixed ? agr.price || '0' : '0', currency: agr.currency, note: agr.note, side: agr.side, rule: agrSource ? agr.rule : 'FIXED' } });
          }}
        >
          {p.isSource && p.isService ? (
            <Field label={t('Agreement')}>
              <SelectField value={agr.side} onValueChange={(next) => setAgr({ ...agr, side: next })}>
                <SelectOption value="SERVICE">{t('What the work costs us (%s)', p.partnerLabel)}</SelectOption>
                <SelectOption value="SOURCE">{t('What the organization owes us')}</SelectOption>
              </SelectField>
            </Field>
          ) : null}
          {agrSource ? (
            <Field label={t('Price rule')} group>
              <div className="flxpt-stack">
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
            </Field>
          ) : null}
          <div className="flxpt-fields">
            <Field label={t('Donation type and option')}>
              <Select value={agr.typeOption} onChange={(x) => setAgr({ ...agr, typeOption: x })} options={typeChoices} />
            </Field>
            <Field label={t('Valid from')}>
              <DatePicker value={agr.validFrom} onChange={(x: string) => setAgr({ ...agr, validFrom: x })} />
            </Field>
          </div>
          {agrFixed ? (
            <div className="flxdn-amount">
              <Field label={agrDiff ? t('Difference') : t('Price')}>
                <Input type="text" inputMode="decimal" required={!agrDiff} placeholder={agrDiff ? '0' : undefined} value={agr.price} onChange={(e) => setAgr({ ...agr, price: e.target.value })} />
              </Field>
              <Field label={t('Currency')}>{curSelect('flxdn-agr-cur', agr.currency, (c) => setAgr({ ...agr, currency: c }))}</Field>
            </div>
          ) : null}
          <Field label={t('Note')}>
            <Input type="text" maxLength={190} value={agr.note} onChange={(e) => setAgr({ ...agr, note: e.target.value })} />
          </Field>
          <Button variant="outline" type="submit" className="flxdn-start" disabled={priceAdd.isPending}>
            {t('Add agreement')}
          </Button>
        </form>
      ) : null}
    </Section>
  );

  const people = p.databaseId && (p.isSource || p.members.length) ? <Members p={p} /> : null;
  const question = ask ? (
    <ConfirmDialog
      title={t('Delete')}
      text={ask.kind === 'price' ? t('Delete this agreement? Items already sent keep their price.') : t('Delete this payment?')}
      cancel={t('Close')}
      action={t('Delete')}
      busy={busyDel}
      onConfirm={() => (ask.kind === 'price' ? priceDelete.mutate({ input: { id: ask.id } }) : payDelete.mutate({ input: { id: ask.id } }))}
      onClose={() => setAsk(null)}
    />
  ) : null;

  return drawer ? (
    <>
      {notice}
      {summary}
      {people}
      {details}
      {p.databaseId ? payments : null}
      {p.databaseId ? agreements : null}
      {question}
    </>
  ) : (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={p.databaseId ? p.name : t('New partner')} backButton={back} notice={notice}>
      {summary}
      {people}
      {p.databaseId ? (
        <div className="flxdn-grid">
          {details}
          <div className="flxpt-stack">
            {payments}
            {agreements}
          </div>
        </div>
      ) : (
        details
      )}
      {question}
    </Screen>
  );
}

/** The partner drawer: details, agreements and payments of one partner (or the new partner form) beside the list. */
function PartnerDrawer({ id, notice, onOpen, onClose, onSettle, asOrg }: { id: number; notice: ReactNode; onOpen: (id: number) => void; onClose: () => void; onSettle: (id: number) => void; asOrg?: boolean }) {
  const host = useHost();
  const { t } = useDonate();
  const q = useFlxQuery(FlxDonatePartner, { id });
  const p = q.data?.flxDonationPartner;
  const href = PAGE + '&id=' + id;
  return (
    <FormSheet
      size="xl"
      title={id ? p?.name || t('Partners') : asOrg ? t('New organization') : t('New partner')}
      text={p?.group}
      actions={
        id ? (
          <Button variant="ghost" size="icon-sm" asChild>
            {host.mode === 'wp' ? (
              <a href={href} target="_blank" rel="noopener noreferrer" title={t('Open in new page')} aria-label={t('Open in new page')}>
                <ExternalLink aria-hidden="true" />
              </a>
            ) : (
              <Go href={href} title={t('Open in new page')} aria-label={t('Open in new page')} onClick={onClose}>
                <ExternalLink aria-hidden="true" />
              </Go>
            )}
          </Button>
        ) : null
      }
      onClose={onClose}
    >
      {!q.data ? q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading /> : !p ? <p className="flxpt-muted">{t('Partner not found.')}</p> : <Editor key={p.databaseId} p={p} notice={notice} drawer={{ onSaved: onOpen }} onSettle={onSettle} asOrg={asOrg} />}
    </FormSheet>
  );
}

/** "type|option" choices under their donation type ("Küçükbaş Kurban" → Tüm seçenekler, Adak, Şifa …) for the shared Select. */
export function groupTypeOptions(types: { value: string; label: string }[], opts: { value: string; label: string }[], allLabel: string): SearchOption[] {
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
    <Section
      title={
        <>
          {t('People')} <Badge variant="secondary">{p.members.length}</Badge>
        </>
      }
      description={t('Site users whose organization is this one. The organization of a person is chosen on the Users screen.')}
      actions={
        p.usersUrl ? (
          <Button variant="outline" size="sm" asChild>
            <a href={p.usersUrl}>{t('Users')}</a>
          </Button>
        ) : null
      }
    >
      {!p.members.length ? (
        <p className="flxpt-muted">{t('Nobody is in this organization yet.')}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t('Name')}</TableHead>
              <TableHead scope="col">{t('Role')}</TableHead>
              <TableHead scope="col">{t('Contact')}</TableHead>
              <TableHead scope="col">IBAN</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {p.members.map((m) => (
              <TableRow key={m.databaseId}>
                <TableCell>
                  <div className="flxpt-person">
                    <Avatar name={m.name} size={30} />
                    <div className="flxpt-cell">
                      <span className="flxpt-row is-tight">
                        {m.url ? <a href={m.url}>{m.name}</a> : <b>{m.name}</b>}
                        {m.lead ? <StatusBadge tone="ok">{t('Lead')}</StatusBadge> : null}
                        {m.accounting ? <StatusBadge tone="info">{t('Accounting')}</StatusBadge> : null}
                      </span>
                      <small>@{m.login}</small>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{m.roles || none}</TableCell>
                <TableCell>
                  <div className="flxpt-cell">
                    {m.phone ? (
                      <a href={'https://wa.me/' + m.whatsapp} target="_blank" rel="noreferrer">
                        {m.phone}
                      </a>
                    ) : null}
                    {m.email ? <a href={'mailto:' + m.email}>{m.email}</a> : null}
                    {m.phone || m.email ? null : none}
                  </div>
                </TableCell>
                <TableCell>{m.ibanEnd ? <code>…{m.ibanEnd}</code> : none}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Section>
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
  if (!d)
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Organizations')} notice={notice}>
        {list.isError ? <Failed retry={() => void list.refetch()} /> : <Loading />}
      </Screen>
    );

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
  const columns: DataTableColumn<Item>[] = [
    nameColumn(t('Name'), setOpen),
    {
      id: 'kind',
      label: t('Kind'),
      render: (p) => (
        <span className="flxpt-row is-tight">
          {p.isSource ? <StatusBadge tone="info">{t('Organization')}</StatusBadge> : null}
          {p.isService ? <StatusBadge tone="ok">{d.partnerLabel || t('Service place')}</StatusBadge> : null}
        </span>
      ),
    },
    { id: 'people', label: t('People'), className: 'flxpt-num', render: (p) => (p.people ? num(p.people) : none) },
    { id: 'lead', label: t('Lead'), render: (p) => p.lead || none },
    { id: 'accounting', label: t('Accounting'), render: (p) => p.accounting || none },
    { id: 'agreement', label: t('Agreement'), render: (p) => p.agreement || none },
    { id: 'status', label: t('Status'), render: (p) => <Active on={p.active} /> },
  ];

  return (
    <Screen
      className="flxdn"
      width="wide"
      icon={host.appIcon}
      title={t('Organizations')}
      subtitle={t('Organizations and service places, their people, responsible staff and agreements. A row opens the organization.')}
      actions={
        d.canManage ? (
          <Button type="button" onClick={() => setOpen(0)}>
            <Plus aria-hidden="true" /> {t('New organization')}
          </Button>
        ) : null
      }
      notice={open === null ? notice : null}
    >
      <Tabs<OrgKind> size="seg" label={t('Kind')} current={kind} onChange={setKind} items={kinds.map((k) => ({ id: k.id, label: k.label, badge: num(ofKind(k.id).length) }))} />
      <DataTable
        id="flxb-orgs"
        label={t('Organizations')}
        rows={rows}
        rowId={(p) => String(p.databaseId)}
        columns={columns}
        onRowClick={(p) => setOpen(p.databaseId)}
        searchActive={typed !== ''}
        toolbar={({ search }) => (
          <ListFilters
            id="flxb-orgs"
            search={
              search && {
                label: t('Search'),
                placeholder: t('Search by name, group or person'),
                value: typed,
                onChange: setTyped,
                onSubmit: () => undefined,
                onClear: typed ? () => setTyped('') : undefined,
              }
            }
          />
        )}
        status={
          rows.length ? undefined : (
            <EmptyBox icon={Users} title={d.items.length ? t('Nothing matches.') : t('No organizations yet')} {...(d.items.length ? {} : { body: t('Add the offices and organizations that bring gifts in, and the places that carry the work out.') })} />
          )
        }
      />
      {open !== null ? <PartnerDrawer id={open} notice={notice} onOpen={setOpen} onClose={() => setOpen(null)} onSettle={settle} asOrg /> : null}
    </Screen>
  );
}
