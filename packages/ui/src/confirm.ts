// flx-brand's dialog (wp-admin has no native confirm/alert in FluxWP); the browser's one only outside wp-admin.
declare global {
  interface Window {
    flxDialog?: { confirm: (o: { message: string; danger?: boolean }) => Promise<boolean>; alert?: (message: string) => Promise<void> };
  }
}

/**
 * The question stands above every window. A Dialog or Sheet behind it must not take a click on its buttons for a click
 * outside, nor its Esc for its own: it would close, or ask the same question again.
 */
function above(): () => void {
  const stop = (e: Event) => {
    if (!(e instanceof KeyboardEvent) || e.key === 'Escape') e.stopPropagation();
  };
  const events = ['keydown', 'pointerdown', 'focusin'] as const;
  for (const name of events) window.addEventListener(name, stop, true);
  // A modal window takes the clicks of the whole page away; the question opens a moment later and needs its own back.
  const clicks = window.setTimeout(() => {
    for (const el of document.querySelectorAll<HTMLElement>('dialog[open]')) el.style.pointerEvents = 'auto';
  });
  return () => {
    window.clearTimeout(clicks);
    for (const name of events) window.removeEventListener(name, stop, true);
  };
}

/** Asks yes/no in the shared dialog, as the classic pages did (window.flxDialog.confirm). */
export async function confirmDialog(message: string, danger = false): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!window.flxDialog) return window.confirm(message);
  const done = above();
  try {
    return await window.flxDialog.confirm({ message, danger });
  } finally {
    done();
  }
}
