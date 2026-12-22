// One form field: label, control, error and help, wired together for screen readers.
import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { clsx as cn } from 'clsx';
import { Label } from './label';

interface ControlProps {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
  'aria-required'?: boolean | 'true' | 'false';
}

export interface FieldProps {
  label: ReactNode;
  /** One control that takes `id` (Input, Textarea, SelectField, NativeSelect, ColorField). Several controls: set `group`. */
  children: ReactNode;
  /** Under the control. */
  help?: ReactNode;
  /** Under the control in the danger tone; it also marks the control as invalid. */
  error?: ReactNode;
  /** Next to the label: a badge, a link. */
  aside?: ReactNode;
  required?: boolean;
  /** `row`: the label is on the left on wide screens, as on a settings page. */
  layout?: 'stack' | 'row';
  /** The label names a group (choices, several controls) instead of one control. */
  group?: boolean;
  id?: string;
  className?: string;
}

function Field({ label, children, help, error, aside, required, layout = 'stack', group = false, id, className }: FieldProps) {
  const auto = useId();
  const control = !group && Children.count(children) === 1 && isValidElement<ControlProps>(children) ? (children as ReactElement<ControlProps>) : null;
  const controlId = control?.props.id ?? id ?? auto;
  const labelId = controlId + '-label';
  const errorId = controlId + '-error';
  const helpId = controlId + '-help';
  const describedBy = [control?.props['aria-describedby'], error && errorId, help && helpId].filter(Boolean).join(' ') || undefined;
  const text = (
    <>
      {label}
      {required ? (
        <span className="cn-field-required" aria-hidden="true">
          *
        </span>
      ) : null}
    </>
  );
  return (
    <div
      data-slot="field"
      data-layout={layout}
      data-invalid={error ? true : undefined}
      className={cn('cn-field', className)}
      {...(control ? {} : { role: 'group', 'aria-labelledby': labelId, 'aria-describedby': describedBy })}
    >
      <div className="cn-field-head">
        {control ? (
          <Label id={labelId} htmlFor={controlId}>
            {text}
          </Label>
        ) : (
          <span id={labelId} className="cn-label">
            {text}
          </span>
        )}
        {aside}
      </div>
      <div className="cn-field-body">
        {control
          ? cloneElement(control, {
              id: controlId,
              ...(describedBy ? { 'aria-describedby': describedBy } : {}),
              ...(error ? { 'aria-invalid': true } : {}),
              ...(required ? { 'aria-required': true } : {}),
            })
          : children}
        {error ? (
          <div id={errorId} className="cn-field-error" role="alert">
            {error}
          </div>
        ) : null}
        {help ? (
          <div id={helpId} className="cn-field-help">
            {help}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export { Field };
