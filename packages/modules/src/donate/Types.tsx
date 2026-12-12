// Donation types: all, open or closed ones (counted) or the archive; order (up / down), an open / closed switch,
// archive and restore, and the sample sets. Options with one price share a chip; the dates and forms columns show
// only when a type has them. The type form (?edit=) is still the plugin's own page; its links open there. PHP preloads the
// list of the view in the address (FLXB_Admin::preload_types()).
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateDashboard, FlxDonateTypes, FlxDonationTypeMove, FlxDonationTypeSamples, FlxDonationTypeSetStatus } from '@fluxwp/graphql/operations';
import type { FlxDonateTypesQuery, FlxDonationTypeStatus } from '@fluxwp/graphql/types';
import { Check, Loading, Screen } from '@fluxwp/ui';
import { Badge, Button, Card, CardDescription, Label, NativeSelect, NativeSelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { donationBadgeVariant, Go, Ico, useDonate } from './shared';
import { Failed } from './Subscriptions';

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
  const seg = (on: boolean, label: string, n: number | null, go: () => void) => (
    <Button variant="ghost" size="sm" type="button" className={on ? 'is-on' : ''} aria-pressed={on} onClick={go}>
      {label}
      {n !== null ? <span className="flxdn-seg__n">{n}</span> : null}
    </Button>
  );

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
      <div className="flxdn-filters">
        <div className="flxdn-seg" role="group" aria-label={t('View')}>
          {seg(!archived && show === 'all', t('All'), archived || !d ? null : all.length, () => (setArchived(false), setShow('all')))}
          {seg(!archived && show === 'open', t('Open'), archived || !d ? null : count('ACTIVE'), () => (setArchived(false), setShow('open')))}
          {seg(!archived && show === 'closed', t('Closed'), archived || !d ? null : count('CLOSED'), () => (setArchived(false), setShow('closed')))}
          {seg(archived, t('Archive'), null, () => setArchived(true))}
        </div>
      </div>
      <Card aria-busy={q.isFetching || busy} className={'flxdn-panel' + ((q.isFetching && d) || busy ? ' is-busy' : '')}>
        {!d ? (
          q.isError ? (
            <Failed retry={() => void q.refetch()} />
          ) : (
            <Loading />
          )
        ) : !shown.length ? (
          <div className="flxdn-emptystate">
            <Ico name="flag" size={32} />
            <h2>{archived ? t('The archive is empty') : all.length ? t('No donation types in this view') : t('No donation types yet')}</h2>
            {!archived && !all.length ? <p>{t('Create a type such as a general donation, a sapling or a kurban share, set its prices, and link the forms that collect for it.')}</p> : null}
          </div>
        ) : (
          <div className="flxdn-tablewrap">
            <Table className="flxdn-table flxdn-table--types">
              <TableHeader>
                <TableRow>
                  {order ? (
                    <TableHead scope="col" className="flxdn-order">
                      <span className="screen-reader-text">{t('Order')}</span>
                    </TableHead>
                  ) : null}
                  <TableHead scope="col">{t('Donation type')}</TableHead>
                  <TableHead scope="col">{t('Prices')}</TableHead>
                  <TableHead scope="col" className="num">{t('Raised')}</TableHead>
                  {dates ? <TableHead scope="col">{t('Dates')}</TableHead> : null}
                  {forms ? <TableHead scope="col">{t('Forms')}</TableHead> : null}
                  <TableHead scope="col">{t('Status')}</TableHead>
                  {d.canManage ? (
                    <TableHead scope="col">
                      <span className="screen-reader-text">{t('Actions')}</span>
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((r, i) => (
                  <TypeRow
                    key={r.databaseId}
                    r={r}
                    order={order}
                    dates={dates}
                    forms={forms}
                    manage={d.canManage}
                    first={i === 0}
                    last={i === shown.length - 1}
                    busy={busy}
                    onMove={(up) => move.mutate({ id: r.databaseId, up })}
                    onStatus={(s) => status.mutate({ id: r.databaseId, status: s })}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
      {d?.canManage && !archived && d.samples.length ? <Samples samples={d.samples} onDone={done} onFail={fail} /> : null}
    </Screen>
  );
}

function TypeRow({
  r,
  order,
  dates,
  forms,
  manage,
  first,
  last,
  busy,
  onMove,
  onStatus,
}: {
  r: Row;
  order: boolean;
  dates: boolean;
  forms: boolean;
  manage: boolean;
  first: boolean;
  last: boolean;
  busy: boolean;
  onMove: (up: boolean) => void;
  onStatus: (s: FlxDonationTypeStatus) => void;
}) {
  const { t } = useDonate();
  const open = r.status === 'ACTIVE';
  const archived = r.status === 'ARCHIVED';
  return (
    <TableRow className={open ? 'is-open' : 'is-closed'}>
      {order ? (
        <TableCell className="flxdn-order">
          <span className="flxdn-orderbtns">
            <Button variant="ghost" size="icon" type="button" className="flxdn-iconbtn" disabled={busy || first} onClick={() => onMove(true)} title={t('Move up')}>
              <Ico name="up" size={14} />
              <span className="screen-reader-text">{t('Move up')}</span>
            </Button>
            <Button variant="ghost" size="icon" type="button" className="flxdn-iconbtn" disabled={busy || last} onClick={() => onMove(false)} title={t('Move down')}>
              <Ico name="down" size={14} />
              <span className="screen-reader-text">{t('Move down')}</span>
            </Button>
          </span>
        </TableCell>
      ) : null}
      <TableCell className="flxdn-col-main">
        <div className="flxdn-typecell">
          <span className="flxdn-typethumb" aria-hidden="true">
            {r.imageUrl ? <img alt="" src={r.imageUrl} loading="lazy" /> : (r.title.trim()[0] ?? '·').toLocaleUpperCase()}
          </span>
          <span className="flxdn-typecell__txt">
            {r.editUrl ? <Go href={r.editUrl}>{r.title}</Go> : <strong>{r.title}</strong>}
            <span className="flxdn-sub2">{r.category}</span>
          </span>
        </div>
      </TableCell>
      <TableCell className="flxdn-c-prices" data-label={t('Prices')}>
        <span className="flxdn-pricechips">
          {r.priceChips.length ? (
            r.priceChips.map((c, i) => (
              <span key={i} className={'flxdn-pricechip' + (c.muted ? ' is-muted' : '')}>
                <span className="flxdn-pricechip__l">{c.labels}</span>
                {c.amount ? <b>{c.amount}</b> : null}
              </span>
            ))
          ) : (
            <span className="flxdn-muted">—</span>
          )}
        </span>
      </TableCell>
      <TableCell className="flxdn-c-raised num" data-label={t('Raised')}>
        <Go className="flxdn-raised" href={r.listUrl}>
          {r.hasGoal ? (
            <>
              <span className="flxdn-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r.percent)}>
                <span style={{ width: Math.min(100, r.percent) + '%' }} />
              </span>
              <small>{r.progress}</small>
            </>
          ) : (
            <>
              <strong>{r.progress}</strong>
              <small>{r.donors}</small>
            </>
          )}
        </Go>
      </TableCell>
      {dates ? (
        <TableCell className="flxdn-col-date" data-label={t('Dates')}>
          <span>{r.openEnded ? '—' : r.dates}</span>
        </TableCell>
      ) : null}
      {forms ? (
        <TableCell className="flxdn-c-forms" data-label={t('Forms')}>
          <span>{r.forms || '—'}</span>
        </TableCell>
      ) : null}
      <TableCell className="flxdn-c-state" data-label={t('Status')}>
        {manage && !archived ? (
          <Check switch className="flxdn-stateswitch" checked={open} disabled={busy} aria-label={open ? t('Close') : t('Open')} onChange={(on: boolean) => onStatus(on ? 'ACTIVE' : 'CLOSED')}>
            <span className={'flxdn-state' + (open ? ' flxdn-state--' + r.tone.toLowerCase() : '')}>{r.stateLabel}</span>
          </Check>
        ) : (
          <Badge variant={donationBadgeVariant(r.tone)} radius="full">{r.stateLabel}</Badge>
        )}
      </TableCell>
      {manage ? (
        <TableCell className="flxdn-col-act">
          <div className="flxdn-actions">
            {r.editUrl ? (
              <Button variant="outline" size="sm" asChild>
                <Go href={r.editUrl}>{t('Edit')}</Go>
              </Button>
            ) : null}
            {archived ? (
              <Button variant="outline" size="sm" type="button" disabled={busy} onClick={() => onStatus('CLOSED')}>
                <Ico name="undo" size={14} />
                {t('Restore')}
              </Button>
            ) : (
              <Button variant="ghost" size="icon" type="button" className="flxdn-iconbtn flxdn-iconbtn--lg" disabled={busy} onClick={() => onStatus('ARCHIVED')} title={t('Archive')} aria-label={t('Archive')}>
                <Ico name="archive" size={15} />
              </Button>
            )}
          </div>
        </TableCell>
      ) : null}
    </TableRow>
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
    <details className="flxdn-card flxdn-card--samples">
      <summary className="flxdn-card__title">{t('Load sample types')}</summary>
      <CardDescription className="flxdn-card__hint">{t('Adds ready-made types and categories that you can edit. Types whose sample price is 0 start closed until you set their prices.')}</CardDescription>
      <form className="flxdn-filters flxdn-filters--flat" onSubmit={submit}>
        <Label className="screen-reader-text" htmlFor="flxdn-sample">
          {t('Sample set')}
        </Label>
        <NativeSelect id="flxdn-sample" value={key} onChange={(e) => setKey(e.target.value)}>
          {samples.map((s) => (
            <NativeSelectOption key={s.value} value={s.value}>
              {s.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button variant="outline" type="submit" disabled={load.isPending}>
          <Ico name="plus" />
          {t('Load')}
        </Button>
      </form>
    </details>
  );
}
