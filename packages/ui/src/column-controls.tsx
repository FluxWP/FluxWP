import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowLeftToLine, ArrowRight, ArrowRightToLine, EllipsisVertical, RotateCcw } from 'lucide-react';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from './reui';
import './column-controls.css';

const TEXT = {
  en: {
    actions: 'Column actions', first: 'Move to start', last: 'Move to end', left: 'Move left', right: 'Move right',
    reset: 'Reset width', width: 'Column width', hint: 'Drag or use the arrow keys to resize. Double-click or press Enter to reset.',
  },
  tr: {
    actions: 'Sütun işlemleri', first: 'Başa taşı', last: 'Sona taşı', left: 'Sola taşı', right: 'Sağa taşı',
    reset: 'Genişliği sıfırla', width: 'Sütun genişliği', hint: 'Sürükleyerek veya ok tuşlarıyla genişliği ayarlayın. Sıfırlamak için çift tıklayın veya Enter tuşuna basın.',
  },
};

type ControlProps = { tr: boolean; label: string; width: number | undefined; onWidth: (width?: number) => void };

// Only the visible, unlocked slots participate in a move. Keep hidden fields in
// their previous slots when they are shown again and leave identity columns fixed.
export function moveColumn(order: string[], movable: string[], from: number, to: number) {
  const moved = [...movable];
  moved.splice(to, 0, ...moved.splice(from, 1));
  const slots = new Map(movable.map((id, i) => [id, moved[i]!]));
  return order.map((id) => slots.get(id) ?? id);
}

export function ColumnMenu({ tr, label, index, count, onMove, width, onWidth }: ControlProps & {
  index: number; count: number; onMove: (index: number) => void;
}) {
  const s = tr ? TEXT.tr : TEXT.en;
  const rtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
  const First = rtl ? ArrowRightToLine : ArrowLeftToLine;
  const Last = rtl ? ArrowLeftToLine : ArrowRightToLine;
  const Prev = rtl ? ArrowRight : ArrowLeft;
  const Next = rtl ? ArrowLeft : ArrowRight;
  const movable = index >= 0 && count > 1;
  if (!movable && !width) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" className="flx-column-menu" aria-label={s.actions + ' · ' + label}>
          <EllipsisVertical aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={label}>
        {movable && <>
          <DropdownMenuItem disabled={!index} onSelect={() => onMove(0)}><First aria-hidden />{s.first}</DropdownMenuItem>
          <DropdownMenuItem disabled={!index} onSelect={() => onMove(index - 1)}><Prev aria-hidden />{rtl ? s.right : s.left}</DropdownMenuItem>
          <DropdownMenuItem disabled={index === count - 1} onSelect={() => onMove(index + 1)}><Next aria-hidden />{rtl ? s.left : s.right}</DropdownMenuItem>
          <DropdownMenuItem disabled={index === count - 1} onSelect={() => onMove(count - 1)}><Last aria-hidden />{s.last}</DropdownMenuItem>
        </>}
        {movable && width && <DropdownMenuSeparator />}
        {width && <DropdownMenuItem onSelect={() => onWidth()}><RotateCcw aria-hidden />{s.reset}</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const MIN = 72;
const MAX = 1200;
export function clampWidth(width: number) {
  return Math.round(Math.min(MAX, Math.max(MIN, width)));
}

export function ColumnResize({ tr, label, width, onWidth }: ControlProps) {
  const s = tr ? TEXT.tr : TEXT.en;
  const handle = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ id: number; x: number; start: number; sign: number } | null>(null);
  const [actual, setActual] = useState(width ?? MIN);
  useLayoutEffect(() => {
    const header = handle.current!.parentElement!;
    const measure = () => setActual(header.offsetWidth || width || MIN);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, [width]);
  const cancel = () => {
    if (!drag.current) return;
    drag.current = null;
    const header = handle.current!.parentElement!;
    header.style.removeProperty('--flx-resizing');
    delete header.dataset.resizing;
  };
  const direction = (node: HTMLElement) => getComputedStyle(node).direction === 'rtl' ? -1 : 1;
  return (
    <span role="separator" tabIndex={0} ref={handle} className="flx-column-resize" aria-orientation="vertical"
      aria-label={s.width + ' · ' + label} aria-valuemin={Math.min(MIN, actual)} aria-valuemax={Math.max(MAX, actual)}
      aria-valuenow={actual} aria-valuetext={actual + ' px'} title={s.hint}
      onPointerDown={(e) => {
        if (e.button !== 0 || drag.current) return;
        const node = e.currentTarget;
        node.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, x: e.clientX, start: node.parentElement!.offsetWidth || actual, sign: direction(node) };
        node.parentElement!.dataset.resizing = 'true';
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        // Preview directly on this header. Re-render the data rows and persist once on release.
        const size = clampWidth(d.start + (e.clientX - d.x) * d.sign);
        e.currentTarget.parentElement!.style.setProperty('--flx-resizing', size + 'px');
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        cancel();
        if (e.clientX !== d.x) onWidth(clampWidth(d.start + (e.clientX - d.x) * d.sign));
      }}
      onLostPointerCapture={cancel} onPointerCancel={cancel} onDoubleClick={() => onWidth()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') return cancel();
        if (e.key === 'Enter') return onWidth();
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const delta = (e.shiftKey ? 40 : 10) * (e.key === 'ArrowRight' ? 1 : -1) * direction(e.currentTarget);
        onWidth(clampWidth(actual + delta));
      }}
    />
  );
}
