// A number with its name: the summary row on top of a screen. With a click it is a filter or a link to the details.
import type { ReactNode } from 'react';
import { clsx as cn } from 'clsx';

export interface StatProps {
  label: ReactNode;
  value: ReactNode;
  /** Under the number: a comparison, a unit, a date. */
  note?: ReactNode;
  icon?: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  onClick?: () => void;
  /** The filter this number stands for is on. */
  active?: boolean;
  className?: string;
}

/** Lays Stat cards out in one row that wraps. */
function StatGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-slot="stat-group" className={cn('cn-stat-group', className)}>
      {children}
    </div>
  );
}

function Stat({ label, value, note, icon, tone = 'default', onClick, active, className }: StatProps) {
  const body = (
    <>
      <span className="cn-stat-label">
        {icon}
        {label}
      </span>
      <strong className="cn-stat-value">{value}</strong>
      {note != null && note !== '' ? <span className="cn-stat-note">{note}</span> : null}
    </>
  );
  const props = { 'data-slot': 'stat', 'data-tone': tone, className: cn('cn-stat', className) };
  if (!onClick) return <div {...props}>{body}</div>;
  return (
    <button type="button" aria-pressed={active} onClick={onClick} {...props}>
      {body}
    </button>
  );
}

export { Stat, StatGroup };
