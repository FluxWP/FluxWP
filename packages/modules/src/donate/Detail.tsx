// Donation page: summary strip, receipt awaiting approval, and the movable boxes (items, payment, contacts,
// history, donor, referral, manage, order notes) in the person's order. Boxes of other plugins (the
// WooCommerce order boxes, Flux POS…) are printed by PHP as hidden "islands" and moved into their place
// here, so their own forms and scripts keep working. Every write of this page is a GraphQL mutation.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, ChevronDown, ChevronUp, Ellipsis, Eye, GripVertical, Heart, Minus, Plus, ReceiptText, Trash2, Undo2 } from 'lucide-react';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxDonateDashboard,
  FlxDonateDetail,
  FlxDonateDonations,
  FlxDonationApprove,
  FlxDonationCertificates,
  FlxDonationLayoutSave,
  FlxDonationNoteAdd,
  FlxDonationNoteDelete,
  FlxDonationRefund,
  FlxDonationReject,
  FlxDonationSaveNames,
  FlxDonationSetReferral,
  FlxDonationSetStatus,
  FlxDonationsBulk,
} from '@fluxwp/graphql/operations';
import type { FlxDonateDetailQuery } from '@fluxwp/graphql/types';
import { Avatar, Check, Loading, sanitizeHtml, Screen } from '@fluxwp/ui';
import {
  Badge,
  Button,
  DialogClose,
  Field,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SelectField,
  SelectOption,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from '@fluxwp/ui/reui';
import { FlxStoreRecording } from '@fluxwp/graphql/screen';
import { useHost } from '../host';
import { ConfirmDialog, EmptyBox, FieldGroup, Note, Section } from '../parts';
import { DonateCtx, Facts, Failed, Go, Pill, useBackButton, useDonate, type Notice } from './shared';
import { ProxyLater } from './ProxyLater';
import { PrintReceipt, ReceiptPreview, receiptKind } from './ReceiptPreview';

type D = NonNullable<FlxDonateDetailQuery['flxDonationDetail']>;
type Fact = D['hero'][number];
type Island = D['islands'][number];
type Col = 'main' | 'side';
type Layout = { main: string[]; side: string[]; closed: string[] };
type Res = { message?: string | null; ok?: boolean | null; errors?: { message: string }[] | null } | null | undefined;

/** Boxes of this page in their default column. */
const OWN: { id: string; col: Col }[] = [
  { id: 'lines', col: 'main' },
  { id: 'payment', col: 'main' },
  { id: 'contacts', col: 'main' },
  { id: 'history', col: 'main' },
  { id: 'donor', col: 'side' },
  { id: 'ref', col: 'side' },
  { id: 'manage', col: 'side' },
  { id: 'notes', col: 'side' },
];
/** Islands that are not boxes: printed after the boxes, or inside the payment card. */
const BARE = new Set(['wc-save', 'xtabs', 'money']);

export function Detail({ id, notice }: { id: number; notice: ReactNode }) {
  const host = useHost();
  const { t } = useDonate();
  const q = useFlxQuery(FlxDonateDetail, { id });
  const d = q.data?.flxDonationDetail;
  const back = useBackButton('admin.php?page=flxb-donations', t('Donations'));
  // The islands are printed with the page only: keep the first list (a refetch has none).
  const islands = useRef<Island[] | null>(null);
  if (d && islands.current === null) islands.current = d.islands;

  if (!q.data) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Donations')} notice={notice}>
        {q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  if (!d) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Donation not found')} notice={notice} backButton={back}>
        <EmptyBox icon={Heart} title={t('Donation not found')} />
      </Screen>
    );
  }
  return <Page d={d} islands={islands.current ?? []} notice={notice} busy={q.isFetching} />;
}

/** Mutations of this page: the notice, then the page (and the list / dashboard) read again. */
function useDone() {
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  return useMemo(
    () => ({
      ok: (r: Res, then?: () => void) => {
        const err = r?.errors?.[0]?.message;
        if (err) {
          told({ kind: 'error', text: err });
          return;
        }
        if (r?.message) told({ kind: 'ok', text: r.message });
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateDetail) });
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateDonations) });
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateDashboard) });
        then?.();
      },
      fail: (e: Error) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
    }),
    [qc, scope, t, told],
  );
}

type Ask = { title: string; text: string; label: string; danger?: boolean; run: () => void };

