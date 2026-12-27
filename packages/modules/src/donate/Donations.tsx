// Donations list: receipts awaiting approval, the filter bar (the classic URL arguments, kept in the
// address bar), the table (the whole row opens the donation), bulk trash / restore / delete with a
// confirmation, the totals line, the trash link and pages. PHP preloads the first page of the filter in
// the address, so the list shows at once.
import { useEffect, useId, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { ChevronRight, FileText, Heart, PanelRight, Repeat } from 'lucide-react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateDashboard, FlxDonateDonations, FlxDonationsBulk } from '@fluxwp/graphql/operations';
import type { FlxDonateDonationsQuery, FlxDonationBulkAction } from '@fluxwp/graphql/types';
import { DataTable, DatePicker, ListFilters, Loading, Screen, listPerPage, type DataTableColumn, type DataTableProps } from '@fluxwp/ui';
import { Badge, Button, Label, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { DonationSheet, type DonationTarget } from './Detail';
import { useHost } from '../host';
import { ConfirmDialog, EmptyBox, Section, StatusBadge } from '../parts';
import { cursorAt, Failed, filterFromQuery, filterToQuery, filterVar, Go, Ico, Pill, useDonate } from './shared';

const AWAIT_SHOW = 5;
type Info = FlxDonateDonationsQuery['flxDonationListInfo'];
type Row = FlxDonateDonationsQuery['flxDonationList']['nodes'][number];
/** The classic list arguments as typed in the filter bar. */
type Draft = Record<'s' | 'status' | 'dtype' | 'type' | 'from' | 'to' | 'form' | 'ref' | 'donor_id', string>;
const KEYS: (keyof Draft)[] = ['s', 'status', 'dtype', 'type', 'from', 'to', 'form', 'ref', 'donor_id'];

const draftOf = (q: URLSearchParams): Draft => Object.fromEntries(KEYS.map((k) => [k, q.get(k) ?? ''])) as Draft;
const paramsOf = (d: Draft): URLSearchParams => {
  const q = new URLSearchParams();
  for (const k of KEYS) if (d[k] !== '') q.set(k, d[k]);
  return q;
};

export function Donations({ query, notice }: { query: string; notice: ReactNode }) {
  const host = useHost();
  const { t, tn, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [applied, setApplied] = useState<Draft>(() => draftOf(new URLSearchParams(query)));
  const [draft, setDraft] = useState<Draft>(applied);
  const [per, setPer] = useState(() => listPerPage('flxb-donations', 20));
  const [offset, setOffset] = useState(() => {
    const p = Number(new URLSearchParams(query).get('paged') ?? '1');
    return Number.isInteger(p) && p > 1 ? (p - 1) * per : 0;
  });
  const [target, setTarget] = useState<DonationTarget | null>(null);
  const [picked, setPicked] = useState<Set<number>>(() => new Set());
  const [action, setAction] = useState<FlxDonationBulkAction | ''>('');
  const [confirm, setConfirm] = useState<{ action: FlxDonationBulkAction; ids: number[] } | null>(null);

  const filter = useMemo(() => filterFromQuery(paramsOf(applied)), [applied]);
  const vars = { first: per, after: cursorAt(offset), filter: filterVar(filter) };
  const q = useFlxQuery(FlxDonateDonations, vars, { placeholderData: keepPreviousData });
  const list = q.data?.flxDonationList;
  const info = q.data?.flxDonationListInfo;
  const inTrash = applied.status === 'trash';

  // The address bar follows the filter (bookmarks, back to the list from a donation).
  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-donations') return;
    const next = new URLSearchParams({ page: 'flxb-donations' });
    filterToQuery(filter).forEach((v, k) => next.set(k, v));
    if (offset) next.set('paged', String(Math.floor(offset / per) + 1));
    const s = '?' + next.toString();
    if (u.search !== s) history.replaceState(history.state, '', u.pathname + s);
  }, [filter, offset, per, host.mode]);

  useEffect(() => {
    setPicked(new Set());
    setAction('');
  }, [applied, offset, per]);

  const bulk = useFlxMutation(FlxDonationsBulk, {
    onSuccess: (r) => {
      const res = r.flxDonationsBulk;
      const err = res?.errors?.[0]?.message;
      if (err) told({ kind: 'error', text: err });
      else if (res) told({ kind: 'ok', text: res.message });
      setPicked(new Set());
      setAction('');
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateDonations) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateDashboard) });
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
    onSettled: () => setConfirm(null),
  });

  const actions = info ? (
    <>
      <Button variant="outline" asChild>
        <a href={info.csvUrl}>
          <Ico name="download" />
          {t('Export CSV')}
        </a>
      </Button>
      {info.canAdd ? (
        <Button asChild>
          <Go href={info.addUrl}>
            <Ico name="plus" />
            {t('Add donation')}
          </Go>
        </Button>
      ) : null}
    </>
  ) : null;
  const own = info?.ownOnly ?? false;

  /** The classic list library applies a filter as soon as it changes; the search on Enter. */
  const apply = (p: Partial<Draft>) => {
    const d = { ...draft, ...p };
    setDraft(d);
    setApplied(d);
    setOffset(0);
  };
  const pick = (k: keyof Draft) => (v: string) => apply({ [k]: v, s: draft.s.trim() });
  /** Only one status, every other filter cleared (trash, receipts awaiting approval). */
  const only = (status: string) => {
    const d = { ...draftOf(new URLSearchParams()), status, donor_id: applied.donor_id };
    setDraft(d);
    setApplied(d);
    setOffset(0);
  };
  const set = (k: keyof Draft) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));

  const bulkChoices: { key: FlxDonationBulkAction; label: string }[] =
    info && info.canManage && !own
      ? [
          ...(inTrash ? [{ key: 'RESTORE' as FlxDonationBulkAction, label: t('Restore') }] : [{ key: 'TRASH' as FlxDonationBulkAction, label: t('Move to trash') }]),
          ...(info.canDeletePermanently ? [{ key: 'DELETE' as FlxDonationBulkAction, label: t('Delete permanently') }] : []),
        ]
      : [];
  const ids = [...picked];
  const run = () => {
    const a = action || bulkChoices[0]?.key;
    if (!a || !ids.length) return;
    if (a === 'RESTORE') bulk.mutate({ ids, action: a });
    else setConfirm({ action: a, ids });
  };

  const rows = list?.nodes ?? [];
  const total = list?.totalCount ?? 0;
  const page = Math.floor(offset / per) + 1;
  const showRef = !own;

  return (
    <Screen
      className="flxdn flxdn-listscreen"
      width="wide"
      icon={host.appIcon}
      title={own ? t('My referrals') : t('Donations')}
      subtitle={own ? t('Donations made through your referral link or recorded with you as the referral.') : t('Every gift received through your forms, one-time and recurring.')}
      actions={actions}
      notice={notice}
    >
      {info && offset === 0 && !inTrash && applied.status !== 'receipt' ? <Awaiting items={info.awaiting} onInspect={setTarget} onShow={() => only('receipt')} /> : null}
      <GiftTable
        id="flxb-donations"
        rows={rows}
        showRef={showRef}
        onInspect={setTarget}
        busy={q.isFetching}
        status={!q.data ? q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading /> : !rows.length ? <EmptyBox icon={Heart} title={t('No donations found')} body={t('Try a wider date range or clear the filters.')} /> : undefined}
        header={
          rows.length ? (
            <>
              <span>{tn('%1$s donation · %2$s received', '%1$s donations · %2$s received', total, total.toLocaleString(), info?.sumLabel ?? '')}</span>
              {info && info.trashCount > 0 && !inTrash ? (
                <Button type="button" variant="link" size={null} onClick={() => only('trash')}>
                  {t('Trash (%s)', info.trashCount.toLocaleString())}
                </Button>
              ) : null}
            </>
          ) : undefined
        }
        searchActive={applied.s !== ''}
        filtersActive={countActive(applied) > 0}
        toolbar={
          info
            ? ({ search, filters }) => (
                <ListFilters
                  id="flxb-donations"
                  active={countActive(applied)}
                  onClear={countActive(applied) ? () => apply({ ...draftOf(new URLSearchParams()), s: draft.s.trim(), donor_id: applied.donor_id }) : undefined}
                  search={
                    search && {
                      label: t('Search'),
                      placeholder: t('Name, e-mail, phone, code…'),
                      value: draft.s,
                      onChange: (s) => setDraft((d) => ({ ...d, s })),
                      onSubmit: () => apply({ s: draft.s.trim() }),
                      onClear: applied.s ? () => apply({ s: '' }) : undefined,
                    }
                  }
                >
                  {filters && (
                    <>
                      <Choice label={t('Status')} all={t('All statuses')} value={draft.status} onChange={pick('status')} opts={withCurrent(info.statuses, draft.status, inTrash ? t('Trash') : draft.status)} />
                      {info.donationTypes.length ? (
                        <Choice label={t('Donation type')} all={t('All donation types')} value={draft.dtype} onChange={pick('dtype')} opts={[{ value: '0', label: t('No donation type') }, ...info.donationTypes]} />
                      ) : null}
                      <Choice
                        label={t('Type')}
                        all={t('All types')}
                        value={draft.type}
                        onChange={pick('type')}
                        opts={[
                          { value: 'one_time', label: t('One-time') },
                          { value: 'recurring', label: t('Recurring') },
                        ]}
                      />
                      <Day label={t('From')} value={draft.from} onChange={pick('from')} />
                      <Day label={t('To')} value={draft.to} onChange={pick('to')} />
                      {info.forms.length ? <Choice label={t('Form')} all={t('All forms')} value={draft.form} onChange={pick('form')} opts={info.forms} /> : null}
                      {showRef && (info.referrals.length || draft.ref !== '') ? (
                        <Choice label={t('Referral')} all={t('All referrals')} value={draft.ref} onChange={pick('ref')} opts={[{ value: '0', label: t('No referral') }, ...info.referrals]} />
                      ) : null}
                    </>
                  )}
                </ListFilters>
              )
            : undefined
        }
        selection={
          bulkChoices.length
            ? {
                selected: new Set(ids.map(String)),
                onChange: (s) => setPicked(new Set([...s].map(Number))),
                label: (r) => t('Select the donation of %s', r.donorName),
                actions: (
                  <div className="flxpt-row flxdn-bulk" role="group" aria-label={t('Bulk action')}>
                    <b>{t('%s selected', picked.size)}</b>
                    <SelectField value={action || bulkChoices[0]?.key} onValueChange={(next) => setAction(next as FlxDonationBulkAction)} aria-label={t('Bulk action')}>
                      {bulkChoices.map((c) => (
                        <SelectOption key={c.key} value={c.key}>
                          {c.label}
                        </SelectOption>
                      ))}
                    </SelectField>
                    <Button type="button" disabled={bulk.isPending} onClick={run}>
                      {t('Apply')}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setPicked(new Set())}>
                      {t('Clear selection')}
                    </Button>
                  </div>
                ),
              }
            : undefined
        }
        pagination={{
          total,
          per,
          page,
          onPage: (n) => setOffset((n - 1) * per),
          onPer: (v) => {
            setPer(v);
            setOffset(0);
          },
        }}
      />
      {target ? <DonationSheet target={target} onClose={() => setTarget(null)} /> : null}

      {confirm ? (
        <ConfirmDialog
          title={confirm.action === 'DELETE' ? t('Delete permanently') : t('Move to trash')}
          text={
            confirm.action === 'DELETE'
              ? t('Delete %s donations permanently? Their WooCommerce orders are deleted too. This cannot be undone.', confirm.ids.length)
              : t('Move %s donations to the trash? Their WooCommerce orders go to the trash too.', confirm.ids.length)
          }
          cancel={t('Cancel')}
          action={confirm.action === 'DELETE' ? t('Delete permanently') : t('Move to trash')}
          safe={confirm.action !== 'DELETE'}
          busy={bulk.isPending}
          onConfirm={() => bulk.mutate({ ids: confirm.ids, action: confirm.action })}
          onClose={() => setConfirm(null)}
        />
      ) : null}
    </Screen>
  );
}

