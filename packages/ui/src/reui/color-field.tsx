// A colour as a swatch and its code. An empty value means "use the default": the swatch then shows `fallback`.
import { clsx as cn } from 'clsx';
import { Button } from './button';
import { Input } from './input';

export interface ColorFieldProps {
  value: string;
  onValueChange: (value: string) => void;
  /** The colour in use while the value is empty. */
  fallback?: string;
  /** Shows a button that empties the value. */
  resetLabel?: string;
  /** Only the swatch, for a row that already has its text. */
  swatchOnly?: boolean;
  id?: string;
  name?: string;
  disabled?: boolean;
  /** Codes the form accepts, e.g. `#[0-9A-Fa-f]{6}`: the browser stops the save at any other text. */
  pattern?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
}

/** `#abc` and `#aabbcc` for a colour input, or null. */
function hex(value: string | undefined): string | null {
  const v = (value ?? '').trim();
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  return /^#[0-9a-f]{3}$/i.test(v) ? '#' + v.slice(1).replace(/./g, '$&$&').toLowerCase() : null;
}

function ColorField({ value, onValueChange, fallback, resetLabel, swatchOnly, id, name, disabled, pattern, className, ...aria }: ColorFieldProps) {
  const label = aria['aria-label'];
  return (
    <span data-slot="color-field" className={cn('cn-color-field', className)}>
      <input
        type="color"
        value={hex(value) ?? hex(fallback) ?? '#000000'}
        disabled={disabled}
        data-empty={value ? undefined : true}
        onChange={(e) => onValueChange(e.target.value)}
        {...(swatchOnly ? { id, name, ...aria } : { 'aria-hidden': true, tabIndex: -1 })}
      />
      {swatchOnly ? null : (
        <Input
          {...aria}
          type="text"
          dir="ltr"
          id={id}
          name={name}
          value={value}
          disabled={disabled}
          maxLength={7}
          pattern={pattern}
          spellCheck={false}
          autoComplete="off"
          placeholder={fallback || '#1F2937'}
          onChange={(e) => onValueChange(e.target.value)}
        />
      )}
      {resetLabel && value ? (
        <Button type="button" variant="ghost" size="sm" disabled={disabled} aria-label={label ? resetLabel + ': ' + label : undefined} onClick={() => onValueChange('')}>
          {resetLabel}
        </Button>
      ) : null}
    </span>
  );
}

export { ColorField };
