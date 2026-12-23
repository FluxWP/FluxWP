// Empty, missing and "opens on the website" states of a manifest screen, and the shape of one that is loading.
import type { ReactNode } from 'react';
import { Empty } from '@fluxwp/ui';
import { Card, CardContent, Skeleton } from '@fluxwp/ui/reui';

export function Blank({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <Card className="fx-blank flx-reui">
      <CardContent>
        <Empty title={title} body={body} />
        {children}
      </CardContent>
    </Card>
  );
}

export const Waiting = () => <Skeleton className="fx-skel flx-reui" />;
