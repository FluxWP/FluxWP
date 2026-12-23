// Read-only rows of the user window: icon, name of the value, the value, and what can be done with it.
import type { ReactNode } from 'react';

export function InfoGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flxr-group">
      <h3 className="flxpp-sub">{title}</h3>
      {children}
    </section>
  );
}

export function InfoRow({ icon, label, note, action, children }: { icon: ReactNode; label: string; note?: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flxr-info">
      {icon}
      <div className="flxr-info__text">
        <span className="flxpp-note">{label}</span>
        <span>{children || '—'}</span>
        {note && <span className="flxpp-note">{note}</span>}
      </div>
      {action}
    </div>
  );
}
