// Keyboard: J/K walk the list, single letters press the button of the open email that carries data-flxm-key.
import { useEffect, useRef, useState, type RefObject } from 'react';

const TYPING = 'input,textarea,select,[contenteditable="true"],[role="combobox"],[role="listbox"],[role="dialog"],dialog';

export function useKeys(root: RefObject<HTMLElement | null>, actions: { compose: () => void; back: () => void; reading: boolean }) {
  const [help, setHelp] = useState(false);
  const act = useRef(actions);
  act.current = actions;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = root.current;
      const at = e.target instanceof Element ? e.target : null;
      if (!el || !el.offsetParent || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || at?.closest(TYPING)) return;
      // Another panel of the page (Flux AI chat) has the focus, or a dialog is open.
      if (at && at !== document.body && !el.contains(at)) return;
      if (Array.from(document.querySelectorAll('dialog[open], [aria-modal="true"]')).some((d) => d.getClientRects().length)) return;
      const key = e.key.toLowerCase();
      const press = (name: string) => el.querySelector<HTMLButtonElement>(`[data-flxm-key="${name}"]:not(:disabled)`)?.click();
      const items = Array.from(el.querySelectorAll<HTMLElement>('[data-flxm-item]'));
      if (key === '?') setHelp((h) => !h);
      else if (key === '/') el.querySelector<HTMLElement>('[data-flxm-search]')?.focus();
      else if (key === 'c') act.current.compose();
      else if (key === 'j' || key === 'k') {
        const i = items.findIndex((x) => x.classList.contains('is-active'));
        const next = items[i < 0 ? 0 : i + (key === 'j' ? 1 : -1)];
        if (!next) return;
        setHelp(false);
        next.click();
        next.scrollIntoView({ block: 'nearest' });
      } else if (key === 'u' || key === 'escape') {
        if (help) setHelp(false);
        else if (el.querySelector('[data-flxm-key="u"]')) press('u');
        else if (act.current.reading) act.current.back();
        else return;
      } else if (['r', 'a', 'f', 's', 'm'].includes(key)) press(key);
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [root, help]);
  return { help, setHelp };
}
