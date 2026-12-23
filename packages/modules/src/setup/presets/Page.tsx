// A page of the preview: its sections as rows below it, next to them a small picture of the page as applying would
// leave it, with links to the page before and after on the real site.
import { useEffect, useRef, useState } from 'react';
import { FlxSetupPresetPreviewLink } from '@fluxwp/graphql/operations';
import type { FlxSetupPresetPreviewLinkInput } from '@fluxwp/graphql/types';
import { Check } from '@fluxwp/ui';
import { Badge, Button, Skeleton } from '@fluxwp/ui/reui';
import { ChevronDown, ExternalLink, TriangleAlert } from 'lucide-react';
import { errorText } from '../shared';
import { BADGE, Row, isProtected, statusLabel, type RowProps } from './Row';
import { usePresets, useSend } from './shared';
import { Value, type PreviewRow } from './Value';

/** What a link to a page needs, without the page itself. */
export type LinkAsk = Omit<FlxSetupPresetPreviewLinkInput, 'target' | 'frame'>;

export function PageBlock({ page: r, parts, ask, ...row }: RowProps & { page: PreviewRow; parts: readonly PreviewRow[]; ask: LinkAsk }) {
  const { isOn, setRows, busy, t } = row;
  const [open, setOpen] = useState(true);
  const own = [r, ...parts].filter((x) => x.status !== 'SAME' && !isProtected(x));
  const on = own.filter(isOn).length;
  return (
    <div className="flxkp-page" role="group" aria-label={r.what}>
      <div className="flxkp-page__head">
        {own.length > 0 ? <Check checked={on === own.length} indeterminate={on > 0} disabled={busy} aria-label={t('Select %s', r.what)} onChange={(v) => setRows(own, v)} /> : <span />}
        <div className="flxkp-item__what">
          <Button type="button" variant="ghost" size={null} aria-expanded={open} onClick={() => setOpen(!open)}>
            <strong>{r.what}</strong>
            <ChevronDown className={open ? 'flxkp-up' : ''} aria-hidden="true" />
          </Button>
          {r.detail && <span className="flxkp-muted">{r.detail}</span>}
          {r.note && (
            <span className="flxkp-note">
              <TriangleAlert size={14} aria-hidden="true" />
              {r.note}
            </span>
          )}
        </div>
        <div className="flxkp-item__status">
          {r.status !== 'SAME' && <Badge variant={BADGE[r.status]}>{statusLabel(r.status, t)}</Badge>}
          {isProtected(r) && (
            <Check checked={isOn(r)} disabled={busy} onChange={(v) => setRows([r], v)}>
              {t('Apply anyway')}
            </Check>
          )}
        </div>
      </div>
      {open && (
        <div className="flxkp-page__body" data-plain={r.canPreview ? undefined : ''}>
          <div className="flxkp-page__parts">
            {parts.length ? (
              parts.map((x) => <Row key={x.target} row={x} {...row} />)
            ) : (
              <div className="flxkp-page__text">
                <Value value={r.status === 'SAME' ? r.old : r.new} t={t} />
              </div>
            )}
          </div>
          {r.canPreview && <Picture target={r.target} title={r.what} ask={ask} watch={[r, ...parts].filter(isOn).map((x) => x.target)} />}
        </div>
      )}
    </div>
  );
}

/** Width the page is drawn at before it is made small. */
const PAGE_WIDTH = 1280;

function Picture({ target, title, ask, watch }: { target: string; title: string; ask: LinkAsk; watch: string[] }) {
  const { t, toast } = usePresets();
  const send = useSend();
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [links, setLinks] = useState<{ after: string; before: string } | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [scale, setScale] = useState(0.2);
  const last = useRef(ask);
  last.current = ask;
  const link = (frame: boolean) =>
    send(FlxSetupPresetPreviewLink, { input: { ...last.current, target, frame } }, (x) => x.flxSetupPresetPreviewLink).then((x) => ({ after: x.after ?? '', before: x.before ?? '' }));

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const size = new ResizeObserver(() => el.clientWidth && setScale(el.clientWidth / PAGE_WIDTH));
    size.observe(el);
    // A page is drawn only once it comes into view: a preset may have dozens.
    const view = new IntersectionObserver((list) => list.some((x) => x.isIntersecting) && setSeen(true), { rootMargin: '200px' });
    view.observe(el);
    return () => {
      size.disconnect();
      view.disconnect();
    };
  }, []);

  // The picture follows the choices that matter for this page; a link works once, so each picture gets its own.
  const key = JSON.stringify([ask.mode, ask.pages, ask.siteData, ask.variant, watch]);
  useEffect(() => {
    if (!seen) return;
    let off = false;
    const wait = setTimeout(() => {
      link(true).then(
        (x) => {
          if (off) return;
          setReady(false);
          setError('');
          setLinks(x);
        },
        (e: unknown) => !off && setError(errorText(e, t('The preview could not be loaded.'))),
      );
    }, 500);
    return () => {
      off = true;
      clearTimeout(wait);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen, key]);

  const open = async () => {
    const tab = window.open('', '_blank'); // Opened by the click itself; a browser stops it after the answer.
    try {
      const x = await link(false);
      if (tab) tab.location.href = x.after;
    } catch (e) {
      tab?.close();
      toast(errorText(e, t('The preview could not be loaded.')), 'error');
    }
  };
  return (
    <div className="flxkp-shot">
      <div className="flxkp-shot__frame" ref={box} aria-busy={!ready && !error}>
        {error ? <p className="flxkp-muted">{error}</p> : !ready && <Skeleton style={{ position: 'absolute', inset: 0, borderRadius: 0 }} />}
        {links && !error && (
          <iframe key={links.after} src={links.after} title={t('Preview of %s', title)} tabIndex={-1} style={{ width: PAGE_WIDTH, transform: 'scale(' + scale + ')', height: 100 / scale + '%' }} onLoad={() => setReady(true)} />
        )}
      </div>
      <div className="flxkp-shot__links">
        {links?.before && (
          <Button asChild variant="outline" size="xs">
            <a href={links.before} target="_blank" rel="noreferrer">
              {t('Before')}
              <ExternalLink aria-hidden="true" />
            </a>
          </Button>
        )}
        <Button type="button" variant="outline" size="xs" onClick={() => void open()}>
          {t('After')}
          <ExternalLink aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
