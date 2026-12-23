// Full-screen viewer (prev / next, side panel with prompt, meta and actions), before / after slider and
// the area-edit (mask) editor.
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Brush, ChevronLeft, ChevronRight, Copy, Download, Eraser, FlipHorizontal2, Images, Layers, Move, Repeat, Send, Sparkles, Square, Star, Trash2, TriangleAlert, Undo2, X } from 'lucide-react';
import { Alert, AlertDescription, Button, Field, Input, Segmented, Textarea } from '@fluxwp/ui/reui';
import { useGraphQL } from '@fluxwp/graphql/react';
import { FlxStudioEnhance } from '@fluxwp/graphql/operations';
import { ActionMenu, Busy, FullWindow, IconBtn, Modal, useT, useUi, type MenuItem } from './ui';
import { ago, call, money, providerLabel, roleLabel, modelById, type Item, type Workspace } from './lib';

export interface ViewerProps {
  ws: Workspace;
  items: Item[];
  startId: number;
  locale: string;
  onClose: () => void;
  onFav: (it: Item) => void;
  onReuse: (it: Item) => void;
  onAsRef: (it: Item) => void;
  onEditArea: (it: Item) => void;
  /** The folders these items can go to. */
  moveTo: (ids: number[]) => MenuItem[];
  onDelete: (ids: number[]) => Promise<boolean>;
  onTitle: (it: Item, title: string) => void;
  onLibrary: (it: Item) => Promise<void>;
}

