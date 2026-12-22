// One choice out of a few, side by side. Real radio inputs: arrow keys, forms and screen readers need no code.
import { useId, type ReactNode } from 'react';
import { clsx as cn } from 'clsx';

export interface SegmentedOption<V extends string> {
  value: V;
  label?: ReactNode;
  icon?: ReactNode;
  /** Tooltip, and the name of an option that shows only an icon. */
  title?: string;
  disabled?: boolean;
}

export interface SegmentedProps<V extends string> {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly SegmentedOption<V>[];
  size?: 'default' | 'sm';
  /** The options share the whole width. */
  full?: boolean;
  disabled?: boolean;
  name?: string;
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

function Segmented<V extends string>({ value, onValueChange, options, size = 'default', full, disabled, name, className, ...group }: SegmentedProps<V>) {
  const auto = useId();
  return (
    <div role="radiogroup" data-slot="segmented" data-size={size} data-full={full || undefined} className={cn('cn-segmented', className)} {...group}>
      {options.map((o) => (
        <label key={o.value} className="cn-segmented-item" title={o.title}>
          <input
            type="radio"
            name={name ?? auto}
            value={o.value}
            checked={o.value === value}
            disabled={disabled || o.disabled}
            aria-label={o.label == null ? o.title : undefined}
            onChange={() => onValueChange(o.value)}
          />
          <span>
            {o.icon}
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

export { Segmented };
