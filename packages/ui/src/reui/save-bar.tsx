// Save at the end of a settings form. It stays in view while there is something to save.
import type { ReactNode } from 'react';
import { clsx as cn } from 'clsx';
import { Button } from './button';

export interface SaveBarProps {
  label: string;
  busyLabel?: string;
  busy?: boolean;
  dirty?: boolean;
  /** Nothing to save yet, or what is typed cannot be saved. */
  disabled?: boolean;
  /** Shown while there is something to save. */
  dirtyLabel?: string;
  /** Without it the button submits its form. */
  onSave?: () => void;
  resetLabel?: string;
  onReset?: () => void;
  /** More buttons or a note. */
  children?: ReactNode;
  className?: string;
}

function SaveBar({ label, busyLabel, busy = false, dirty = false, disabled = false, dirtyLabel, onSave, resetLabel, onReset, children, className }: SaveBarProps) {
  return (
    <div data-slot="save-bar" data-dirty={dirty || undefined} className={cn('cn-save-bar', className)}>
      <Button type={onSave ? 'button' : 'submit'} disabled={busy || disabled} onClick={onSave}>
        {busy && busyLabel ? busyLabel : label}
      </Button>
      {dirty && onReset && resetLabel ? (
        <Button type="button" variant="outline" disabled={busy} onClick={onReset}>
          {resetLabel}
        </Button>
      ) : null}
      {children}
      <span className="cn-save-bar-note" role="status">
        {dirty && !busy ? dirtyLabel : null}
      </span>
    </div>
  );
}

export { SaveBar };