export function Viewer(p: ViewerProps) {
  const { ws, items, locale } = p;
  const t = useT();
  const ui = useUi();
  const [id, setId] = useState(p.startId);
  const [cmp, setCmp] = useState(false);
  const [busy, setBusy] = useState(false);
  const idx = items.findIndex((x) => x.databaseId === id);
  const it = items[idx];

  const step = (d: number) => {
    let j = idx;
    do j += d;
    while (items[j] && items[j]?.state !== 'DONE');
    const n = items[j];
    if (n) setId(n.databaseId);
  };
  useEffect(() => {
    if (!it) p.onClose();
  }, [it, p]);
  if (!it) return null;

  const mod = modelById(ws, it.model);
  const pr = it.params;
  const parent = it.parentId ? items.find((x) => x.databaseId === it.parentId) : undefined;
  const compare = cmp && !!parent && it.kind === 'IMAGE';
  const url = it.url ?? '';
  const stage =
    it.kind === 'VIDEO' ? <video key={it.databaseId} src={url} controls autoPlay loop playsInline /> : compare && parent ? <Compare before={parent.url ?? ''} after={url} w={it.width} h={it.height} /> : <img src={url} alt={it.title} />;

  return (
    <FullWindow
      title={it.title || it.prompt.slice(0, 80)}
      onClose={p.onClose}
      onKey={(e) => {
        if (e.key === 'ArrowRight') step(1);
        else if (e.key === 'ArrowLeft') step(-1);
      }}
    >
      <div className="flxst-stage">
        {stage}
        <IconBtn icon={ChevronLeft} size="icon-lg" title={t('Previous')} className="is-prev" onClick={() => step(-1)} />
        <IconBtn icon={ChevronRight} size="icon-lg" title={t('Next')} className="is-next" onClick={() => step(1)} />
        <IconBtn icon={X} size="icon-lg" title={t('Close')} className="is-close" onClick={p.onClose} />
      </div>
      <aside className="flxst-info">
        <Input
          key={'t' + it.databaseId}
          className="flxst-info-title"
          type="text"
          defaultValue={it.title}
          placeholder={t('Add title')}
          aria-label={t('Title')}
          onBlur={(e) => e.target.value !== it.title && p.onTitle(it, e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <div className="flxst-info-prompt">
          <p>{it.prompt}</p>
          <IconBtn
            icon={Copy}
            size="icon-xs"
            title={t('Copy prompt')}
            onClick={() => {
              void navigator.clipboard?.writeText(it.prompt).then(() => ui.toast(t('Copied')), () => undefined);
            }}
          />
        </div>
        {pr.draft && (
          <details className="flxst-draft">
            <summary>{t('Original draft')}</summary>
            <p>{pr.draft}</p>
          </details>
        )}
        {pr.refs.length > 0 && (
          <div className="flxst-row">
            {pr.refs.map((r, i) => (
              <span key={i} className="flxst-ref is-sm" title={r.type === 'PERSON' ? '@' + (r.name ?? '') : roleLabel(t, r.role ?? '')}>
                {r.thumb ? <img src={r.thumb} alt="" /> : <span className="flxst-av">{(r.name || '?').charAt(0)}</span>}
              </span>
            ))}
          </div>
        )}
        <dl className="flxst-meta">
          <dt>{t('Model')}</dt>
          <dd>{mod?.label ?? it.model}</dd>
          {it.provider && (
            <>
              <dt>{t('Provider')}</dt>
              <dd>{providerLabel(ws, it.provider)}</dd>
            </>
          )}
          {it.width > 0 && (
            <>
              <dt>{t('Size')}</dt>
              <dd>
                {it.width}×{it.height}
                {pr.resolution ? ' · ' + pr.resolution : ''}
              </dd>
            </>
          )}
          {!!pr.duration && (
            <>
              <dt>{t('Duration')}</dt>
              <dd>{pr.duration} s</dd>
            </>
          )}
          {it.cost > 0 && (
            <>
              <dt>{t('Cost')}</dt>
              <dd>{money(it.cost, locale)}</dd>
            </>
          )}
          <dt>{t('Date')}</dt>
          <dd>{ago(t, it.createdAt?.timestamp ?? 0, locale)}</dd>
          {it.ownerId !== ws.userId && (
            <>
              <dt>{t('Created by')}</dt>
              <dd>{it.ownerName}</dd>
            </>
          )}
        </dl>
        {it.error && (
          <Alert variant="warning">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{it.error}</AlertDescription>
          </Alert>
        )}
        <div className="flxst-info-acts">
          <Button type="button" variant="ghost" className="flxst-fav" aria-pressed={it.favorite} onClick={() => p.onFav(it)}>
            <Star /> {it.favorite ? t('Favorited') : t('Favorite')}
          </Button>
          <Button asChild variant="ghost">
            <a href={url} download={(it.title || 'flx-studio-' + it.databaseId) + (it.kind === 'VIDEO' ? '.mp4' : '')}>
              <Download /> {t('Download')}
            </a>
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              p.onClose();
              p.onReuse(it);
            }}
          >
            <Repeat /> {t('Reuse settings')}
          </Button>
          {it.kind === 'IMAGE' && (
            <Button type="button" variant="ghost" onClick={() => p.onAsRef(it)}>
              <Layers /> {t('Use as reference')}
            </Button>
          )}
          {it.kind === 'IMAGE' && (
            <Button type="button" variant="ghost" title={mod?.mask ? undefined : t('This model does not support area editing')} onClick={() => p.onEditArea(it)}>
              <Brush /> {t('Edit area')}
            </Button>
          )}
          {parent && it.kind === 'IMAGE' && (
            <Button type="button" variant="ghost" onClick={() => setCmp(!cmp)}>
              <FlipHorizontal2 /> {compare ? t('Close comparison') : t('Compare with original')}
            </Button>
          )}
          {ws.canLibrary && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void p.onLibrary(it).finally(() => setBusy(false));
              }}
            >
              <Busy on={busy} icon={Images} /> {it.attachmentId ? t('In library') : t('Add to Media Library')}
            </Button>
          )}
          <ActionMenu items={() => p.moveTo([it.databaseId])}>
            <Button type="button" variant="ghost">
              <Move /> {t('Move')}
            </Button>
          </ActionMenu>
          <Button type="button" variant="ghost" className="is-danger" onClick={() => void p.onDelete([it.databaseId])}>
            <Trash2 /> {t('Delete')}
          </Button>
        </div>
      </aside>
    </FullWindow>
  );
}

