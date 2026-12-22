// Short messages after an action. `const { toast, toasts } = useToasts()`; put {toasts} once inside the screen root.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CircleCheck, CircleX, Info, X } from 'lucide-react';
import { Button } from './button';
import { closeLabel } from './portal';

export type ToastKind = 'ok' | 'error' | 'info';
export interface ToastOptions {
  kind?: ToastKind;
  /** One button, for example Undo. */
  action?: { label: string; onClick: () => void };
  /** Milliseconds. 0: it stays until it is closed. */
  duration?: number;
}
export type Toast = (text: string, options?: ToastKind | ToastOptions) => void;

interface Item {
  id: number;
  text: string;
  kind: ToastKind;
  action?: ToastOptions['action'];
  duration: number;
}

const ICONS = { ok: CircleCheck, error: CircleX, info: Info };
/** An error or a message with a button needs more time. */
const time = (o: ToastOptions): number => o.duration ?? (o.kind === 'error' || o.action ? 8000 : 4000);
const MOST = 4;

function useToasts(): { toast: Toast; toasts: ReactNode } {
  const [items, setItems] = useState<Item[]>([]);
  const timers = useRef(new Map<number, number>());
  const last = useRef(0);

  const close = useCallback((id: number) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((list) => list.filter((x) => x.id !== id));
  }, []);
  const wait = useCallback(
    (id: number, ms: number) => {
      window.clearTimeout(timers.current.get(id));
      if (ms > 0) timers.current.set(id, window.setTimeout(() => close(id), ms));
    },
    [close],
  );
  const toast = useCallback<Toast>(
    (text, options = 'ok') => {
      if (!text) return;
      const o = typeof options === 'string' ? { kind: options } : options;
      const item: Item = { id: ++last.current, text, kind: o.kind ?? 'ok', duration: time(o), ...(o.action ? { action: o.action } : {}) };
      setItems((list) => [...list.slice(1 - MOST), item]);
      wait(item.id, item.duration);
    },
    [wait],
  );
  useEffect(() => {
    const running = timers.current;
    return () => running.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const toasts = (
    <div data-slot="toasts" className="cn-toasts" role="status" aria-live="polite">
      {items.map((x) => {
        const Icon = ICONS[x.kind];
        return (
          <div
            key={x.id}
            className="cn-toast"
            data-kind={x.kind}
            role={x.kind === 'error' ? 'alert' : undefined}
            // It does not run out while someone reads it.
            onPointerEnter={() => wait(x.id, 0)}
            onPointerLeave={() => wait(x.id, x.duration)}
            onFocus={() => wait(x.id, 0)}
            onBlur={() => wait(x.id, x.duration)}
          >
            <Icon size={17} aria-hidden="true" />
            <span>{x.text}</span>
            {x.action ? (
              <Button
                type="button"
                variant="link"
                size={null}
                onClick={() => {
                  x.action?.onClick();
                  close(x.id);
                }}
              >
                {x.action.label}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" size="icon-xs" aria-label={closeLabel()} onClick={() => close(x.id)}>
              <X />
            </Button>
          </div>
        );
      })}
    </div>
  );
  return { toast, toasts };
}

export { useToasts };
