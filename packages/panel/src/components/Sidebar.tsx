import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, ChevronDown, ChevronRight, Search } from 'lucide-react';
import type { Account } from '@fluxwp/core';
import { MenuIcon } from '@fluxwp/ui';
import { Badge, Button } from '@fluxwp/ui/reui';
import { AccountCard } from './AccountCard';
import { SiteLogo, type SiteBrand } from './SiteLogo';
import { TitleBar } from './TitleBar';
import { UpdateBanner } from './UpdateBanner';
import { useMenuHidden, useSidebar } from '../state/sidebar';
import type { Route } from '../state/route';
import type { SideGroup, SideLink } from '../shell/links';

const MOD_KEY = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.userAgent) ? '⌘' : 'Ctrl ';

export function Sidebar({ account, site, pins, groups, activeId, childId, onSearch, onOpen, actions = [] }: {
  account: Account;
  site: SiteBrand;
  pins: SideLink[];
  groups: SideGroup[];
  activeId: string | null;
  childId: string | null;
  onSearch: () => void;
  onOpen: (route: Route) => void;
  actions?: SideLink[];
}) {
  const { t } = useTranslation();
  const { narrow, width, open, closedGroups, setWidth, toggleOpen, toggleGroup } = useSidebar();
  const hidden = useMenuHidden();
  const [resizing, setResizing] = useState(false);

  useEffect(() => {
    const a = [...pins, ...groups.flatMap((g) => g.items)].find((n) => n.id === activeId);
    if (a && a.children.length > 1) toggleOpen(a.id, true);
  }, [activeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const startX = useRef(0);
  const startW = useRef(0);
  const onResizeDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    startX.current = e.clientX;
    startW.current = width;
    setResizing(true);
    document.documentElement.classList.add('flux-resizing');
  };
  const onResizeMove = (e: React.PointerEvent) => resizing && setWidth(startW.current + (e.clientX - startX.current) * (document.documentElement.dir === 'rtl' ? -1 : 1));
  const onResizeUp = () => (setResizing(false), document.documentElement.classList.remove('flux-resizing'));
  const bell = actions.find((a) => a.route.kind === 'shell' && a.route.name === 'notifications');

  return (
    <aside className={'sidebar' + (resizing ? ' resizing' : '') + (hidden ? ' collapsed' : '')} style={narrow ? undefined : { width: hidden ? 0 : width }} inert={hidden}>
      <div className="sidebar-in" style={narrow ? undefined : { width }}>
        <div className="sidebar-top" data-tauri-drag-region>
          <TitleBar />
          <div className="brand-logo" data-tauri-drag-region><SiteLogo site={site} /></div>
          <div className="sidebar-find">
            <Button type="button" variant="outline" size={null} className="search-btn" onClick={onSearch}>
              <Search size={15} />
              <span className="grow">{t('nav.search')}</span>
              <kbd>{MOD_KEY}K</kbd>
            </Button>
            <Button type="button" variant="ghost" size="icon" aria-label={t('desktop.notifications')} onClick={() => onOpen(bell?.route ?? { kind: 'shell', name: 'notifications' })}>
              <Bell size={16} />
            </Button>
          </div>
        </div>
        <nav className="nav" aria-label={t('nav.menu')}>
          {pins.length > 0 && <Pins pins={pins} activeId={activeId} childId={childId} onOpen={onOpen} />}
          {groups.map((g) => {
            const shut = g.collapsed ? !closedGroups.includes(g.id) : closedGroups.includes(g.id);
            return (
              <section key={g.id} className={'nav-group' + (shut ? ' shut' : '')}>
                <Button type="button" variant="ghost" size={null} className="nav-group-head" onClick={() => toggleGroup(g.id)} aria-expanded={!shut}>
                  <span className="grow">{g.label || t(`nav.groups.${g.id}`, { defaultValue: g.id })}</span>
                  <ChevronDown size={15} />
                </Button>
                <div className="nav-group-body">
                  <div className="nav-group-inner">
                    {g.items.map((n) => {
                      const active = n.id === activeId;
                      const hasSub = n.children.length > 0;
                      const isOpen = hasSub && open.includes(n.id);
                      return (
                        <div key={n.id} className="nav-row">
                          <Button
                            type="button"
                            variant="ghost"
                            size={null}
                            className={'nav-item' + (active ? ' active' : '')}
                            tabIndex={shut ? -1 : 0}
                            onClick={() => {
                              onOpen(n.route);
                              if (hasSub) toggleOpen(n.id, true);
                            }}
                            aria-current={active ? 'page' : undefined}
                          >
                            <MenuIcon slug={n.slug} icon={n.icon} iconUrl={n.iconUrl} size={28} />
                            <span className="grow ellipsis-1">{n.title}</span>
                            {n.badge ? <Badge radius="full" className="nav-badge">{n.badge}</Badge> : null}
                          </Button>
                          {hasSub && (
                            <Button type="button" variant="ghost" size="icon-sm" className={'nav-caret' + (isOpen ? ' open' : '')} tabIndex={shut ? -1 : 0} onClick={() => toggleOpen(n.id)} aria-expanded={isOpen} aria-label={t('nav.submenu')}>
                              <ChevronRight size={16} />
                            </Button>
                          )}
                          {hasSub && (
                            <div className={'nav-children' + (isOpen ? ' open' : '')} aria-hidden={!isOpen}>
                              <div className="nav-children-inner">
                                {n.children.map((c) => (
                                  <Button key={c.id} type="button" variant="ghost" size={null} tabIndex={isOpen && !shut ? 0 : -1} className={'nav-child' + (active && childId === c.id ? ' active' : '')} aria-current={active && childId === c.id ? 'page' : undefined} onClick={() => onOpen(c.route)}>
                                    <span className="grow ellipsis-1">{c.title}</span>
                                  </Button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <UpdateBanner />
          <AccountCard active={account} />
        </div>
        {!narrow && <div
          className="sidebar-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label={t('nav.resize')}
          onPointerDown={onResizeDown}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeUp}
          onPointerCancel={onResizeUp}
          onDoubleClick={() => setWidth(260)}
        />}
      </div>
    </aside>
  );
}

function Pins({ pins, activeId, childId, onOpen }: { pins: SideLink[]; activeId: string | null; childId: string | null; onOpen: (route: Route) => void }) {
  const { t } = useTranslation();
  const wideId = pins.find((n) => n.id === activeId && n.children.length > 1)?.id ?? null;
  const ordered = wideId ? [...pins.filter((n) => n.id !== wideId), pins.find((n) => n.id === wideId)!] : pins;
  const box = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const rects = useRef<{ w: number; at: Map<string, { x: number; y: number }> } | null>(null);
  const prevWide = useRef<string | null>(wideId);

  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const base = root.getBoundingClientRect();
    const at = new Map<string, { x: number; y: number }>();
    els.current.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      at.set(id, { x: r.left - base.left, y: r.top - base.top });
    });
    const prev = rects.current;
    const changed = prevWide.current !== wideId;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (changed && prev && Math.abs(prev.w - base.width) < 1 && !reduce) {
      els.current.forEach((el, id) => {
        const a = prev.at.get(id);
        const b = at.get(id);
        if (!a || !b) return;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }
    rects.current = { w: base.width, at };
    prevWide.current = wideId;
  }, [wideId, pins]);

  const ref = (id: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(id, el);
    else els.current.delete(id);
  };

  return (
    <div className="nav-pins" ref={box}>
      {ordered.map((n) => {
        const active = n.id === activeId;
        if (n.id !== wideId) {
          return (
            <Button key={n.id} type="button" variant="outline" size={null} ref={ref(n.id)} className={'nav-pin' + (active ? ' active' : '')} onClick={() => onOpen(n.route)} aria-current={active ? 'page' : undefined}>
              <MenuIcon slug={n.slug} icon={n.icon} iconUrl={n.iconUrl} size={34} />
              {n.badge ? <Badge radius="full" className="nav-badge">{n.badge}</Badge> : null}
              <span className="ellipsis-1">{n.title}</span>
            </Button>
          );
        }
        return (
          <div key={n.id} ref={ref(n.id)} className="nav-pin wide active">
            <Button type="button" variant="ghost" size={null} className="nav-pin-head" onClick={() => onOpen(n.route)} aria-current="page">
              <MenuIcon slug={n.slug} icon={n.icon} iconUrl={n.iconUrl} size={34} />
              <span className="ellipsis-1">{n.title}</span>
              {n.badge ? <Badge radius="full" className="nav-badge">{n.badge}</Badge> : null}
            </Button>
            <div className="nav-pin-sub" role="group" aria-label={t('nav.submenu')}>
              {n.children.map((c) => (
                <Button key={c.id} type="button" variant="ghost" size={null} className={'nav-child' + (c.id === childId ? ' active' : '')} onClick={() => onOpen(c.route)} aria-current={c.id === childId ? 'page' : undefined}>
                  <span className="grow ellipsis-1">{c.title}</span>
                  {c.id === childId ? <ChevronRight size={15} /> : null}
                </Button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