/** Before / after slider. */
export function Compare({ before, after, w, h }: { before: string; after: string; w: number; h: number }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const [pct, setPct] = useState(50);
  const drag = useRef(false);
  const set = (x: number) => {
    const r = box.current?.getBoundingClientRect();
    if (r && r.width) setPct(Math.max(0, Math.min(1, (x - r.left) / r.width)) * 100);
  };
  return (
    <div
      ref={box}
      className="flxst-cmp"
      style={{ aspectRatio: `${w || 1} / ${h || 1}` }}
      onPointerDown={(e: RPointerEvent) => {
        drag.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e.clientX);
      }}
      onPointerMove={(e) => drag.current && set(e.clientX)}
      onPointerUp={() => (drag.current = false)}
    >
      <img src={after} alt="" draggable={false} />
      <div className="flxst-cmp-clip" style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}>
        <img src={before} alt="" draggable={false} />
      </div>
      <div className="flxst-cmp-bar" style={{ left: pct + '%' }}>
        <span>
          <ChevronLeft size={14} aria-hidden="true" />
          <ChevronRight size={14} aria-hidden="true" />
        </span>
      </div>
      <span className="flxst-cmp-l">{t('Before')}</span>
      <span className="flxst-cmp-r">{t('After')}</span>
    </div>
  );
}

type Tool = 'brush' | 'rect' | 'eraser';
interface Op {
  tool: Tool;
  size: number;
  pts: Array<[number, number]>;
  x: number;
  y: number;
  x2: number;
  y2: number;
}

const MAX_SIDE = 2048;