function Page({ d, islands, notice, busy }: { d: D; islands: Island[]; notice: ReactNode; busy: boolean }) {
  const host = useHost();
  const { t } = useDonate();
  const done = useDone();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [rejecting, setRejecting] = useState(false);

  const approve = useFlxMutation(FlxDonationApprove, { onSuccess: (r) => done.ok(r.flxDonationApprove), onError: done.fail, onSettled: () => setAsk(null) });

  const back = useBackButton(d.listUrl || 'admin.php?page=flxb-donations', t('Donations'));
  const askApprove = () =>
    setAsk({
      title: t('Approve'),
      text: t('Has the payment reached the bank? When you confirm, the certificate is made and sent to the donor.'),
      label: t('Approve'),
      run: () => approve.mutate({ id: d.databaseId }),
    });

  return (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={d.title} subtitle={d.date} backButton={back} actions={d.receiptUrl ? <PrintReceipt url={d.receiptUrl} /> : null} notice={notice}>
      <section className="flxdn-hero" aria-label={t('Summary')} aria-busy={busy}>
        <HeroFacts facts={d.hero} />
      </section>

      {d.approval ? (
        <Section
          title={d.approval.title}
          description={d.approval.hint}
          actions={
            d.approval.canAct ? (
              <>
                <Button type="button" variant="outline" onClick={() => setRejecting(true)}>
                  {t('Reject')}
                </Button>
                <Button type="button" onClick={askApprove}>
                  {t('Approve')}
                </Button>
              </>
            ) : null
          }
        >
          {d.approval.receipts.length ? (
            <ul className="flxdn-receipts">
              {d.approval.receipts.map((r) => (
                <li key={r.url}>
                  <ReceiptPreview
                    file={r}
                    actions={
                      d.approval?.canAct ? (
                        <>
                          <DialogClose asChild>
                            <Button type="button" variant="outline" onClick={() => setRejecting(true)}>
                              {t('Reject')}
                            </Button>
                          </DialogClose>
                          <DialogClose asChild>
                            <Button type="button" onClick={askApprove}>
                              {t('Approve')}
                            </Button>
                          </DialogClose>
                        </>
                      ) : null
                    }
                  >
                    <Button type="button" variant="outline" size={null} className="flxdn-receipts__file">
                      <Badge variant="secondary" aria-hidden="true">
                        {{ pdf: 'PDF', image: 'IMG', video: 'VID', audio: 'AUD', file: 'DOC' }[receiptKind(r)]}
                      </Badge>
                      <span className="flxpt-cell">
                        <b>{r.name}</b>
                        {r.meta ? <small>{r.meta}</small> : null}
                      </span>
                      <span className="flxdn-receipts__go">
                        <Eye size={16} aria-hidden="true" /> {t('Preview')}
                      </span>
                    </Button>
                  </ReceiptPreview>
                  {r.warn ? <Note kind="warn">{r.warn}</Note> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="flxpt-muted">{t('No receipt uploaded yet. Check the bank account before approving.')}</p>
          )}
        </Section>
      ) : null}

      <Boxes d={d} islands={islands} setAsk={setAsk} />

      {islands
        .filter((i) => i.id === 'wc-save' || i.id === 'xtabs')
        .map((i) => (
          <IslandNode key={i.id} id={i.id} />
        ))}

      {rejecting && d.approval ? <Reject d={d} onClose={() => setRejecting(false)} /> : null}

      {ask ? <Confirm ask={ask} onClose={() => setAsk(null)} busy={approve.isPending} /> : null}
    </Screen>
  );
}

function Confirm({ ask, onClose, busy }: { ask: Ask; onClose: () => void; busy?: boolean }) {
  const { t } = useDonate();
  const [sent, setSent] = useState(false);
  return (
    <ConfirmDialog
      title={ask.title}
      text={ask.text}
      cancel={t('Cancel')}
      action={ask.label}
      safe={!ask.danger}
      busy={!!busy || sent}
      onConfirm={() => {
        setSent(true);
        ask.run();
      }}
      onClose={onClose}
    />
  );
}

function Reject({ d, onClose }: { d: D; onClose: () => void }) {
  const { t } = useDonate();
  const done = useDone();
  const [reason, setReason] = useState('');
  const [notify, setNotify] = useState(true);
  const m = useFlxMutation(FlxDonationReject, { onSuccess: (r) => done.ok(r.flxDonationReject, onClose), onError: done.fail });
  const to = d.approval?.notifyTo ?? '';
  return (
    <ConfirmDialog
      title={t('Reject the payment')}
      text={t('The donation is canceled. The donor can make a new one.')}
      cancel={t('Cancel')}
      action={t('Reject')}
      busy={m.isPending}
      disabled={!reason.trim()}
      onConfirm={() => m.mutate({ id: d.databaseId, reason: reason.trim(), notify: to ? notify : false })}
      onClose={onClose}
    >
      <Field label={t('Reason (sent to the donor)')}>
        <Textarea rows={4} required maxLength={600} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('e.g. The recipient name on the receipt does not match our account.')} />
      </Field>
      {to ? (
        <Check checked={notify} onChange={setNotify}>
          {t('Tell the donor (%s)', to)}
        </Check>
      ) : (
        <p className="flxpt-muted">{t('The donor has no phone or e-mail; the reason is only kept on the order.')}</p>
      )}
    </ConfirmDialog>
  );
}

function HeroFacts({ facts }: { facts: Fact[] }) {
  return <Facts className="is-tiles" rows={facts.map((f) => ({ label: f.label, value: <FactView f={f} /> }))} />;
}

/** One fact: plain text, code, a pill or a chip, with its link. */
function FactView({ f }: { f: Fact }) {
  let body: ReactNode = f.text;
  if (f.look === 'pill') body = <Pill tone={f.tone}>{f.text}</Pill>;
  else if (f.look === 'code') body = <code>{f.text}</code>;
  else if (f.look === 'strong') body = <strong>{f.text}</strong>;
  else if (f.look === 'muted') body = <span className="flxpt-muted">{f.text}</span>;
  else if (f.look === 'chip' || f.look === 'chip-donor')
    body = (
      <Badge variant={f.look === 'chip-donor' ? 'primary-light' : 'info-light'} title={f.hint || undefined}>
        {f.text}
      </Badge>
    );
  if (f.url) {
    return /^https?:/i.test(f.url) && !f.url.includes('/wp-admin/') ? (
      <a href={f.url} target="_blank" rel="noopener noreferrer" title={f.hint || undefined}>
        {body}
      </a>
    ) : (
      <Go href={f.url} title={f.hint || undefined}>
        {body}
      </Go>
    );
  }
  return <>{body}</>;
}

/* ---------- Boxes ---------- */

function arrange(ids: { id: string; col: Col }[], layout: Layout): Record<Col, string[]> {
  const known = new Map(ids.map((b) => [b.id, b.col]));
  const used = new Set<string>();
  const cols: Record<Col, string[]> = { main: [], side: [] };
  for (const col of ['main', 'side'] as Col[]) {
    for (const id of layout[col]) {
      if (known.has(id) && !used.has(id)) {
        cols[col].push(id);
        used.add(id);
      }
    }
  }
  for (const b of ids) if (!used.has(b.id)) cols[b.col].push(b.id);
  return cols;
}

function Boxes({ d, islands, setAsk }: { d: D; islands: Island[]; setAsk: (a: Ask | null) => void }) {
  const { t } = useDonate();
  const save = useFlxMutation(FlxDonationLayoutSave);
  const shown = useMemo(() => {
    const own = OWN.filter((b) => {
      if (b.id === 'contacts') return d.contacts.length > 0;
      if (b.id === 'history') return d.history.length > 0 || d.receipts.length > 0;
      if (b.id === 'ref') return !!d.referral;
      if (b.id === 'manage') return !!d.manage;
      if (b.id === 'notes') return !!d.notes;
      return true;
    });
    return [...own, ...islands.filter((i) => !BARE.has(i.id)).map((i) => ({ id: i.id, col: (i.col === 'side' ? 'side' : 'main') as Col }))];
  }, [d, islands]);
  const titles = useMemo(() => {
    const m: Record<string, string> = {
      lines: t('Items'),
      payment: d.payment.title,
      contacts: t('Contacts of the people on whose behalf'),
      history: t('History'),
      donor: t('Donor'),
      ref: t('Referral'),
      manage: t('Manage'),
      notes: t('Order notes'),
    };
    for (const i of islands) m[i.id] = i.title;
    return m;
  }, [d.payment.title, islands, t]);

  const [layout, setLayout] = useState<Layout>(() => ({ main: [...d.layout.main], side: [...d.layout.side], closed: [...d.layout.closed] }));
  const cols = useMemo(() => arrange(shown, layout), [shown, layout]);
  const [moved, setMoved] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const closed = new Set(layout.closed);

  const commit = (next: Record<Col, string[]>, nextClosed: string[]) => {
    // Boxes not on this page now keep their place for gifts that have them.
    const keep = (col: Col) => [...next[col], ...layout[col].filter((x) => !shown.some((b) => b.id === x) && !next.main.includes(x) && !next.side.includes(x))];
    const l: Layout = { main: keep('main'), side: keep('side'), closed: nextClosed };
    setLayout(l);
    save.mutate(l);
  };
  const move = (id: string, dir: -1 | 1) => {
    const col: Col = cols.main.includes(id) ? 'main' : 'side';
    const list = [...cols[col]];
    const i = list.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j] as string, list[i] as string];
    commit({ ...cols, [col]: list }, layout.closed);
    setMoved(id);
  };
  const fold = (id: string) => commit(cols, closed.has(id) ? layout.closed.filter((x) => x !== id) : [...layout.closed, id]);
  useEffect(() => {
    if (!moved) return;
    const tm = setTimeout(() => setMoved(null), 700);
    return () => clearTimeout(tm);
  }, [moved]);

  const dropOn = (col: Col) => (e: DragEvent<HTMLDivElement>) => {
    if (!drag) return;
    e.preventDefault();
    const target = e.currentTarget;
    const others = Array.from(target.querySelectorAll<HTMLElement>(':scope > .flxdn-box')).filter((b) => b.dataset.box !== drag);
    let at = others.length;
    others.some((b, i) => {
      const r = b.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) {
        at = i;
        return true;
      }
      return false;
    });
    const next: Record<Col, string[]> = { main: cols.main.filter((x) => x !== drag), side: cols.side.filter((x) => x !== drag) };
    const ids = others.map((b) => b.dataset.box as string);
    next[col] = [...ids.slice(0, at), drag, ...ids.slice(at)];
    setDrag(null);
    commit(next, layout.closed);
    setMoved(drag);
  };

  const body = (id: string): ReactNode => {
    switch (id) {
      case 'lines':
        return <LinesCard d={d} />;
      case 'payment':
        return <PaymentCard d={d} islands={islands} setAsk={setAsk} />;
      case 'contacts':
        return <ContactsCard d={d} />;
      case 'history':
        return <HistoryCard d={d} />;
      case 'donor':
        return <DonorCard d={d} />;
      case 'ref':
        return <RefCard d={d} />;
      case 'manage':
        return <ManageCard d={d} setAsk={setAsk} />;
      case 'notes':
        return <NotesCard d={d} setAsk={setAsk} />;
      default:
        return <IslandNode id={id} />;
    }
  };

  return (
    <div className={'flxdn-grid is-wide flxdn-boxes' + (drag ? ' is-dragging' : '')}>
      {(['main', 'side'] as Col[]).map((col) => (
        <div key={col} className="flxpt-stack" data-col={col} onDragOver={(e) => drag && e.preventDefault()} onDrop={dropOn(col)}>
          {cols[col].map((id, i) => (
            <div
              key={id}
              data-box={id}
              className={'flxdn-box' + (closed.has(id) ? ' is-closed' : '') + (moved === id ? ' is-moved' : '') + (drag === id ? ' is-dragging' : '')}
              draggable={drag === id}
              onDragEnd={() => setDrag(null)}
            >
              <div className="flxdn-box__tools" role="group" aria-label={t('Box: %s', titles[id] ?? id)}>
                <Button variant="ghost" size="icon-xs" type="button" className="flxdn-box__grip" aria-hidden="true" tabIndex={-1} title={t('Drag to move')} onMouseDown={() => setDrag(id)} onMouseUp={() => setDrag(null)}>
                  <GripVertical />
                </Button>
                <Button variant="ghost" size="icon-xs" type="button" disabled={i === 0} aria-label={t('Move up')} title={t('Move up')} onClick={() => move(id, -1)}>
                  <ChevronUp aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="icon-xs" type="button" disabled={i === cols[col].length - 1} aria-label={t('Move down')} title={t('Move down')} onClick={() => move(id, 1)}>
                  <ChevronDown aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="icon-xs" type="button" aria-expanded={!closed.has(id)} aria-label={t('Fold or unfold')} title={t('Fold or unfold')} onClick={() => fold(id)}>
                  {closed.has(id) ? <Plus aria-hidden="true" /> : <Minus aria-hidden="true" />}
                </Button>
              </div>
              {body(id)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Moves the island printed by PHP into this box; it goes back to the hidden container when the box goes. */
export function IslandNode({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = typeof document !== 'undefined' ? document.querySelector<HTMLElement>(`[data-flxdn-island="${CSS.escape(id)}"]`) : null;
    const home = el?.parentElement ?? null;
    const box = ref.current;
    if (!el || !box) return;
    box.appendChild(el);
    return () => {
      if (home && el.parentElement === box) home.appendChild(el);
    };
  }, [id]);
  return <div ref={ref} className="flxdn-islandslot" />;
}

/* ---------- Items ---------- */

type SortKey = 'name' | 'unit' | 'qty' | 'total';

function LinesCard({ d }: { d: D }) {
  const { t } = useDonate();
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 } | null>(null);
  const rows = useMemo(() => {
    const r = [...d.lines.rows];
    if (sort) r.sort((a, b) => (sort.k === 'name' ? a.name.localeCompare(b.name) : a[sort.k] - b[sort.k]) * sort.dir);
    return r;
  }, [d.lines.rows, sort]);
  const th = (k: SortKey, label: string, num?: boolean) => {
    const on = sort?.k === k;
    const Icon = !on ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown;
    return (
      <TableHead scope="col" className={num ? 'flxpt-num' : undefined} aria-sort={on ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
        <Button variant="ghost" size={null} type="button" className="flxdn-sort" onClick={() => setSort(on && sort.dir === 1 ? { k, dir: -1 } : { k, dir: 1 })}>
          {label}
          <Icon size={13} aria-hidden="true" />
        </Button>
      </TableHead>
    );
  };
  const [names, setNames] = useState(false);
  return (
    <Section title={t('Items')} description={d.lines.hint}>
      <Table className="flxdn-items">
        <TableHeader>
          <TableRow>
            {th('name', t('Item'))}
            {th('unit', t('Unit price'), true)}
            {th('qty', t('Quantity'), true)}
            {th('total', t('Total'), true)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i} data-state={r.current && rows.length > 1 ? 'selected' : undefined}>
              <TableCell>
                <div className="flxpt-person">
                  {r.image ? (
                    <img className="flxdn-thumb" src={r.image} alt="" loading="lazy" />
                  ) : (
                    <span className="flxdn-thumb" aria-hidden="true">
                      <Heart size={18} />
                    </span>
                  )}
                  <div className="flxpt-cell">
                    <span className="flxpt-row">
                      {r.current ? <b>{r.name}</b> : r.url ? <Go href={r.url}>{r.name}</Go> : r.name}
                      {r.current && rows.length > 1 ? <Badge variant="outline">{t('this page')}</Badge> : null}
                      {r.statusLabel ? <Pill tone={r.tone}>{r.statusLabel}</Pill> : null}
                    </span>
                    {r.bits.map((b, j) => (
                      <small key={j}>
                        {b.label.replace(/:$/, '')}: <b>{b.text}</b>
                      </small>
                    ))}
                    {r.share ? (
                      <span className="flxpt-row">
                        <small>{t('Kurban share')}</small>
                        <Go href={r.share.url}>
                          <code>{r.share.code}</code>
                        </Go>
                        <Pill tone={r.share.tone}>{r.share.statusLabel}</Pill>
                        {r.share.place ? <small>{r.share.place}</small> : null}
                      </span>
                    ) : null}
                  </div>
                </div>
              </TableCell>
              <TableCell className="flxpt-num flxpt-nowrap">{r.unitLabel}</TableCell>
              <TableCell className="flxpt-num flxpt-nowrap">{r.qtyLabel}</TableCell>
              <TableCell className="flxpt-num">
                <span className="flxpt-amount">{r.totalLabel}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flxdn-totals">
        <Totals rows={d.lines.totals.lines} />
        <Totals rows={d.lines.totals.paid} />
        {d.lines.totals.via ? <small>{d.lines.totals.via}</small> : null}
      </div>
      {d.lines.names?.length ? (
        <>
          <Button variant="outline" size="sm" type="button" className="flxdn-start" aria-expanded={names} onClick={() => setNames((v) => !v)}>
            {names ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />} {t('Edit names')}
          </Button>
          {names ? <NameEditor d={d} names={d.lines.names} /> : null}
        </>
      ) : null}
    </Section>
  );
}

function Totals({ rows }: { rows: { label: string; value: string; look: string }[] }) {
  if (!rows.length) return null;
  return (
    <dl>
      {rows.map((l, i) => (
        <div key={i} data-look={l.look || undefined}>
          <dt>{l.label}</dt>
          <dd>{l.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------- Payment ---------- */

function PaymentCard({ d, islands, setAsk }: { d: D; islands: Island[]; setAsk: (a: Ask | null) => void }) {
  const { t } = useDonate();
  const done = useDone();
  const p = d.payment;
  const [refund, setRefund] = useState(false);
  const [proxy, setProxy] = useState(false);
  const certs = useFlxMutation(FlxDonationCertificates, { onSuccess: (r) => done.ok(r.flxDonationCertificates), onError: done.fail, onSettled: () => setAsk(null) });
  const money = islands.some((i) => i.id === 'money');
  const menu = p.menu;
  const more =
    menu || money ? (
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="icon-sm" type="button" aria-label={t('More actions')} title={t('More actions')}>
            <Ellipsis aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="flxdn-more">
          {menu ? (
            <Button variant="ghost" size="sm" asChild>
              <a href={menu.orderUrl}>
                <ReceiptText aria-hidden="true" /> {menu.orderLabel}
              </a>
            </Button>
          ) : null}
          {menu?.refund ? (
            <Button variant="ghost" size="sm" type="button" onClick={() => setRefund(true)}>
              <Undo2 aria-hidden="true" /> {menu.refund.label}…
            </Button>
          ) : null}
          {money ? <IslandNode id="money" /> : null}
        </PopoverContent>
      </Popover>
    ) : null;
  return (
    <Section
      title={p.title}
      actions={
        <>
          <Pill tone={p.recurring ? 'recurring' : 'muted'}>{p.kindLabel}</Pill>
          <Pill tone={p.tone}>{p.statusLabel}</Pill>
          {more}
        </>
      }
    >
      <Facts rows={p.facts.filter((f) => f.text !== '' && f.text !== '—').map((f) => ({ label: f.label, value: <FactView f={f} /> }))} />
      {p.proxyMissing && p.canProxy ? (
        proxy ? (
          <ProxyLater donationId={d.databaseId} onCancel={() => setProxy(false)} onSaved={() => (setProxy(false), done.ok({}))} />
        ) : (
          <Note
            kind="warn"
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => setProxy(true)}>
                {t('I took the proxy')}
              </Button>
            }
          >
            {t('The proxy (vekâlet) is not given yet. Items cannot go to a partner without it.')}
          </Note>
        )
      ) : null}
      {p.certificates.length ? (
        <FieldGroup title={p.certificates.length > 1 ? t('Certificates') : t('Certificate')}>
          <ul className="flxdn-lines">
            {p.certificates.map((c) => (
              <li key={c.label}>
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener noreferrer">
                    {c.label}
                  </a>
                ) : (
                  <code>{c.label}</code>
                )}
                {c.revoked ? <Badge variant="secondary">{t('revoked')}</Badge> : null}
              </li>
            ))}
          </ul>
          {p.canCertificates ? (
            <div className="flxpt-row">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setAsk({
                    title: t('Make the certificates again'),
                    text: t('The current certificates are revoked and new ones are made, one for each name. They are not sent until you press "Send the certificates".'),
                    label: t('Make the certificates again'),
                    run: () => certs.mutate({ id: d.databaseId, action: 'REMAKE' }),
                  })
                }
              >
                {t('Make the certificates again')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setAsk({
                    title: t('Send the certificates'),
                    text: t('Send the certificates to the donor now?'),
                    label: t('Send the certificates'),
                    run: () => certs.mutate({ id: d.databaseId, action: 'SEND' }),
                  })
                }
              >
                {t('Send the certificates')}
              </Button>
            </div>
          ) : null}
        </FieldGroup>
      ) : null}
      {p.note ? (
        <FieldGroup title={t('Notes')}>
          <p className="flxdn-pre">{p.note}</p>
        </FieldGroup>
      ) : null}
      {refund && menu?.refund ? <Refund d={d} offer={menu.refund} onClose={() => setRefund(false)} /> : null}
    </Section>
  );
}

function Refund({ d, offer, onClose }: { d: D; offer: NonNullable<NonNullable<D['payment']['menu']>['refund']>; onClose: () => void }) {
  const { t } = useDonate();
  const done = useDone();
  const [amount, setAmount] = useState(String(offer.max));
  const m = useFlxMutation(FlxDonationRefund, { onSuccess: (r) => done.ok(r.flxDonationRefund, onClose), onError: done.fail });
  const n = Number(amount.replace(',', '.'));
  const valid = Number.isFinite(n) && n > 0 && n <= offer.max + 0.004;
  return (
    <ConfirmDialog title={offer.label} text={offer.help} cancel={t('Cancel')} action={offer.label} busy={m.isPending} disabled={!valid} onConfirm={() => m.mutate({ id: d.databaseId, amount: n })} onClose={onClose}>
      <Field label={offer.field}>
        <Input type="number" min={0.01} max={offer.max} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
    </ConfirmDialog>
  );
}

/* ---------- Records ---------- */

function ContactsCard({ d }: { d: D }) {
  const { t } = useDonate();
  return (
    <Section title={t('Contacts of the people on whose behalf')} description={t('Given to the call center so they can be told when the donation is carried out.')}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{t('Name')}</TableHead>
            <TableHead scope="col">{t('Phone')}</TableHead>
            <TableHead scope="col">{t('E-mail')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {d.contacts.map((c, i) => (
            <TableRow key={i}>
              <TableCell>{c.name || '—'}</TableCell>
              <TableCell>{c.phone ? <a href={c.phoneUrl}>{c.phone}</a> : '—'}</TableCell>
              <TableCell>{c.email ? <a href={'mailto:' + c.email}>{c.email}</a> : '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  );
}

function HistoryCard({ d }: { d: D }) {
  const { t } = useDonate();
  return (
    <Section title={t('History')}>
      {d.receipts.length ? (
        <FieldGroup title={t('Receipts')}>
          <ul className="flxdn-lines">
            {d.receipts.map((r, i) => (
              <li key={i}>
                <ReceiptPreview file={r} />
                {r.meta ? <small>{r.meta}</small> : null}
              </li>
            ))}
          </ul>
        </FieldGroup>
      ) : null}
      {d.history.length ? (
        <ol className="flxdn-time">
          {d.history.map((h, i) => (
            <li key={i}>
              <time>{h.date}</time>
              <div className="flxpt-cell">
                <span>{h.text}</span>
                <small>{h.user}</small>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </Section>
  );
}

/* ---------- Side column ---------- */

function Person({ name, contact }: { name: string; contact: string[] }) {
  return (
    <div className="flxpt-person">
      <Avatar name={name} size={40} />
      <div className="flxpt-cell">
        <b>{name}</b>
        {contact.map((c) => (
          <small key={c}>{c}</small>
        ))}
      </div>
    </div>
  );
}

function DonorCard({ d }: { d: D }) {
  const { t } = useDonate();
  const p = d.donor;
  return (
    <Section title={t('Donor')}>
      {!p ? (
        <p className="flxpt-muted">{t('No contact details were given with this gift.')}</p>
      ) : (
        <>
          <Person name={p.name} contact={p.contact} />
          <Facts
            className="is-tiles"
            rows={[
              { label: t('Paid gifts'), value: p.paid },
              { label: t('Total'), value: p.total },
              { label: t('Waiting'), value: p.waiting },
            ]}
          />
          {p.cardUrl || p.chatUrl ? (
            <div className="flxpt-row">
              {p.cardUrl ? (
                <Button variant="outline" size="sm" asChild>
                  <Go href={p.cardUrl}>{t('Donor card')}</Go>
                </Button>
              ) : null}
              {p.chatUrl ? (
                <Button variant="outline" size="sm" asChild>
                  <Go href={p.chatUrl}>{t('Open chat')}</Go>
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </Section>
  );
}

function RefCard({ d }: { d: D }) {
  const { t } = useDonate();
  const r = d.referral;
  if (!r) return null;
  return (
    <Section title={t('Referral')}>
      {r.person ? (
        <Person name={r.person.name} contact={r.person.contact} />
      ) : (
        <>
          <p className="flxpt-muted">{t('This gift has no referral.')}</p>
          {r.hint ? <Note>{r.hint}</Note> : null}
        </>
      )}
      {r.canEdit ? <ReferralEditor d={d} referral={r} /> : null}
    </Section>
  );
}

function ManageCard({ d, setAsk }: { d: D; setAsk: (a: Ask | null) => void }) {
  const host = useHost();
  const { t } = useDonate();
  const done = useDone();
  const m = d.manage;
  const bulk = useFlxMutation(FlxDonationsBulk, {
    onSuccess: (r, v) => done.ok(r.flxDonationsBulk, () => v.action !== 'RESTORE' && host.openUrl(d.listUrl)),
    onError: done.fail,
    onSettled: () => setAsk(null),
  });
  if (!m) return null;
  const run = (action: 'TRASH' | 'RESTORE' | 'DELETE') => bulk.mutate({ ids: [d.databaseId], action });
  return (
    <Section title={t('Manage')} description={m.multi ? t('This gift is one basket: every item in it changes together.') : undefined}>
      {m.statuses.length ? <StatusEditor d={d} manage={m} setAsk={setAsk} /> : null}
      <div className="flxpt-row">
        {m.trashed ? (
          <Button type="button" variant="outline" size="sm" disabled={bulk.isPending} onClick={() => run('RESTORE')}>
            <Undo2 aria-hidden="true" /> {t('Restore')}
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={() => setAsk({ title: t('Move to trash'), text: m.trashConfirm, label: t('Move to trash'), run: () => run('TRASH') })}>
            <Trash2 aria-hidden="true" /> {t('Move to trash')}
          </Button>
        )}
        {m.canDelete ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setAsk({ title: t('Delete permanently'), text: t('Delete this gift permanently? This cannot be undone.'), label: t('Delete permanently'), danger: true, run: () => run('DELETE') })}
          >
            {t('Delete permanently')}
          </Button>
        ) : null}
      </div>
    </Section>
  );
}

function NotesCard({ d, setAsk }: { d: D; setAsk: (a: Ask | null) => void }) {
  const { t } = useDonate();
  const done = useDone();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<'private' | 'customer'>('private');
  const add = useFlxMutation(FlxDonationNoteAdd, {
    onSuccess: (r) =>
      done.ok(r.flxDonationNoteAdd, () => {
        setText('');
        setKind('private');
      }),
    onError: done.fail,
  });
  const del = useFlxMutation(FlxDonationNoteDelete, { onSuccess: (r) => done.ok(r.flxDonationNoteDelete), onError: done.fail, onSettled: () => setAsk(null) });
  if (!d.notes) return null;
  return (
    <Section title={t('Order notes')}>
      {d.notes.items.length ? (
        <ul className="flxdn-notes">
          {d.notes.items.map((n) => (
            <li key={n.id} data-kind={n.customer ? 'customer' : n.system ? 'system' : undefined}>
              <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(n.html) }} />
              <small>
                {n.meta}
                {n.customer ? ' · ' + t('to the donor') : ''}
              </small>
              <Button
                variant="ghost"
                size="icon-xs"
                type="button"
                title={t('Delete')}
                aria-label={t('Delete') + ' · ' + n.meta}
                onClick={() => setAsk({ title: t('Delete'), text: t('Delete this note?'), label: t('Delete'), danger: true, run: () => del.mutate({ id: d.databaseId, noteId: n.id }) })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flxpt-muted">{t('No notes yet.')}</p>
      )}
      <form
        className="flxpt-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) add.mutate({ id: d.databaseId, text: text.trim(), customer: kind === 'customer' });
        }}
      >
        <Textarea rows={3} required aria-label={t('Add note')} value={text} placeholder={t('Add a note…')} onChange={(e) => setText(e.target.value)} />
        <div className="flxdn-inline">
          <SelectField aria-label={t('Note type')} value={kind} onValueChange={(next) => setKind(next === 'customer' ? 'customer' : 'private')}>
            <SelectOption value="private">{t('Private note')}</SelectOption>
            <SelectOption value="customer">{t('Note to the donor (sent by e-mail)')}</SelectOption>
          </SelectField>
          <Button type="submit" variant="outline" disabled={add.isPending || !text.trim()}>
            {t('Add')}
          </Button>
        </div>
      </form>
    </Section>
  );
}

export type DonationTarget = { id: number; url: string; trigger: HTMLElement | null };

/** Opened only on demand. Never teach the list preload a particular donor's detail query. */
export function DonationSheet({ target, onClose }: { target: DonationTarget; onClose: () => void }) {
  const ctx = useDonate();
  const [notice, setNotice] = useState<Notice | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <Sheet defaultOpen>
      <SheetContent
        side="right"
        panelSize="lg"
        className="flxpt-sheet"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          title.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (target.trigger?.isConnected) target.trigger.focus({ preventScroll: true });
          else document.querySelector<HTMLElement>('.flxdn-listscreen input[type=search]')?.focus({ preventScroll: true });
          onClose();
        }}
      >
        <FlxStoreRecording.Provider value={undefined}>
          <DonateCtx.Provider value={{ ...ctx, told: setNotice }}>
            <SheetDetail target={target} notice={notice} title={title} />
          </DonateCtx.Provider>
        </FlxStoreRecording.Provider>
      </SheetContent>
    </Sheet>
  );
}

function SheetDetail({ target, notice, title }: { target: DonationTarget; notice: Notice | null; title: React.RefObject<HTMLHeadingElement | null> }) {
  const { t } = useDonate();
  const q = useFlxQuery(FlxDonateDetail, { id: target.id });
  const d = q.data?.flxDonationDetail;
  const m = d?.manage;
  return (
    <>
      <SheetHeader>
        <SheetTitle ref={title} tabIndex={-1}>{d?.title || t('Donation')}</SheetTitle>
        <SheetDescription>#{target.id}{d ? ' · ' + d.date + ' · ' + d.kindLabel : ''}</SheetDescription>
      </SheetHeader>
      <div className="flxpt-sheet__body flxpt-stack" aria-busy={q.isFetching}>
        {q.isError ? (
          <Failed retry={() => void q.refetch()} />
        ) : !q.data ? (
          <Loading />
        ) : !d ? (
          <p role="status">{t('Donation not found')}</p>
        ) : (
          <>
            <HeroFacts facts={d.hero} />
            {d.approval ? (
              <Section title={d.approval.title} description={d.approval.hint} actions={d.approval.canAct ? <Go href={target.url}>{t('Review')}</Go> : null}>
                {d.approval.receipts.length ? <Receipts items={d.approval.receipts} /> : <p className="flxpt-muted">{t('No receipt uploaded yet. Check the bank account before approving.')}</p>}
              </Section>
            ) : null}
            {d.receipts.length ? (
              <Section title={t('Receipts')}>
                <Receipts items={d.receipts} />
              </Section>
            ) : null}
            {d.lines.rows.length ? (
              <Table aria-label={t('Items')}>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{t('Item')}</TableHead>
                    <TableHead scope="col" className="flxpt-num">
                      {t('Quantity')}
                    </TableHead>
                    <TableHead scope="col" className="flxpt-num">
                      {t('Total')}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.lines.rows.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell>{r.name}</TableCell>
                      <TableCell className="flxpt-num">{r.qtyLabel}</TableCell>
                      <TableCell className="flxpt-num">
                        <span className="flxpt-amount">{r.totalLabel}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
            {m?.statuses.length || d.referral?.canEdit || d.lines.names?.length ? (
              <Section title={t('Manage')} description={m?.statuses.length && m.multi ? t('This gift is one basket: every item in it changes together.') : undefined}>
                <fieldset disabled={q.isFetching} className="flxpt-stack flxdn-fieldset">
                  {m?.statuses.length ? <StatusEditor d={d} manage={m} /> : null}
                  {d.referral?.canEdit ? <ReferralEditor d={d} referral={d.referral} /> : null}
                  {d.lines.names?.length ? <NameEditor d={d} names={d.lines.names} /> : null}
                </fieldset>
              </Section>
            ) : null}
          </>
        )}
      </div>
      {notice ? <Note kind={notice.kind === 'error' ? 'bad' : 'ok'}>{notice.text}</Note> : null}
      <SheetFooter className="flxpt-sheet__foot">
        <SheetClose asChild>
          <Button type="button" variant="outline">
            {t('Close')}
          </Button>
        </SheetClose>
        {d?.receiptUrl ? <PrintReceipt url={d.receiptUrl} /> : null}
        <Button asChild>
          <Go href={target.url}>
            {t('Donation page')} <ArrowUpRight size={15} aria-hidden="true" />
          </Go>
        </Button>
      </SheetFooter>
    </>
  );
}

function Receipts({ items }: { items: { name: string; url: string; meta: string; warn?: string | null }[] }) {
  return (
    <ul className="flxdn-lines">
      {items.map((r, i) => (
        <li key={r.url + i}>
          <ReceiptPreview file={r} />
          {r.meta ? <small>{r.meta}</small> : null}
          {r.warn ? <Note kind="warn">{r.warn}</Note> : null}
        </li>
      ))}
    </ul>
  );
}

/** The full page has its own confirmation modal. Keep sheet confirmations inside its focus trap. */
function StatusEditor({ d, manage, setAsk }: { d: D; manage: NonNullable<D['manage']>; setAsk?: (a: Ask | null) => void }) {
  const { t } = useDonate();
  const done = useDone();
  const [status, setStatus] = useState('');
  const [confirm, setConfirm] = useState(false);
  const st = useFlxMutation(FlxDonationSetStatus, {
    onSuccess: (r) => done.ok(r.flxDonationSetStatus, () => setStatus('')),
    onError: done.fail,
    onSettled: () => { setAsk?.(null); setConfirm(false); },
  });
  const choice = manage.statuses.find((s) => s.value === status);
  const save = () => { if (choice && !st.isPending) st.mutate({ id: d.databaseId, status: choice.value }); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!choice || st.isPending) return;
    if (setAsk) setAsk({ title: t('Change status'), text: manage.statusConfirm, label: t('Change status'), run: save });
    else setConfirm(true);
  };
  return (
    <form className="flxdn-inline" onSubmit={submit}>
      <Field label={t('Status')}>
        <SelectField
          value={choice?.value || ''}
          required
          disabled={st.isPending}
          onValueChange={(next) => {
            setConfirm(false);
            setStatus(next);
          }}
        >
          <SelectOption value="" disabled>
            {d.statusLabel}
          </SelectOption>
          {manage.statuses.map((s) => (
            <SelectOption key={s.value} value={s.value}>
              {s.label}
            </SelectOption>
          ))}
        </SelectField>
      </Field>
      {confirm && choice ? (
        <Note kind="warn" role="alert" className="flxdn-inline__ask">
          <p>
            <b>{choice.label}</b> · {manage.statusConfirm}
          </p>
          <div className="flxpt-row">
            <Button type="button" variant="outline" size="sm" disabled={st.isPending} onClick={() => setConfirm(false)}>
              {t('Cancel')}
            </Button>
            <Button type="button" size="sm" disabled={st.isPending} onClick={save}>
              {t('Change status')}
            </Button>
          </div>
        </Note>
      ) : (
        <Button type="submit" disabled={!choice || st.isPending}>
          {t('Change status')}
        </Button>
      )}
    </form>
  );
}

function ReferralEditor({ d, referral }: { d: D; referral: NonNullable<D['referral']> }) {
  const { t } = useDonate();
  const done = useDone();
  const [pick, setPick] = useState(String(referral.current));
  useEffect(() => setPick(String(referral.current)), [referral.current]);
  const m = useFlxMutation(FlxDonationSetReferral, { onSuccess: (r) => done.ok(r.flxDonationSetReferral), onError: done.fail });
  const changed = pick !== String(referral.current) && (pick === '0' || referral.choices.some((c) => c.value === pick));
  return (
    <form
      className="flxdn-inline"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && !m.isPending) m.mutate({ id: d.databaseId, referralId: Number(pick) });
      }}
    >
      <Field label={t('Referral')}>
        <SelectField disabled={m.isPending} value={pick} onValueChange={setPick}>
          <SelectOption value="0">{t('None')}</SelectOption>
          {referral.choices.map((c) => (
            <SelectOption key={c.value} value={c.value}>
              {c.label}
            </SelectOption>
          ))}
        </SelectField>
      </Field>
      <Button type="submit" variant="outline" disabled={m.isPending || !changed}>
        {t('Change')}
      </Button>
    </form>
  );
}

function NameEditor({ d, names }: { d: D; names: NonNullable<D['lines']['names']> }) {
  const { t } = useDonate();
  const done = useDone();
  const [draft, setDraft] = useState<Record<number, string>>({});
  const save = useFlxMutation(FlxDonationSaveNames, { onSuccess: (r) => done.ok(r.flxDonationSaveNames), onError: done.fail });
  const dirty = names.some((n) => (draft[n.itemId] ?? n.value) !== n.value);
  return (
    <form
      className="flxpt-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty && !save.isPending) save.mutate({ id: d.databaseId, names: names.map((n) => ({ itemId: n.itemId, name: draft[n.itemId] ?? n.value })) });
      }}
    >
      {names.map((n) => (
        <Field key={n.itemId} label={n.label}>
          <Input type="text" maxLength={190} disabled={save.isPending} value={draft[n.itemId] ?? n.value} placeholder={t('On behalf of')} onChange={(e) => setDraft({ ...draft, [n.itemId]: e.target.value })} />
        </Field>
      ))}
      <Button type="submit" variant="outline" className="flxdn-start" disabled={save.isPending || !dirty}>
        {t('Save names')}
      </Button>
    </form>
  );
}
