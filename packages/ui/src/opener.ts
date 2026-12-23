// Focus after a window without a trigger closes (docs/flx-admin/TEMA.md): back to what opened it.
import { useState } from 'react';

/** Which element opened a window: a window opened from inside another one can outlive it. */
const OPENERS = new WeakMap<Element, HTMLElement>();
const DIALOG = '[role="dialog"]';

/** A menu item is gone as soon as it is chosen: the button of its menu stands for it. */
function source(el: HTMLElement | null): HTMLElement | null {
  const id = el?.closest('[role="menu"]')?.getAttribute('aria-labelledby');
  return (id ? document.getElementById(id) : null) ?? el;
}

/**
 * `const opener = useOpener()` in the component that is mounted together with its Dialog or Sheet, then
 * `<DialogContent ref={opener.ref} onCloseAutoFocus={opener.restore}>`.
 */
export function useOpener() {
  const [opener] = useState(() => {
    const from = source(document.activeElement as HTMLElement | null);
    const box = from?.closest(DIALOG) ?? null;
    return {
      ref: (el: HTMLElement | null) => {
        if (el && from) OPENERS.set(el, from);
      },
      restore: (ev: Event) => {
        ev.preventDefault();
        let to = from;
        let parent = box;
        while (to && !to.isConnected) {
          to = parent ? (OPENERS.get(parent) ?? null) : null;
          parent = to?.closest(DIALOG) ?? null;
        }
        // Something opened in the meantime keeps the focus.
        const now = document.activeElement;
        if (to && to !== document.body && (!now || now === document.body || !now.isConnected || !now.closest(DIALOG))) to.focus({ preventScroll: true });
      },
    };
  });
  return opener;
}
