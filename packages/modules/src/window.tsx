// A window that is mounted when it opens and has no trigger of its own (docs/flx-admin/TEMA.md): the focus goes back
// to what opened it, the embedded web view of the app makes room, a click on a message does not close it.
import { useEffect, type ReactNode } from 'react';
import { useOverlay } from '@fluxwp/ui';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@fluxwp/ui/reui';
import { useOpener } from './opener';
import './window.css';

export interface WindowProps {
  title: string;
  /** Under the title: what the window asks or does. */
  text?: ReactNode;
  size?: 'md' | 'lg' | 'full';
  className?: string;
  /** Work goes on: only a button inside closes it. */
  locked?: boolean;
  onClose: () => void;
  children?: ReactNode;
}

/** A click on a message of the panel is not a click next to the window. */
export function keepForMessage(e: { target: EventTarget | null; preventDefault: () => void }) {
  if (e.target instanceof Element && e.target.closest('[data-slot=toasts]')) e.preventDefault();
}

export function Window({ title, text, size = 'md', className, locked, onClose, children }: WindowProps) {
  const opener = useOpener();
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (
    <Dialog open onOpenChange={(open) => !open && !locked && onClose()}>
      <DialogContent
        ref={opener.ref}
        className={'flx-window is-' + size + (className ? ' ' + className : '')}
        showCloseButton={!locked}
        aria-modal="true"
        {...(text ? {} : { 'aria-describedby': undefined })}
        onCloseAutoFocus={opener.restore}
        onInteractOutside={(e) => {
          if (locked) e.preventDefault();
          else keepForMessage(e);
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {text && <DialogDescription>{text}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
