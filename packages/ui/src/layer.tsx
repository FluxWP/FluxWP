// The popup of our own date picker and select as a layer above whatever window its field sits in. A modal Dialog or
// Sheet keeps clicks, focus, the wheel and Esc to itself; a layer opened from inside it gets them back.
import type { ReactNode, Ref, SyntheticEvent } from 'react';
import * as Layer from '@radix-ui/react-dialog';

/** Where a popup is drawn: the screen around the field, so its colours apply. Not a part inside it (a table that is a size container would hold a fixed box). */
export function layerHost(el: Element | null): HTMLElement {
  let host: HTMLElement | null = null;
  for (let at = el?.closest<HTMLElement>('.flx-reui'); at; at = at.parentElement?.closest<HTMLElement>('.flx-reui')) host = at;
  return host ?? document.body;
}

const keep = (e: Event) => e.preventDefault();
// The window behind stops every scroll outside itself, on the document.
const scroll = (e: SyntheticEvent) => e.stopPropagation();

export function PopupLayer({ ref, onFocus, onClose, children }: {
  ref: Ref<HTMLDivElement>;
  /** Puts the focus into the popup: the window took it back when the popup asked for it too early. */
  onFocus: () => void;
  /** Esc while the focus is not in the popup; inside it the popup answers itself. */
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Layer.Root open modal={false}>
      <Layer.Content
        asChild
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          onFocus();
        }}
        onCloseAutoFocus={keep}
        onInteractOutside={keep}
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          if (!(e.target instanceof Element && e.target.closest('[data-flx-layer]'))) onClose();
        }}
        onWheel={scroll}
        onTouchMove={scroll}
      >
        <div ref={ref} role="presentation" aria-labelledby={undefined} data-flx-layer="">
          {children}
        </div>
      </Layer.Content>
    </Layer.Root>
  );
}
