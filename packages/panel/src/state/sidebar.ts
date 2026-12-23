// Sol menü görünüm tercihleri (cihaza özel): genişlik, kapalı/açık, açık alt menüler.
import { create } from 'zustand';

const KEY = 'flux.sidebar';
export const SIDEBAR_MIN = 200;
export const SIDEBAR_MAX = 420;
const DEFAULT = 260;

/** Up to this width the menu is a drawer over the page instead of a column beside it. */
const NARROW = '(max-width: 760px)';

interface SidebarState {
  narrow: boolean;
  /** Is the drawer open? Kept for this visit only. */
  drawer: boolean;
  width: number;
  collapsed: boolean;
  /** Alt menüsü açık öğeler (id). */
  open: string[];
  /** Kapalı menü grupları (id). */
  closedGroups: string[];
  setWidth(w: number): void;
  toggle(): void;
  setDrawer(open: boolean): void;
  toggleOpen(id: string, force?: boolean): void;
  toggleGroup(id: string): void;
}

function read(): Partial<SidebarState> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

export const useSidebar = create<SidebarState>((set, get) => {
  const init = read();
  const save = () => {
    const { width, collapsed, open, closedGroups } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ width, collapsed, open, closedGroups }));
    } catch {
      /* depolama yok */
    }
  };
  const mq = typeof matchMedia === 'function' ? matchMedia(NARROW) : null;
  mq?.addEventListener('change', (e) => set({ narrow: e.matches, drawer: false }));
  return {
    narrow: mq?.matches ?? false,
    drawer: false,
    width: Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, Number(init.width) || DEFAULT)),
    collapsed: !!init.collapsed,
    open: Array.isArray(init.open) ? init.open : [],
    closedGroups: Array.isArray(init.closedGroups) ? init.closedGroups : [],
    toggleGroup: (id) => {
      const c = get().closedGroups;
      set({ closedGroups: c.includes(id) ? c.filter((x) => x !== id) : [...c, id] });
      save();
    },
    setWidth: (w) => (set({ width: Math.round(Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, w))) }), save()),
    toggle: () => {
      if (get().narrow) set({ drawer: !get().drawer });
      else (set({ collapsed: !get().collapsed }), save());
    },
    setDrawer: (drawer) => set({ drawer }),
    toggleOpen: (id, force) => {
      const has = get().open.includes(id);
      const want = force ?? !has;
      if (want === has) return;
      set({ open: want ? [...get().open, id] : get().open.filter((x) => x !== id) });
      save();
    },
  };
});

/** The menu is out of sight: hidden beside the page, or its drawer is closed. */
export const useMenuHidden = () => useSidebar((s) => (s.narrow ? !s.drawer : s.collapsed));