const countActive = (d: Draft) => (['status', 'dtype', 'type', 'from', 'to', 'form', 'ref'] as const).filter((k) => d[k] !== '').length;

/** The choices, plus the current value when it is not among them (trash, an old form). */
function withCurrent(opts: { value: string; label: string }[], value: string, label: string) {
  return value === '' || opts.some((o) => o.value === value) ? opts : [...opts, { value, label }];
}

function Choice({ label, all, value, onChange, opts }: { label: string; all: string; value: string; onChange: (v: string) => void; opts: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <Label htmlFor={id}>
      {label}
      <SelectField id={id} value={value} onValueChange={onChange} aria-label={label}>
        <SelectOption value="">{all}</SelectOption>
        {opts.map((o) => (
          <SelectOption key={o.value} value={o.value}>
            {o.label}
          </SelectOption>
        ))}
      </SelectField>
    </Label>
  );
}

function Day({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Label>
      {label}
      <DatePicker value={value} onChange={onChange} aria-label={label} />
    </Label>
  );
}

type Inspect = (target: DonationTarget) => void;

/** Preserve the real permalink for copying, keyboard modifiers and opening a new tab. */
function inspectLink(e: MouseEvent<HTMLAnchorElement>, r: Pick<Row, 'databaseId' | 'url'>, inspect: Inspect) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  inspect({ id: r.databaseId, url: r.url, trigger: e.currentTarget });
}

