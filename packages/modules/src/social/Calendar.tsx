// Calendar: month grid and an agenda list. Drag a scheduled post to another day to move it; click a day to add a post.
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSocialPostUpdate, FlxSocialPosts } from '@fluxwp/graphql/operations';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Loading } from '@fluxwp/ui';
import { Button, Segmented } from '@fluxwp/ui/reui';
import { NetDot, errorText, excerpt, payloadError, postTime, useSocial, type Post } from './common';
import { Blank, Box, Note } from './parts';
import { AccountFilter } from './Posts';

const DAY = 86400;
const SHOWN = 3;
const MOVABLE = new Set(['DRAFT', 'SCHEDULED', 'PENDING']);

export function CalendarPage() {
  const s = useSocial();
  const { t, boot } = s;
  const cfg = boot.flxSocialConfig;
  const tz = cfg.tzOffset;
  const nowLocal = new Date((Math.floor(Date.now() / 1000) + tz) * 1000);
  const [cur, setCur] = useState({ y: nowLocal.getUTCFullYear(), m: nowLocal.getUTCMonth() });
  const [view, setView] = useState<'month' | 'list'>('month');
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [account, setAccount] = useState('');

  // First cell of the grid: the week start on or before the 1st of the month (local days, stored as UTC midnight).
  const grid = useMemo(() => {
    const first = Date.UTC(cur.y, cur.m, 1) / 1000;
    const dow = new Date(first * 1000).getUTCDay();
    const back = (dow - cfg.weekStart + 7) % 7;
    const start = first - back * DAY;
    const days = Date.UTC(cur.y, cur.m + 1, 0) / 1000;
    const total = Math.ceil((back + (days - first) / DAY + 1) / 7) * 7;
    return { start, total, first };
  }, [cur, cfg.weekStart]);

  const from = grid.start - tz;
  const to = grid.start + grid.total * DAY - tz - 1;
  const list = useFlxQuery(FlxSocialPosts, { first: 200, from, to, ascending: true, accountId: account ? Number(account) : undefined }, { placeholderData: (p) => p });
  const move = useFlxMutation(FlxSocialPostUpdate);

  const byDay = useMemo(() => {
    const m = new Map<number, Post[]>();
    for (const p of list.data?.flxSocialPosts.nodes ?? []) {
      const ts = postTime(p);
      if (!ts) continue;
      const key = Math.floor((ts + tz) / DAY) * DAY;
      m.set(key, [...(m.get(key) ?? []), p]);
    }
    return m;
  }, [list.data, tz]);

  const todayKey = Math.floor((Math.floor(Date.now() / 1000) + tz) / DAY) * DAY;
  const monthLabel = new Intl.DateTimeFormat(s.locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(grid.first * 1000));
  const dayName = (i: number) => new Intl.DateTimeFormat(s.locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 7 + ((cfg.weekStart + i) % 7))));
  const step = (d: number) =>
    setCur((c) => {
      const n = new Date(Date.UTC(c.y, c.m + d, 1));
      return { y: n.getUTCFullYear(), m: n.getUTCMonth() };
    });

  const dropOn = (dayKey: number) => {
    const p = (list.data?.flxSocialPosts.nodes ?? []).find((x) => x.id === drag);
    setDrag(null);
    setOver(null);
    if (!p || !MOVABLE.has(p.status)) return;
    const old = p.scheduledAt?.timestamp ?? 0;
    const secs = old ? (((old + tz) % DAY) + DAY) % DAY : 9 * 3600;
    const next = dayKey + secs - tz;
    if (old && Math.floor((old + tz) / DAY) * DAY === dayKey) return;
    if (next < Math.floor(Date.now() / 1000) - 60 && p.status !== 'DRAFT') {
      s.toast(t('Pick a time in the future.'), 'error');
      return;
    }
    move.mutate(
      { input: { id: p.id, scheduledAt: next } },
      {
        onSuccess: (r) => {
          const err = payloadError(r.flxSocialPostUpdate?.errors);
          if (err) s.toast(err, 'error');
          else {
            s.toast(t('Post moved to {date}.', { date: s.fmt(next, 'date') }));
            s.refreshPosts();
          }
        },
        onError: (e) => s.toast(errorText(e, t('Something went wrong.')), 'error'),
      },
    );
  };

  const addAt = (dayKey: number) => {
    const at = dayKey + 9 * 3600 - tz;
    s.edit(null, { scheduledAt: at > Math.floor(Date.now() / 1000) ? at : undefined });
  };

  const days = Array.from({ length: grid.total }, (_, i) => grid.start + i * DAY);

  return (
    <div className="flxsm-cal">
      {s.topSlot &&
        createPortal(
          <Segmented
            size="sm"
            aria-label={t('Calendar')}
            value={view}
            onValueChange={setView}
            options={[
              { value: 'month', label: t('Month') },
              { value: 'list', label: t('List') },
            ]}
          />,
          s.topSlot,
        )}
      <div className="flxsm-cal-bar">
        <Button type="button" variant="ghost" size="icon" aria-label={t('Previous month')} title={t('Previous month')} onClick={() => step(-1)}>
          <ChevronLeft className="flxsm-flip" />
        </Button>
        <h2 className="flxsm-cal-title" aria-live="polite">
          {monthLabel}
        </h2>
        <Button type="button" variant="ghost" size="icon" aria-label={t('Next month')} title={t('Next month')} onClick={() => step(1)}>
          <ChevronRight className="flxsm-flip" />
        </Button>
        <Button type="button" variant="outline" onClick={() => setCur({ y: nowLocal.getUTCFullYear(), m: nowLocal.getUTCMonth() })}>
          {t('Today')}
        </Button>
        <span className="flxsm-grow" />
        <AccountFilter value={account} onChange={setAccount} />
        <span className="flxsm-muted flxsm-small" title={t('Times are shown in the site time zone ({tz}).', { tz: cfg.timezone })}>
          {t('Time zone: {tz}', { tz: cfg.timezone })}
        </span>
      </div>
      {list.isLoading ? (
        <Loading />
      ) : list.isError ? (
        <Note kind="error">{errorText(list.error, t('Something went wrong.'))}</Note>
      ) : view === 'month' ? (
        <div className="flxsm-grid">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="flxsm-dow" aria-hidden="true">
              {dayName(i)}
            </div>
          ))}
          {days.map((d) => {
            const dt = new Date(d * 1000);
            const inMonth = dt.getUTCMonth() === cur.m;
            const items = byDay.get(d) ?? [];
            return (
              <div
                key={d}
                role="group"
                aria-label={s.fmt(d - tz, 'day')}
                className={'flxsm-day' + (inMonth ? '' : ' is-out') + (d < todayKey ? ' is-past' : '') + (d === todayKey ? ' is-today' : '') + (over === d ? ' is-over' : '')}
                onDragOver={(e) => {
                  if (drag) {
                    e.preventDefault();
                    setOver(d);
                  }
                }}
                onDragLeave={() => setOver((o) => (o === d ? null : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  dropOn(d);
                }}
              >
                <div className="flxsm-day-head">
                  <span aria-hidden="true">{dt.getUTCDate()}</span>
                  {d >= todayKey && (
                    <Button type="button" variant="ghost" size="icon-xs" className="flxsm-add" aria-label={t('New post')} title={t('New post')} onClick={() => addAt(d)}>
                      <Plus />
                    </Button>
                  )}
                </div>
                {items.slice(0, SHOWN).map((p) => (
                  <Button
                    key={p.id}
                    type="button"
                    variant="ghost"
                    size={null}
                    draggable={MOVABLE.has(p.status)}
                    onDragStart={() => setDrag(p.id)}
                    onDragEnd={() => {
                      setDrag(null);
                      setOver(null);
                    }}
                    className="flxsm-chip"
                    data-status={p.status}
                    onClick={() => s.detail(p)}
                    title={excerpt(p, t)}
                  >
                    <NetDot provider={p.targets[0]?.provider ?? ''} size={14} />
                    <span className="flxsm-chip-t">{s.fmt(postTime(p), 'time')}</span>
                    <span className="flxsm-chip-x">{excerpt(p, t)}</span>
                  </Button>
                ))}
                {items.length > SHOWN && (
                  <Button type="button" variant="link" size={null} className="flxsm-more-day" onClick={() => setView('list')}>
                    {t('+{n} more', { n: items.length - SHOWN })}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flxsm-agenda">
          {[...byDay.entries()]
            .sort((a, b) => a[0] - b[0])
            .filter(([d]) => new Date(d * 1000).getUTCMonth() === cur.m)
            .map(([d, items]) => (
              <Box key={d} title={s.fmt(d - tz, 'day')}>
                {items.map((p) => (
                  <Button key={p.id} type="button" variant="ghost" size={null} className="flxsm-agenda-row" onClick={() => s.detail(p)}>
                    <span className="flxsm-nowrap">{s.fmt(postTime(p), 'time')}</span>
                    <span className="flxsm-nets">
                      {p.targets.map((x) => (
                        <NetDot key={x.id} provider={x.provider} size={18} />
                      ))}
                    </span>
                    <span className="flxsm-agenda-x">{excerpt(p, t)}</span>
                  </Button>
                ))}
              </Box>
            ))}
          {![...byDay.keys()].some((d) => new Date(d * 1000).getUTCMonth() === cur.m) && <Blank text={t('No posts this month')} />}
        </div>
      )}
    </div>
  );
}
