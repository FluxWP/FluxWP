// The shape of content that is on its way. Give it a size with className or style; the screen says "loading" itself.
import type { ComponentProps } from 'react';
import { clsx as cn } from 'clsx';

function Skeleton({ className, ...props }: ComponentProps<'span'>) {
  return <span data-slot="skeleton" aria-hidden="true" className={cn('cn-skeleton', className)} {...props} />;
}

export { Skeleton };
