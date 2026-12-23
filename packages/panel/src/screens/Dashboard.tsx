import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, GripVertical, Pencil, RefreshCw } from 'lucide-react';
import { arrangeCards, decodeEntities, layoutStore, moveItem, platform, type DashboardCard } from '@fluxwp/core';
import { resolveTarget, useMe, useResolveEnv } from '@fluxwp/runtime';
import { Icon } from '@fluxwp/ui';
import { Alert, AlertDescription, Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from '@fluxwp/ui/reui';
import { useActiveAccount, useApi, useLayoutPrefs } from '../state/hooks';
import { useRoute } from '../state/route';

export function Dashboard() {
  const account = useActiveAccount()!;
  const { t } = useTranslation();
  const api = useApi(account);
  const me = useMe().data;
  const prefs = useLayoutPrefs(account);
  const go = useRoute((s) => s.go);
  const env = useResolveEnv();
  const q = useQuery({ queryKey: [account.id, 'dashboard'], queryFn: api.dashboard, refetchInterval: 60_000 });
  const [edit, setEdit] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);

  const cards = arrangeCards(q.data?.cards ?? [], prefs);
  const shown = edit ? cards : cards.filter((c) => !c.hidden);
  const lists = (q.data?.lists ?? []).slice().sort((a, b) => (a.order ?? 50) - (b.order ?? 50));

  const open = (c: DashboardCard) => {
    if (edit || !c.open) return;
    const route = resolveTarget(c.open, env);
    if (route.kind === 'url') void platform().openExternal(route.url);
    else if (route.kind !== 'none') go(route);
  };
  const toggle = (id: string) => {
    const h = new Set(prefs?.cardHidden ?? []);
    h.has(id) ? h.delete(id) : h.add(id);
    void layoutStore.getState().set(account.id, { cardHidden: [...h] });
  };
  const drop = (to: number) => {
    if (drag === null) return;
    void layoutStore.getState().set(account.id, { cardOrder: moveItem(cards.map((c) => c.id), drag, to) });
    setDrag(null);
  };

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'dashboard.morning' : hour < 18 ? 'dashboard.afternoon' : 'dashboard.evening';

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{t(greet, { name: me?.user.name.split(' ')[0] ?? '' })}</h1>
          <p className="muted">{me?.site.name}</p>
        </div>
        <div className="row">
          <Button type="button" variant="ghost" size="icon" onClick={() => void q.refetch()} aria-label={t('common.refresh')}>
            <RefreshCw className={q.isFetching ? 'spin' : ''} />
          </Button>
          <Button type="button" variant={edit ? 'default' : 'outline'} onClick={() => setEdit((e) => !e)}>
            {edit ? t('common.done') : (<><Pencil /> {t('dashboard.customize')}</>)}
          </Button>
        </div>
      </header>

      {q.isError && <Alert variant="destructive" className="page-alert"><AlertDescription>{t('errors.server')}</AlertDescription></Alert>}
      {q.isLoading && <div className="cards">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="dash-card" />)}</div>}

      <div className="cards">
        {shown.map((c, i) => (
          <DashCard
            key={c.id}
            card={c}
            onOpen={c.open && !edit ? () => open(c) : undefined}
            drag={edit ? { onDragStart: () => setDrag(i), onDrop: () => drop(i) } : undefined}
          >
            {edit && (
              <>
                <Button type="button" variant="ghost" size="icon-xs" onClick={() => toggle(c.id)} aria-label={`${c.hidden ? t('nav.show') : t('nav.hide')}: ${decodeEntities(c.title)}`}>
                  {c.hidden ? <EyeOff /> : <Eye />}
                </Button>
                <GripVertical size={14} className="muted" aria-hidden="true" />
              </>
            )}
          </DashCard>
        ))}
      </div>

      <div className="lists">
        {lists.map((l) => (
          <Card key={l.id}>
            <CardHeader><CardTitle><Icon name={l.icon} size={16} /> {decodeEntities(l.title)}</CardTitle></CardHeader>
            <CardContent>
              {l.items.length === 0 && <p className="muted small">{t('common.empty')}</p>}
              <ul className="set-list">
                {l.items.map((it, i) => (
                  <li key={i}>
                    <div className="grow">
                      <div>{decodeEntities(it.title)}</div>
                      {it.sub && <small className="muted">{decodeEntities(it.sub)}</small>}
                    </div>
                    {it.meta && <small className="muted">{decodeEntities(it.meta)}</small>}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** One figure. With `onOpen` the whole card is a button; while arranging it can be dragged and holds its own buttons. */
function DashCard({ card: c, onOpen, drag, children }: { card: DashboardCard & { hidden?: boolean }; onOpen?: () => void; drag?: { onDragStart: () => void; onDrop: () => void }; children?: ReactNode }) {
  const cls = `dash-card tone-${c.tone || 'none'}${c.hidden ? ' is-hidden' : ''}`;
  const body = (
    <>
      <span className="dash-top">
        <span className="dash-icon"><Icon name={c.icon} size={16} /></span>
        <span className="grow">{decodeEntities(c.title)}</span>
        {children}
      </span>
      <span className="dash-value">{c.value}</span>
      {c.sub && <span className="dash-sub">{decodeEntities(c.sub)}</span>}
    </>
  );
  if (onOpen) return <Button type="button" variant="outline" size={null} className={cls} onClick={onOpen}>{body}</Button>;
  return <Card className={cls} draggable={!!drag} onDragStart={drag?.onDragStart} onDragOver={(e) => drag && e.preventDefault()} onDrop={drag?.onDrop}>{body}</Card>;
}