function Awaiting({ items, onShow, onInspect }: { items: Info['awaiting']; onShow: () => void; onInspect: Inspect }) {
  const { t, tn } = useDonate();
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const n = items.length;
  return (
    <Section
      title={
        <>
          {t('Receipts awaiting approval')} <StatusBadge tone="warn">{n.toLocaleString()}</StatusBadge>
        </>
      }
      description={t('The donor sent a receipt. Open it, check the bank account, then approve or reject.')}
      actions={
        n > AWAIT_SHOW ? (
          <Button type="button" variant="outline" size="sm" onClick={onShow}>
            {t('Show in the list')}
          </Button>
        ) : undefined
      }
    >
      <ul className="flxdn-rows">
        {(open ? items : items.slice(0, AWAIT_SHOW)).map((r) => (
          <li key={r.databaseId}>
            <Button variant="ghost" size={null} asChild>
              <a href={r.url} aria-haspopup="dialog" onClick={(e) => inspectLink(e, r, onInspect)}>
                <FileText size={18} aria-hidden="true" />
                <span className="flxpt-cell">
                  <strong>{r.donorName || t('Anonymous')}</strong>
                  <small>{[r.what, r.date?.relative ?? ''].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="flxpt-amount">{r.amountLabel}</span>
                <span className="flxdn-rows__go">{t('Review')}</span>
                <ChevronRight size={16} aria-hidden="true" className="flxpt-flip" />
              </a>
            </Button>
          </li>
        ))}
      </ul>
      {n > AWAIT_SHOW && !open ? (
        <Button type="button" variant="ghost" size="sm" className="flxdn-center" aria-expanded={false} onClick={() => setOpen(true)}>
          {tn('%s more', '%s more', n - AWAIT_SHOW, (n - AWAIT_SHOW).toLocaleString())}
        </Button>
      ) : null}
    </Section>
  );
}

/** The gift table; `compact` (donor card) keeps date, amount, type, status and donation type, as the classic card; `brief` (dashboard) leaves out the type and the actions. */
type GiftTableProps = Partial<Pick<DataTableProps<Row>, 'busy' | 'status' | 'header' | 'toolbar' | 'searchActive' | 'filtersActive' | 'selection' | 'pagination'>>;
export function GiftTable({ id, rows, showRef = false, compact = false, brief = false, onInspect, ...table }: { id: string; rows: Row[]; showRef?: boolean; compact?: boolean; brief?: boolean; onInspect?: Inspect } & GiftTableProps) {
  const { t, open } = useDonate();
  const link = (r: Row, text: ReactNode) => (
    <a href={r.url} aria-haspopup={onInspect ? 'dialog' : undefined} onClick={(e) => onInspect && inspectLink(e, r, onInspect)}>
      {text}
    </a>
  );
  const date: DataTableColumn<Row> = {
    id: 'date',
    label: t('Date'),
    className: 'flxpt-nowrap',
    // The confirmation code sits under the date: a column of its own does not fit next to the other seven.
    render: (r) =>
      compact ? (
        <Go href={r.url}>{r.date?.short || t('Details')}</Go>
      ) : (
        <div className="flxpt-cell">
          <span title={r.date?.label ?? undefined}>{r.date?.short ?? ''}</span>
          {r.code ? (
            <small title={t('Confirmation code')}>
              <span className="sr-only">{t('Confirmation code')}: </span>
              <code>{r.code}</code>
            </small>
          ) : null}
        </div>
      ),
  };
  const columns: DataTableColumn<Row>[] = [
    ...(compact
      ? [date]
      : [
          {
            id: 'donor',
            label: t('Donor'),
            className: 'flxdn-who',
            render: (r: Row) => (
              <div className="flxpt-cell">
                {link(r, r.donorId && r.donorName ? r.donorName : t('Anonymous'))}
                {r.contact && r.contact !== r.donorName ? <small>{r.contact}</small> : null}
              </div>
            ),
          },
          date,
        ]),
    { id: 'amount', label: t('Amount'), className: 'flxpt-num', render: (r) => <span className="flxpt-amount">{r.amountLabel}</span> },
    {
      id: 'type',
      label: t('Type'),
      render: (r) =>
        r.kind === 'RECURRING' ? (
          <Badge variant="info-light">
            <Repeat aria-hidden="true" />
            {t('Recurring')}
          </Badge>
        ) : (
          <Badge variant="secondary">{t('One-time')}</Badge>
        ),
    },
    { id: 'status', label: t('Status'), render: (r) => <Pill tone={r.tone}>{r.statusLabel}</Pill> },
    { id: 'where', label: t('Donation type / form'), render: (r) => r.where || '—' },
  ];
  if (brief) columns.splice(columns.findIndex((c) => c.id === 'type'), 1);
  if (!compact && !brief) {
    if (showRef) {
      columns.push({
        id: 'ref',
        label: t('Referral'),
        render: (r) =>
          r.referral ? (
            <Badge variant={r.referralFromDonor ? 'outline' : 'secondary'} title={r.referralFromDonor ? t("The donor's earlier gifts came through %s.", r.referral) : undefined} className="flxdn-ref">
              {r.referral}
            </Badge>
          ) : (
            '—'
          ),
      });
    }
    columns.push({
      id: 'actions',
      label: t('Actions'),
      render: (r) => (
        <Button variant="ghost" size="icon-sm" asChild title={t('Details')} aria-label={t('Details') + ' · ' + r.donorName}>
          {link(r, <PanelRight aria-hidden="true" />)}
        </Button>
      ),
    });
  }
  return (
    <DataTable
      id={id}
      label={compact ? t('All gifts') : t('Donations')}
      rows={rows}
      rowId={(r) => String(r.databaseId)}
      columns={columns}
      onRowClick={(r, e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) window.open(r.url, '_blank', 'noopener');
        else if (e.altKey) return;
        else if (onInspect) onInspect({ id: r.databaseId, url: r.url, trigger: e.currentTarget.querySelector<HTMLElement>('a[aria-haspopup="dialog"]') });
        else open(r.url);
      }}
      {...table}
    />
  );
}
