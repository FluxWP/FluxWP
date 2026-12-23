import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveTarget, useResolveEnv } from '@fluxwp/runtime';
import { Empty } from '@fluxwp/ui';
import { Button, Card, CardContent } from '@fluxwp/ui/reui';
import { useNotes } from '../shell/bridges';
import { useRoute } from '../state/route';

export function Notifications() {
  const { t } = useTranslation();
  const items = useNotes((s) => s.items);
  const env = useResolveEnv();
  const go = useRoute((s) => s.go);

  useEffect(() => {
    const on = (e: Event) => {
      const detail = (e as CustomEvent<{ target?: string; params?: Record<string, string> }>).detail;
      if (!detail?.target) return;
      const route = resolveTarget(detail.target, env, detail.params);
      if (route.kind !== 'none') go(route);
    };
    window.addEventListener('flux-notify', on);
    return () => window.removeEventListener('flux-notify', on);
  }, [env, go]);

  return (
    <div className="page narrow">
      <header className="page-head"><h1>{t('desktop.notifications')}</h1></header>
      {items.length === 0 && <Card><CardContent><Empty title={t('desktop.notificationsEmpty')} /></CardContent></Card>}
      <div className="notes">
        {items.map((ev, i) => (
          <Button
            type="button"
            variant="outline"
            size={null}
            key={`${ev.event}-${ev.at ?? i}`}
            className="note"
            onClick={() => {
              const route = resolveTarget(ev.target ?? 'notifications', env, ev.params);
              if (route.kind !== 'none' && route.kind !== 'url') go(route);
            }}
          >
            <strong>{ev.title}</strong>
            {ev.body && <span>{ev.body}</span>}
          </Button>
        ))}
      </div>
    </div>
  );
}
