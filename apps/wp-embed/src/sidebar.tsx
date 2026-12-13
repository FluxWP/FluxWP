/*!
 * ReUI 2.8.1, registry/bases/radix/ui/sidebar.tsx and hooks/use-mobile.ts
 * 34c839ca20c576c99b1eb16739509431f1e5e1aa. Adapted for WordPress's existing menu and user preferences.
 * MIT License, Copyright (c) 2025 Keenthemes Inc
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
 * following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or substantial
 * portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
 * LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
 * EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
 * IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
 * THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { Sheet, SheetContent, SheetTitle } from '@fluxwp/ui/reui';

const SIDEBAR_KEYBOARD_SHORTCUT = 'b';
const MOBILE_QUERY = '(max-width: 782px)';

interface SidebarHost {
  isOpen(): boolean;
  toggleFold(): void;
  drawerOpen(): boolean;
  paintDrawer(open: boolean): void;
  afterClose?: (() => void) | null;
  controls: null | { toggleSidebar(): void; setOpenMobile(open: boolean): void; refresh(): void };
}

type SidebarContextProps = {
  state: 'expanded' | 'collapsed';
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) throw new Error('useSidebar must be used within a SidebarProvider.');
  return context;
}

function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(() => window.matchMedia(MOBILE_QUERY).matches);
  React.useEffect(() => {
    const mql = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setIsMobile(mql.matches);
    mql.addEventListener('change', onChange);
    onChange();
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

// Controlled desktop variant. WordPress persists the fold setting per user and
// Flux Admin already handles its separate app rail and resize.
function SidebarProvider({ host, children }: { host: SidebarHost; children: React.ReactNode }) {
  const isMobile = useIsMobile();
  const [openMobile, setOpenMobile] = React.useState(host.drawerOpen);
  const [open, syncOpen] = React.useState(host.isOpen);
  const setOpen = React.useCallback((value: boolean | ((value: boolean) => boolean)) => {
    const openState = typeof value === 'function' ? value(open) : value;
    if (host.isOpen() !== openState) host.toggleFold();
  }, [host, open]);

  const toggleSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open);
  }, [isMobile, setOpen, setOpenMobile]);

  React.useLayoutEffect(() => {
    const refresh = () => syncOpen(host.isOpen());
    host.controls = { toggleSidebar, setOpenMobile, refresh };
    refresh();
    return () => { host.controls = null; };
  }, [host, toggleSidebar]);

  React.useLayoutEffect(() => {
    if (!isMobile && openMobile) setOpenMobile(false);
    host.paintDrawer(isMobile && openMobile);
  }, [host, isMobile, openMobile]);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.altKey || event.shiftKey || event.isComposing) return;
      if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable],[role="textbox"],.CodeMirror,.block-editor,[aria-modal="true"]:not(.flxa-sidebar-sheet)')) return;
      if (event.key === SIDEBAR_KEYBOARD_SHORTCUT && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebar]);

  const state = open ? 'expanded' : 'collapsed';
  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({ state, open, setOpen, isMobile, openMobile, setOpenMobile, toggleSidebar }),
    [state, open, setOpen, isMobile, openMobile, setOpenMobile, toggleSidebar],
  );
  return (
    <SidebarContext.Provider value={contextValue}>
      <div data-slot="sidebar-wrapper">{children}</div>
    </SidebarContext.Provider>
  );
}

function SidebarTrigger({ label }: { label: string }) {
  const { toggleSidebar } = useSidebar();
  return (
    <button type="button" data-sidebar="trigger" data-slot="sidebar-trigger" className="flxa-sidebar-close"
      aria-label={label} aria-controls="adminmenu" aria-expanded="true" onClick={toggleSidebar}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M6 18L18 6" />
      </svg>
    </button>
  );
}

// Keep the actual server-rendered menu, including its delegated handlers, role
// filtering, badges, sortable pins and scroll position. Never clone menu IDs.
function SidebarMenu({ menu }: { menu: HTMLElement }) {
  const slot = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const parent = menu.parentNode!;
    const next = menu.nextSibling;
    const scroll = menu.scrollTop;
    slot.current!.appendChild(menu);
    menu.scrollTop = scroll;
    return () => {
      const scroll = menu.scrollTop;
      parent.insertBefore(menu, next?.parentNode === parent ? next : null);
      menu.scrollTop = scroll;
    };
  }, [menu]);
  return <div ref={slot} data-sidebar="sidebar" data-slot="sidebar-inner" />;
}

type SidebarProps = { host: SidebarHost; menu: HTMLElement; portal: HTMLElement; heading: HTMLElement; label: string; close: string };

function Sidebar({ host, menu, portal, heading, label, close }: SidebarProps) {
  const { isMobile, state, openMobile, setOpenMobile } = useSidebar();
  const returnFocus = React.useRef<HTMLElement | null>(null);

  // Hydrate the menu in place. Moving it on desktop can reset focus and flicker
  // when the sidebar chunk arrives after the rest of WordPress.
  React.useLayoutEffect(() => {
    if (isMobile) return;
    menu.dataset.sidebar = 'sidebar';
    menu.dataset.state = state;
    menu.dataset.collapsible = state === 'collapsed' ? 'icon' : '';
    return () => {
      delete menu.dataset.sidebar;
      delete menu.dataset.state;
      delete menu.dataset.collapsible;
    };
  }, [isMobile, menu, state]);

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent container={portal} side="left" data-sidebar="sidebar" data-mobile="true"
          className="flxa-sidebar-sheet" showCloseButton={false} aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            host.afterClose = null;
            const focus = document.activeElement;
            returnFocus.current = focus instanceof HTMLElement && focus !== document.body ? focus : document.querySelector('[data-flxa-drawer], #wp-admin-bar-menu-toggle .ab-item');
            heading.querySelector<HTMLElement>('.flxa-sidebar-close')?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const palette = document.querySelector<HTMLElement>('.flxa-pal:not([hidden]) input');
            const afterClose = host.afterClose;
            host.afterClose = null;
            if (palette) palette.focus();
            else if (afterClose) afterClose();
            else if (document.activeElement === document.body) returnFocus.current?.focus({ preventScroll: true });
          }}
          onEscapeKeyDown={(event) => {
            if (portal.querySelector('.flxa-ctx')) event.preventDefault();
          }}>
          <SheetTitle className="screen-reader-text">{label}</SheetTitle>
          <div role="navigation" aria-label={label}>
            <SidebarMenu menu={menu} />
          </div>
          {createPortal(<SidebarTrigger label={close} />, heading)}
        </SheetContent>
      </Sheet>
    );
  }

  return null;
}

/** A page-level root survives every screen swap, including swaps between plugin bundles. */
export function mountAdminSidebar() {
  const admin = (window as Window & { FLXA?: { sidebarHost?: SidebarHost; i18n: { close: string; expandMenu: string } } }).FLXA;
  const host = admin?.sidebarHost;
  const menu = document.getElementById('adminmenuwrap');
  const heading = menu?.querySelector<HTMLElement>('#adminmenu > .flxa-side-head');
  if (!host || !admin || !menu?.parentElement || !heading || document.getElementById('flxa-reui-sidebar')) return;
  const label = menu.closest('[role="navigation"]')?.getAttribute('aria-label') || admin.i18n.expandMenu;
  const root = document.createElement('div');
  root.id = 'flxa-reui-sidebar';
  menu.before(root);
  const portal = document.createElement('div');
  portal.id = 'flxa-sidebar-portal';
  portal.className = 'flux-root flx-reui';
  document.body.appendChild(portal);
  createRoot(root).render(
    <SidebarProvider host={host}>
      <Sidebar host={host} menu={menu} portal={portal} heading={heading} label={label} close={admin.i18n.close} />
    </SidebarProvider>,
  );
}
