// Donation types: all, open or closed ones (counted) or the archive; order (up / down), an open / closed switch,
// archive and restore, and the sample sets. Options with one price share a chip; the dates and forms columns show
// only when a type has them. The type form (?edit=) is still the plugin's own page; its links open there. PHP preloads the
// list of the view in the address (FLXB_Admin::preload_types()).
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateDashboard, FlxDonateTypes, FlxDonationTypeMove, FlxDonationTypeSamples, FlxDonationTypeSetStatus } from '@fluxwp/graphql/operations';
import type { FlxDonateTypesQuery, FlxDonationTypeStatus } from '@fluxwp/graphql/types';
import { Check, DataTable, Loading, Screen, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, Progress, Segmented, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Archive, ChevronDown, ChevronUp, Flag, Undo2 } from 'lucide-react';
import { useHost } from '../host';
import { EmptyBox, Section } from '../parts';
import { Failed, Go, Ico, Pill, useDonate } from './shared';

type Row = FlxDonateTypesQuery['flxDonationTypeAdminList']['items'][number];
type Res = { message?: string | null; errors?: { message: string }[] | null } | null | undefined;

export function Types({ query, notice }: { query: string; notice: ReactNode }) {
  const host = useHost();
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const start = new URLSearchParams(query);
  const [archived, setArchived] = useState(start.get('view') === 'archived');
  const [show, setShow] = useState<'all' | 'open' | 'closed'>('all');
  const q = useFlxQuery(FlxDonateTypes, { archived }, { placeholderData: keepPreviousData });
  const d = q.data?.flxDonationTypeAdminList;

  // The notice of the classic type form (deleted…) comes with the address once.
  useEffect(() => {
    const n = start.get('notice') ?? '';
    const i = n.indexOf(':');
    if (i > 0) told({ kind: n.slice(0, i) === 'ok' ? 'ok' : 'error', text: n.slice(i + 1) });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-types' || u.searchParams.get('edit')) return;
    const s = '?page=flxb-types' + (archived ? '&view=archived' : '');
    if (u.search !== s) history.replaceState(history.state, '', u.pathname + s);
  }, [archived, host.mode]);

  const done = (res: Res, quiet = false) => {
    const err = res?.errors?.[0]?.message;
    if (err) told({ kind: 'error', text: err });
    else if (res?.message && !quiet) told({ kind: 'ok', text: res.message });
    for (const op of [FlxDonateTypes, FlxDonateDashboard]) void qc.invalidateQueries({ queryKey: flxQueryKey(scope, op) });
  };
  const fail = (e: Error) => told({ kind: 'error', text: e.message || t('The action could not be completed.') });
  const status = useFlxMutation(FlxDonationTypeSetStatus, { onSuccess: (r) => done(r.flxDonationTypeSetStatus), onError: fail });
  const move = useFlxMutation(FlxDonationTypeMove, { onSuccess: (r) => done(r.flxDonationTypeMove, true), onError: fail });
  const busy = status.isPending || move.isPending;

  const actions = d?.newUrl ? (
    <Button asChild>
      <Go href={d.newUrl}>
        <Ico name="plus" />
        {t('New donation type')}
      </Go>
    </Button>
  ) : null;
  const all = d?.items ?? [];
  const count = (s: 'ACTIVE' | 'CLOSED') => all.filter((r) => r.status === s).length;
  const shown = archived || show === 'all' ? all : all.filter((r) => r.status === (show === 'open' ? 'ACTIVE' : 'CLOSED'));
  // Up / down swap with the neighbour in the whole list: only when every type is on the screen.
  const order = !!d?.canManage && !archived && show === 'all';
  const dates = shown.some((r) => !r.openEnded);
  const forms = shown.some((r) => r.forms);
  type View = 'all' | 'open' | 'closed' | 'archived';
  const view: View = archived ? 'archived' : show;
  const seen = (label: string, n: number) => (
    <>
      {label}
      {archived || !d ? null : <small>{n}</small>}
    </>
  );
  const manage = !!d?.canManage;
  const columns: DataTableColumn<Row>[] = [
    {
      id: 'type',
      label: t('Donation type'),
      render: (r) => (
        <div className="flxdn-typecell">
          {order ? (
            <span className="flxdn-order">
              <Button variant="ghost" size="icon-xs" type="button" disabled={busy || r === shown[0]} onClick={() => move.mutate({ id: r.databaseId, up: true })} title={t('Move up')} aria-label={t('Move up') + ' · ' + r.title}>
                <ChevronUp aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="icon-xs" type="button" disabled={busy || r === shown[shown.length - 1]} onClick={() => move.mutate({ id: r.databaseId, up: false })} title={t('Move down')} aria-label={t('Move down') + ' · ' + r.title}>
                <ChevronDown aria-hidden="true" />
              </Button>
            </span>
          ) : null}
          <span className="flxdn-thumb" aria-hidden="true">
            {r.imageUrl ? <img alt="" src={r.imageUrl} loading="lazy" /> : (r.title.trim()[0] ?? '·').toLocaleUpperCase()}
          </span>
          <span className="flxpt-cell">
            {r.editUrl ? <Go href={r.editUrl}>{r.title}</Go> : <strong>{r.title}</strong>}
            <small>{r.category}</small>
          </span>
        </div>
      ),
    },
    {
      id: 'prices',
      label: t('Prices'),
      className: 'flxpt-block',
      render: (r) =>
        r.priceChips.length ? (
          <span className="flxdn-chips">
            {r.priceChips.map((c, i) => (
              <Badge key={i} variant={c.muted ? 'outline' : 'secondary'} className="flxdn-price">
                <span>{c.labels}</span>
                {c.amount ? <b>{c.amount}</b> : null}
              </Badge>
            ))}
          </span>
        ) : (
          '—'
        ),
    },
    {
      id: 'raised',
      label: t('Raised'),
      className: 'flxpt-num',
      render: (r) => (
        <Go className="flxdn-raised" href={r.listUrl}>
          {r.hasGoal ? (
            <>
              <Progress value={Math.min(100, Math.round(r.percent))} aria-label={t('Raised')} />
              <small>{r.progress}</small>
            </>
          ) : (
            <>
              <strong className="flxpt-amount">{r.progress}</strong>
              <small>{r.donors}</small>
            </>
          )}
        </Go>
      ),
    },
    ...(dates ? [{ id: 'dates', label: t('Dates'), render: (r: Row) => (r.openEnded ? '—' : r.dates) }] : []),
    ...(forms ? [{ id: 'forms', label: t('Forms'), render: (r: Row) => r.forms || '—' }] : []),
    {
      id: 'state',
      label: t('Status'),
      render: (r) => {
        const open = r.status === 'ACTIVE';
        return manage && r.status !== 'ARCHIVED' ? (
          <Check switch checked={open} disabled={busy} aria-label={open ? t('Close') : t('Open')} onChange={(on: boolean) => status.mutate({ id: r.databaseId, status: (on ? 'ACTIVE' : 'CLOSED') as FlxDonationTypeStatus })}>
            {r.stateLabel}
          </Check>
        ) : (
          <Pill tone={r.tone}>{r.stateLabel}</Pill>
        );
      },
    },
  ];
  if (manage) {
    columns.push({
      id: 'actions',
      label: t('Actions'),
      locked: true,
      render: (r) => (
        <div className="flxpt-row is-tight is-end">
          {r.editUrl ? (
            <Button variant="outline" size="sm" asChild>
              <Go href={r.editUrl}>{t('Edit')}</Go>
            </Button>
          ) : null}
          {r.status === 'ARCHIVED' ? (
            <Button variant="outline" size="sm" type="button" disabled={busy} onClick={() => status.mutate({ id: r.databaseId, status: 'CLOSED' as FlxDonationTypeStatus })}>
              <Undo2 aria-hidden="true" />
              {t('Restore')}
            </Button>
          ) : (
            <Button variant="ghost" size="icon-sm" type="button" disabled={busy} onClick={() => status.mutate({ id: r.databaseId, status: 'ARCHIVED' as FlxDonationTypeStatus })} title={t('Archive')} aria-label={t('Archive') + ' · ' + r.title}>
              <Archive aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    });
  }

  return (
    <Screen
      className="flxdn"
      width="wide"
      icon={host.appIcon}
      title={t('Donation types and campaigns')}
      subtitle={t('What people can give for: each type has its own prices and options, dates, goal and linked forms.')}
      actions={actions}
      notice={notice}
    >
      <Segmented<View>
        value={view}
        onValueChange={(v) => {
          setArchived(v === 'archived');
          if (v !== 'archived') setShow(v);
        }}
        options={[
          { value: 'all', label: seen(t('All'), all.length) },
          { value: 'open', label: seen(t('Open'), count('ACTIVE')) },
          { value: 'closed', label: seen(t('Closed'), count('CLOSED')) },
          { value: 'archived', label: t('Archive') },
        ]}
        aria-label={t('View')}
      />
      <DataTable
        id="flxb-types"
        label={t('Donation types and campaigns')}
        rows={shown}
        rowId={(r) => String(r.databaseId)}
        columns={columns}
        busy={q.isFetching || busy}
        rowClassName={(r) => (r.status === 'ACTIVE' ? '' : 'is-off')}
        status={
          !d ? (
            q.isError ? (
              <Failed retry={() => void q.refetch()} />
            ) : (
              <Loading />
            )
          ) : !shown.length ? (
            <EmptyBox
              icon={Flag}
              title={archived ? t('The archive is empty') : all.length ? t('No donation types in this view') : t('No donation types yet')}
              body={!archived && !all.length ? t('Create a type such as a general donation, a sapling or a kurban share, set its prices, and link the forms that collect for it.') : ''}
            />
          ) : undefined
        }
      />
      {d?.canManage && !archived && d.samples.length ? <Samples samples={d.samples} onDone={done} onFail={fail} /> : null}
    </Screen>
  );
}

function Samples({ samples, onDone, onFail }: { samples: { value: string; label: string }[]; onDone: (r: Res) => void; onFail: (e: Error) => void }) {
  const { t } = useDonate();
  const [key, setKey] = useState(samples[0]?.value ?? '');
  const load = useFlxMutation(FlxDonationTypeSamples, { onSuccess: (r) => onDone(r.flxDonationTypeSamples), onError: onFail });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (key) load.mutate({ key });
  };
  return (
    <Section title={t('Load sample types')} description={t('Adds ready-made types and categories that you can edit. Types whose sample price is 0 start closed until you set their prices.')}>
      <form className="flxpt-row" onSubmit={submit}>
        <SelectField value={key} onValueChange={setKey} aria-label={t('Sample set')} className="flxdn-pick">
          {samples.map((s) => (
            <SelectOption key={s.value} value={s.value}>
              {s.label}
            </SelectOption>
          ))}
        </SelectField>
        <Button variant="outline" type="submit" disabled={load.isPending}>
          <Ico name="plus" />
          {t('Load')}
        </Button>
      </form>
    </Section>
  );
}
