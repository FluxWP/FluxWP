// Two blocks most screens need, drawn once: a titled card and a message in the page.
import type { ReactNode } from 'react';
import { Alert, AlertAction, AlertDescription, Card, CardAction, CardContent, CardHeader, CardTitle } from '@fluxwp/ui/reui';
import './parts.css';

/** One titled block of a page. */
export function Section({ title, actions, id, children }: { title: ReactNode; actions?: ReactNode; id?: string; children: ReactNode }) {
  return (
    <Card id={id}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        {actions && <CardAction className="flx-acts">{actions}</CardAction>}
      </CardHeader>
      <CardContent className="flx-stack">{children}</CardContent>
    </Card>
  );
}

/** A message in the page. */
export function Note({ tone, role, children, action }: { tone: 'success' | 'warning' | 'destructive' | 'default'; role?: 'alert' | 'status' | 'note'; children: ReactNode; action?: ReactNode }) {
  return (
    <Alert variant={tone} role={role ?? (tone === 'destructive' ? 'alert' : 'status')}>
      <AlertDescription>{children}</AlertDescription>
      {action && <AlertAction>{action}</AlertAction>}
    </Alert>
  );
}
