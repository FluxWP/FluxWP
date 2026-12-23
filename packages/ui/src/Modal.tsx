import { useEffect, type ReactNode } from 'react';
import { useOpener } from './opener';
import { useOverlay } from './overlay';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './reui/dialog';

/** A small window that is open for as long as it is mounted. New screens use `Dialog` from '@fluxwp/ui/reui' directly. */
export function Modal({ title, onClose, children, wide }: { title?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const opener = useOpener();
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent ref={opener.ref} className={wide ? 'flx-modal flx-modal--wide' : 'flx-modal'} aria-describedby={undefined} onCloseAutoFocus={opener.restore}>
        <DialogHeader className={title ? undefined : 'sr-only'}>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="flx-modal__body">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
