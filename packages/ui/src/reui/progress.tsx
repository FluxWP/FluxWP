// A progress bar. Without a value it only says that work goes on.
import { clsx as cn } from 'clsx';

export interface ProgressProps {
  value?: number | null;
  max?: number;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

function Progress({ value, max = 100, tone = 'default', className, ...label }: ProgressProps) {
  const known = typeof value === 'number' && Number.isFinite(value);
  const share = known && max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      data-slot="progress"
      data-tone={tone}
      data-indeterminate={known ? undefined : true}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={known ? value : undefined}
      className={cn('cn-progress', className)}
      {...label}
    >
      <span style={known ? { width: share + '%' } : undefined} />
    </div>
  );
}

export { Progress };