/** Area edit: paint the part to change; unpainted pixels stay. Exports a PNG mask (painted = transparent). */
export function MaskEditor({ item, onSubmit, onClose }: { item: Item; onSubmit: (mask: string, prompt: string, layers: string[]) => Promise<void>; onClose: () => void }) {
  const t = useT();
  const ui = useUi();
  const { client } = useGraphQL();
  const nw = item.width || 1024;
  const nh = item.height || 1024;
  const sc = Math.min(1, MAX_SIDE / Math.max(nw, nh));
  const cw = Math.round(nw * sc);
  const ch = Math.round(nh * sc);
  const cv = useRef<HTMLCanvasElement>(null);
  /** The colour of the painted area, from the stylesheet. */
  const paint = useRef('');
  const cursor = useRef<HTMLDivElement>(null);
  const ops = useRef<Op[]>([]);
  const cur = useRef<Op | null>(null);
  const [count, setCount] = useState(0);
  const [tool, setTool] = useState<Tool>('brush');
  const [size, setSize] = useState(Math.round(Math.max(cw, ch) / 18));
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [enh, setEnh] = useState(false);

  /** The strokes in one colour. The eraser is always opaque: with the see-through paint it would remove only a part. */
  const draw = (ctx: CanvasRenderingContext2D, list: Op[], color: string) => {
    ctx.clearRect(0, 0, cw, ch);
    for (const o of list) {
      ctx.globalCompositeOperation = o.tool === 'eraser' ? 'destination-out' : 'source-over';
      ctx.fillStyle = ctx.strokeStyle = o.tool === 'eraser' ? 'black' : color;
      if (o.tool === 'rect') ctx.fillRect(Math.min(o.x, o.x2), Math.min(o.y, o.y2), Math.abs(o.x2 - o.x), Math.abs(o.y2 - o.y));
      else {
        ctx.lineWidth = o.size;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        o.pts.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])));
        const first = o.pts[0];
        if (o.pts.length === 1 && first) ctx.lineTo(first[0] + 0.1, first[1]);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  };
  const redraw = () => {
    const ctx = cv.current?.getContext('2d');
    if (!ctx || !cv.current) return;
    paint.current ||= getComputedStyle(cv.current).getPropertyValue('--flxst-paint').trim();
    draw(ctx, cur.current ? [...ops.current, cur.current] : ops.current, paint.current);
    setCount(ops.current.length);
  };
  const pos = (e: RPointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) * (cw / r.width), (e.clientY - r.top) * (ch / r.height)];
  };
  const end = () => {
    const c = cur.current;
    if (!c) return;
    if (c.tool !== 'rect' || (Math.abs(c.x2 - c.x) > 4 && Math.abs(c.y2 - c.y) > 4)) ops.current.push(c);
    cur.current = null;
    redraw();
  };
  const exportMask = (): string => {
    const out = document.createElement('canvas');
    out.width = nw;
    out.height = nh;
    const c = out.getContext('2d');
    // Drawn again opaque: painted pixels must be fully transparent in the mask.
    const solid = document.createElement('canvas');
    solid.width = cw;
    solid.height = ch;
    const sctx = solid.getContext('2d');
    if (!c || !sctx) return '';
    draw(sctx, ops.current, 'black');
    c.fillStyle = 'black';
    c.fillRect(0, 0, nw, nh);
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(solid, 0, 0, nw, nh);
    return out.toDataURL('image/png');
  };

  const send = async () => {
    if (!prompt.trim()) return ui.toast(t('Describe the change.'), 'error');
    setBusy(true);
    try {
      await onSubmit(exportMask(), prompt.trim(), ops.current.map((o) => o.tool));
      onClose();
    } catch (e) {
      ui.fail(e);
      setBusy(false);
    }
  };
  const enhance = async () => {
    if (!prompt.trim()) return ui.toast(t('Write a short draft first.'), 'error');
    setEnh(true);
    try {
      const r = await call(client.request(FlxStudioEnhance, { input: { prompt, mode: 'EDIT', refs: [] } }).then((x) => x.flxStudioEnhance));
      if (r.prompt) setPrompt(r.prompt);
    } catch (e) {
      ui.fail(e);
    } finally {
      setEnh(false);
    }
  };
  return (
    <Modal title={t('Edit area')} size="edit" sticky noFocus onClose={onClose}>
      <div className="flxst-me">
        <div className="flxst-me-wrap">
          <div className="flxst-me-stage" style={{ aspectRatio: `${nw} / ${nh}` }}>
            <img className="flxst-me-img" src={item.url ?? ''} alt="" draggable={false} />
            <canvas
              ref={cv}
              className="flxst-me-cv"
              width={cw}
              height={ch}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                const [x, y] = pos(e);
                cur.current = { tool, size, pts: [[x, y]], x, y, x2: x, y2: y };
                redraw();
              }}
              onPointerMove={(e) => {
                const cu = cursor.current;
                if (cu) {
                  cu.style.width = cu.style.height = (size * e.currentTarget.getBoundingClientRect().width) / cw + 'px';
                  cu.style.left = e.nativeEvent.offsetX + 'px';
                  cu.style.top = e.nativeEvent.offsetY + 'px';
                  cu.hidden = tool === 'rect';
                }
                const c = cur.current;
                if (!c) return;
                const [x, y] = pos(e);
                if (c.tool === 'rect') {
                  c.x2 = x;
                  c.y2 = y;
                } else c.pts.push([x, y]);
                redraw();
              }}
              onPointerUp={end}
              onPointerCancel={end}
              onPointerLeave={() => cursor.current && (cursor.current.hidden = true)}
            />
            <div ref={cursor} className="flxst-me-cursor" hidden />
          </div>
        </div>
        <div className="flxst-me-side">
          <Field label={t('Tool')} group>
            <Segmented
              full
              size="sm"
              aria-label={t('Tool')}
              value={tool}
              onValueChange={setTool}
              options={[
                { value: 'brush', label: t('Brush'), icon: <Brush /> },
                { value: 'rect', label: t('Rectangle'), icon: <Square /> },
                { value: 'eraser', label: t('Eraser'), icon: <Eraser /> },
              ]}
            />
          </Field>
          <Field label={t('Brush size')}>
            <input type="range" min={4} max={Math.round(Math.max(cw, ch) / 4)} value={size} onChange={(e) => setSize(+e.target.value)} />
          </Field>
          <div className="flxst-row">
            <IconBtn
              icon={Undo2}
              variant="outline"
              title={t('Undo')}
              disabled={!count}
              onClick={() => {
                ops.current.pop();
                redraw();
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={!count}
              onClick={() => {
                ops.current = [];
                redraw();
              }}
            >
              {t('Clear')}
            </Button>
          </div>
          <p className="flxst-muted">{t('Paint the area to change. Unpainted areas are kept.')}</p>
          <Field label={t('Change')}>
            <Textarea rows={3} value={prompt} placeholder={t('What should change in the selected area? E.g. make the T-shirt green, change the text to "Plant a Tree"')} onChange={(e) => setPrompt(e.target.value)} />
          </Field>
          <div className="flxst-row">
            <Button type="button" variant="outline" disabled={enh} aria-busy={enh} onClick={() => void enhance()}>
              <Busy on={enh} icon={Sparkles} /> {t('Enhance')}
            </Button>
            <span className="flxst-grow" />
            <Button type="button" disabled={busy || !count} aria-busy={busy} onClick={() => void send()}>
              <Busy on={busy} icon={Send} /> {t('Edit')}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
