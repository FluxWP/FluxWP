import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Loading } from '@fluxwp/ui';
import type { ChartProps } from '@fluxwp/ui/chart';

// A secondary view loads only when shown. Swap it in as soon as the import resolves,
// avoiding the minimum time React 19 keeps a Suspense fallback visible (see index.ts).
export function deferred<P extends object>(load: () => Promise<ComponentType<P>>, Placeholder: ComponentType<P> = Loading) {
  let ready: ComponentType<P> | undefined;
  return function Deferred(props: P) {
    const [state, setState] = useState<{ view?: ComponentType<P> } | { error: unknown }>(() => ({ view: ready }));
    useEffect(() => {
      if ('error' in state || state.view) return;
      let active = true;
      load().then(
        (view) => {
          ready = view;
          if (active) setState({ view });
        },
        (error) => {
          if (active) setState({ error });
        },
      );
      return () => { active = false; };
    }, [state]);
    if ('error' in state) throw state.error; // Hand a failed import to the screen's error boundary.
    const View = state.view ?? Placeholder;
    return <View {...props} />;
  };
}

const ChartView = deferred<ChartProps>(
  () => import('@fluxwp/ui/chart').then((m) => m.Chart),
  ({ height = 220 }) => <div className="flx-chart" style={{ height }} aria-busy="true" />,
);

// Chart.js measures the canvas on mount. Do that only near the viewport and after the
// wp-admin screen is visible, so cached charts don't block the totals or need a second layout.
export function Chart(props: ChartProps) {
  const slot = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = slot.current;
    if (!el) return;
    let observer: IntersectionObserver | undefined;
    const watch = () => {
      if (typeof IntersectionObserver === 'undefined') return setVisible(true);
      observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer?.disconnect();
        setVisible(true);
      }, { rootMargin: '160px' });
      observer.observe(el);
    };
    if (el.closest('.flx-screen.is-incoming')) document.addEventListener('flx-screens:navigate', watch, { once: true });
    else watch();
    return () => {
      document.removeEventListener('flx-screens:navigate', watch);
      observer?.disconnect();
    };
  }, []);
  return visible ? <ChartView {...props} /> : <div ref={slot} className="flx-chart" style={{ height: props.height ?? 220 }} aria-busy="true" />;
}
