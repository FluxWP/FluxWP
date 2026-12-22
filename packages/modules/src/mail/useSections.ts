// Address of a screen that owns several wp-admin menu pages. WordPress owns the menu address (admin.php?page=…),
// the screen owns the hash (#/queue?campaign=5). In wp-admin the shared navigator (screens.js) keeps the address,
// the title and the menu highlight in step; in the app the hash is enough.
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import { sectionNavigator, type SectionNavigator } from '../sectionNavigation';

export interface Sections {
  /** Any element inside the mounted screen. */
  root: RefObject<HTMLElement | null>;
  wp: boolean;
  start: string | undefined;
  /** The real address of a hash, or null when this screen does not own it. */
  resolve: (url: URL, initial: boolean) => string | null;
  show: (hash: string, start: string | undefined) => void;
  /** Loads the page when the navigator cannot open the hash in place (missing scripts, unsaved form). */
  load: (hash: string) => boolean;
}

/** Returns go('#/…'). */
export function useSections(sections: Sections): (hash: string) => void {
  const ref = useRef(sections);
  ref.current = sections;
  const nav = useRef<SectionNavigator | null>(null);
  const { wp, start } = sections;
  useLayoutEffect(() => {
    const screens = wp ? sectionNavigator() : undefined;
    const el = ref.current.root.current?.closest<HTMLElement>('.flx-screen');
    if (screens && el) {
      nav.current = screens;
      const unbind = screens.bindSections(el, {
        resolve: (url, initial) => ref.current.resolve(url, initial === true),
        show: (hash, begin, scroll) => {
          if (scroll) window.scrollTo?.({ top: 0 });
          ref.current.show(hash, begin);
        },
      });
      return () => {
        nav.current = null;
        unbind();
      };
    }
    const on = () => ref.current.show(window.location.hash, start);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [wp, start]);

  return useCallback((hash: string) => {
    if (nav.current?.go(hash)) return;
    if (nav.current && ref.current.load(hash)) return;
    window.location.hash = hash.replace(/^#/, '');
    ref.current.show(hash, ref.current.start);
  }, []);
}
