// Flux Donate › Onay bekleyenler: dekontu gelen Havale/EFT bağışları.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, FileText, Inbox, Mail, Phone, RefreshCw, StickyNote, User, X } from 'lucide-react';
import { bagisReview, loadReviewReceipt, type PendingDonation, type ReviewReceipt } from '@fluxwp/core';
import { Avatar, Check as CheckBox, Empty, FilePreview, Loading, Screen } from '@fluxwp/ui';
import { Badge, Button, Card, CardContent, DialogFooter, Field, Table, TableBody, TableCell, TableRow, Textarea, useToasts } from '@fluxwp/ui/reui';
import { useHost, useModuleApi } from '../host';
import { Callout, PanelDialog, Section } from '../panelParts';
import './review.css';

export function ReviewScreen() {
  const { t } = useTranslation();
  const { api, key, qc, refreshCounts, host } = useModuleApi(bagisReview);
  const q = useQuery({ queryKey: key('flxb', 'pending'), queryFn: () => api.pending(), refetchInterval: 15_000 });
  const items = q.data?.items ?? [];
  const [selId, setSelId] = useState<number | null>(null);
  const sel = items.find((i) => i.id === selId) ?? items[0] ?? null;
  const [rejecting, setRejecting] = useState(false);
  const [asking, setAsking] = useState(false);
  const { toast, toasts } = useToasts();
  const detail = useRef<HTMLDivElement>(null);
  /** Under each other on a narrow screen: the chosen donation comes into view. */
  const pick = (id: number) => {
    setSelId(id);
    const el = detail.current;
    if (el && el.offsetLeft <= (el.previousElementSibling as HTMLElement).offsetLeft + 1) requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };

  const done = (msg: string, id: number) => {
    toast(msg);
    qc.setQueryData(key('flxb', 'pending'), (old: typeof q.data) => old && { ...old, items: old.items.filter((i) => i.id !== id), total: old.total - 1 });
    setSelId(null);
    void refreshCounts();
    void qc.invalidateQueries({ queryKey: key('dashboard') });
  };

  const approve = useMutation({
    mutationFn: (d: PendingDonation) => api.approve(d.id),
    onSuccess: (r, d) => done(r.certificates ? t('review.approvedCert', { count: r.certificates }) : t('review.approved'), d.id),
  });
  const reject = useMutation({
    mutationFn: (v: { d: PendingDonation; reason: string; notify: boolean }) => api.reject(v.d.id, v.reason, v.notify),
    onSuccess: (_r, v) => (setRejecting(false), done(t('review.rejected'), v.d.id)),
  });

  return (
    <Screen
      className="flxpp-app flxrv-app flx-reui"
      width="wide"
      icon={host.appIcon}
      title={t('review.title')}
      subtitle={t('review.count', { count: q.data?.total ?? 0 })}
      actions={
        <Button type="button" variant="outline" size="icon" disabled={q.isFetching} onClick={() => void q.refetch()} aria-label={t('common.refresh')} title={t('common.refresh')}>
          <RefreshCw aria-hidden="true" />
        </Button>
      }
    >
      {q.isLoading && <Loading />}
      {q.isError && <Callout kind="error">{t('errors.server')}</Callout>}
      {q.isSuccess && items.length === 0 && (
        <Card>
          <CardContent>
            <Empty icon={<Inbox size={28} aria-hidden="true" />} title={t('review.emptyTitle')} body={t('review.emptyBody')} />
          </CardContent>
        </Card>
      )}
      {sel && (
        <div className="flxrv-split">
          <Card className="flxrv-list">
            {items.map((d) => (
              <Button key={d.id} type="button" variant={sel.id === d.id ? 'secondary' : 'ghost'} size={null} className="flxrv-row" aria-current={sel.id === d.id || undefined} onClick={() => pick(d.id)}>
                <Avatar name={d.donor.name || '?'} size={34} />
                <span className="flxrv-row__text">
                  <strong>{d.donor.name}</strong>
                  <strong>{d.amount_label}</strong>
                  <span className="flxpp-note">{d.title}</span>
                  {d.receipt ? <span className="flxpp-note">{d.waiting_label}</span> : <Badge variant="warning-light">{t('review.noReceipt')}</Badge>}
                </span>
              </Button>
            ))}
          </Card>

          <div ref={detail} className="flxrv-detail">
            <Section title={sel.amount_label} actions={<Badge variant="warning-light">{sel.waiting_label}</Badge>}>
              <p className="flxpp-note">
                {sel.title} · #{sel.order_id} · {sel.date_label}
              </p>
              <ul className="flxrv-facts">
                <li>
                  <User aria-hidden="true" /> {sel.donor.name}
                </li>
                {sel.donor.phone && (
                  <li>
                    <Phone aria-hidden="true" /> {sel.donor.phone}
                  </li>
                )}
                {sel.donor.email && (
                  <li>
                    <Mail aria-hidden="true" /> {sel.donor.email}
                  </li>
                )}
                {sel.ref && (
                  <li>
                    <StickyNote aria-hidden="true" /> {t('review.ref')}: {sel.ref.name}
                  </li>
                )}
                {sel.note && (
                  <li>
                    <StickyNote aria-hidden="true" /> {sel.note}
                  </li>
                )}
              </ul>
              <Table>
                <TableBody>
                  {sel.lines.map((l, i) => (
                    <TableRow key={i}>
                      <TableCell>{l.title}</TableCell>
                      <TableCell>× {l.quantity}</TableCell>
                      <TableCell className="flxrv-num">{l.amount_label}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <h3 className="flxpp-sub">{t('review.receipt')}</h3>
              {sel.receipt?.url ? (
                <>
                  {sel.receipt.warn && <Callout>{sel.receipt.warn}</Callout>}
                  <Receipt key={JSON.stringify([host.scope, sel.id, sel.receipt.url])} receipt={sel.receipt} />
                  <span className="flxpp-note">{sel.receipt.at_label}</span>
                </>
              ) : (
                <Callout kind="info">{t('review.noReceiptBody')}</Callout>
              )}
              {(approve.isError || reject.isError) && <Callout kind="error">{(approve.error ?? reject.error)?.message || t('errors.server')}</Callout>}
              <div className="flxpp-row is-end">
                <Button type="button" variant="destructive" onClick={() => setRejecting(true)} disabled={approve.isPending}>
                  <X aria-hidden="true" /> {t('review.reject')}
                </Button>
                <Button type="button" disabled={approve.isPending} onClick={() => setAsking(true)}>
                  <Check aria-hidden="true" /> {t('review.approve')}
                </Button>
              </div>
            </Section>
          </div>
        </div>
      )}

      {rejecting && sel && <RejectDialog d={sel} busy={reject.isPending} onClose={() => setRejecting(false)} onSubmit={(reason, notify) => reject.mutate({ d: sel, reason, notify })} />}
      {asking && sel && (
        <PanelDialog title={t('review.approve')} text={t('review.approveConfirm', { name: sel.donor.name, amount: sel.amount_label })} onClose={() => setAsking(false)}>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAsking(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" autoFocus disabled={approve.isPending} onClick={() => (setAsking(false), approve.mutate(sel))}>
              <Check aria-hidden="true" /> {t('review.approve')}
            </Button>
          </DialogFooter>
        </PanelDialog>
      )}
      {toasts}
    </Screen>
  );
}

function Receipt({ receipt }: { receipt: ReviewReceipt }) {
  const { t } = useTranslation();
  const { client } = useHost();
  const { url, type, name } = receipt;
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    loadReviewReceipt(client, { url, type }, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setSrc(typeof result === 'string' ? result : (objectUrl = URL.createObjectURL(result)));
    }).catch(() => { if (!controller.signal.aborted) setSrc(''); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [client, url, type, attempt]);

  if (src === null) return <Loading />;
  if (!src)
    return (
      <Button
        type="button"
        variant="outline"
        className="flxrv-start"
        onClick={() => {
          setSrc(null);
          setAttempt(attempt + 1);
        }}
      >
        <RefreshCw aria-hidden="true" /> {t('common.retry')}
      </Button>
    );
  const label = name || t('review.receipt');
  return (
    <>
      {type === 'image' ? (
        <Button type="button" variant="outline" size={null} className="flxrv-receipt" onClick={() => setOpen(true)}>
          <img src={src} alt={label} />
        </Button>
      ) : (
        <Button type="button" variant="outline" className="flxrv-start" onClick={() => setOpen(true)}>
          <FileText aria-hidden="true" /> {label}
        </Button>
      )}
      {open && (
        <PanelDialog title={label} wide onClose={() => setOpen(false)}>
          <FilePreview inline kind={type} url={src} name={label} />
        </PanelDialog>
      )}
    </>
  );
}

function RejectDialog({ d, busy, onClose, onSubmit }: { d: PendingDonation; busy: boolean; onClose: () => void; onSubmit: (reason: string, notify: boolean) => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [notify, setNotify] = useState(true);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (reason.trim()) onSubmit(reason.trim(), notify);
  };
  return (
    <PanelDialog title={t('review.rejectTitle', { name: d.donor.name })} onClose={onClose}>
      <form className="flxpp-stack" onSubmit={submit}>
        <Field label={t('review.reason')}>
          <Textarea autoFocus rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('review.reasonPlaceholder')} />
        </Field>
        <CheckBox checked={notify} onChange={setNotify}>
          {t('review.notify')}
        </CheckBox>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="destructive" disabled={!reason.trim() || busy}>
            {t('review.reject')}
          </Button>
        </DialogFooter>
      </form>
    </PanelDialog>
  );
}
