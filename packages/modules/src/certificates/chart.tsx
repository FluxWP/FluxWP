// Charts of the dashboard: the classic SVG bars (assets/css/admin.css .flxs-chart, .flxs-hb) drawn by React.
import { useCallback, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

export type Tip = (content: ReactNode | null, e?: MouseEvent) => void;

/** Tooltip that follows the pointer inside the box it is printed in (position: relative). */
export function useTip(): { tip: Tip; node: ReactNode; box: React.RefObject<HTMLDivElement | null> } {
  const box = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ content: ReactNode; x: number; y: number } | null>(null);
  const tip = useCallback<Tip>((content, e) => setState(content && e ? { content, x: e.clientX, y: e.clientY } : null), []);
  useLayoutEffect(() => {
    const t = el.current;
    const r = box.current?.getBoundingClientRect();
    if (!state || !t || !r) return;
    let x = state.x - r.left + 14;
    let y = state.y - r.top - t.offsetHeight - 10;
    if (x + t.offsetWidth > r.width) x = state.x - r.left - t.offsetWidth - 14;
    if (y < 0) y = state.y - r.top + 18;
    t.style.left = Math.max(0, x) + 'px';
    t.style.top = y + 'px';
  }, [state]);
  const node = state ? (
    <div className="flxs-tip" ref={el}>
      {state.content}
    </div>
  ) : null;
  return { tip, node, box };
}

function niceMax(v: number): number {
  if (v <= 4) return Math.max(1, Math.ceil(v));
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}

function barPath(x: number, y: number, w: number, h: number, radius: number): string {
  const r = Math.min(radius, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export interface Bar {
  value: number;
  label: string;
  tip: ReactNode;
}

interface BarsProps {
  items: Bar[];
  aria: string;
  tip: Tip;
  format: (n: number) => string;
  height?: number;
  maxBar?: number;
  /** Draw a filled line instead of bars. */
  line?: boolean;
  /** Text of the dashed average line; none without it. */
  average?: (value: number) => string;
}

/** Vertical bars (or a line) over a shared baseline; the width follows the card. */
export function Bars({ items, aria, tip, format, height: H = 260, maxBar = 34, line, average }: BarsProps) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState(-1);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const W = Math.max(280, width);
  const L = 40;
  const R = 8;
  const T = line ? 18 : 30;
  const pw = W - L - R;
  const ph = H - T - 26;
  const max = niceMax(Math.max(0, ...items.map((i) => i.value)));
  const band = pw / Math.max(1, items.length);
  const bw = Math.max(2, Math.min(maxBar, band * 0.72));
  const y = (v: number) => T + ph - (v / max) * ph;
  const cx = (i: number) => L + band * i + band / 2;
  const step = Math.max(1, Math.ceil(items.length / Math.max(1, pw / 56)));
  const points = items.map((it, i) => cx(i) + ',' + y(it.value));
  const mean = items.length > 1 ? items.reduce((a, b) => a + b.value, 0) / items.length : 0;
  // Narrow bars get a smaller number, very narrow ones a vertical one.
  const valueLabel = (v: number, i: number) => {
    const text = format(v);
    const size = Math.max(9, Math.min(11.5, (band * 0.9) / Math.max(1, text.length * 0.62)));
    const x = cx(i);
    if (band >= text.length * size * 0.62 + 2)
      return (
        <text x={x} y={y(v) - 5} className="flxs-vlabel" textAnchor="middle" style={{ fontSize: size.toFixed(1) + 'px' }}>
          {text}
        </text>
      );
    if (band < 7) return null;
    return (
      <text x={x + 3.5} y={y(v) - 4} className="flxs-vlabel" textAnchor="start" transform={`rotate(-90 ${x + 3.5} ${y(v) - 4})`} style={{ fontSize: '9.5px' }}>
        {text}
      </text>
    );
  };
  return (
    <div className="flxs-chart" ref={box}>
      {width ? (
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={aria}>
          {[0, 1, 2, 3, 4].map((g) => {
            const at = y((max / 4) * g);
            return (
              <g key={g}>
                <line x1={L} x2={W - R} y1={at} y2={at} className={g ? 'flxs-grid' : 'flxs-axis'} />
                <text x={L - 6} y={at + 4} className="flxs-tick" textAnchor="end">
                  {format(Math.round((max / 4) * g * 10) / 10)}
                </text>
              </g>
            );
          })}
          {line && points.length ? (
            <>
              <path d={`M${cx(0)},${y(0)}L${points.join('L')}L${cx(items.length - 1)},${y(0)}Z`} className="flxs-area" />
              <polyline points={points.join(' ')} className="flxs-line" />
            </>
          ) : null}
          {items.map((it, i) => (
            <g key={i}>
              {!line && it.value > 0 ? <path d={barPath(cx(i) - bw / 2, y(it.value), bw, y(0) - y(it.value), Math.min(4, bw / 2))} className={'flxs-bar' + (hover === i ? ' is-hover' : '')} /> : null}
              {line ? <circle cx={cx(i)} cy={y(it.value)} r={4} className={'flxs-dot' + (hover === i ? ' is-hover' : '')} /> : null}
              {i % step === 0 || items.length <= 12 ? (
                <text x={cx(i)} y={H - 8} className="flxs-tick" textAnchor="middle">
                  {it.label}
                </text>
              ) : null}
              {!line && it.value > 0 ? valueLabel(it.value, i) : null}
            </g>
          ))}
          {average && mean > 0 ? (
            <>
              <line x1={L} x2={W - R} y1={y(mean)} y2={y(mean)} className="flxs-avg" />
              <text x={L + 4} y={y(mean) - 5} textAnchor="start" className="flxs-tick flxs-tick--avg">
                {average(mean)}
              </text>
            </>
          ) : null}
          {items.map((it, i) => (
            <rect
              key={i}
              x={L + band * i}
              y={T}
              width={band}
              height={ph}
              className="flxs-hit"
              onMouseMove={(e) => {
                setHover(i);
                tip(it.tip, e);
              }}
              onMouseLeave={() => {
                setHover(-1);
                tip(null);
              }}
            />
          ))}
        </svg>
      ) : null}
    </div>
  );
}
