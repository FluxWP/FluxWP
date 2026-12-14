// Compact, controlled ReUI Select for form fields and filter bars.
import { Children, Fragment, isValidElement, type ComponentProps, type ReactNode } from 'react';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from './select';

type SelectOptionProps = Omit<ComponentProps<typeof SelectItem>, 'value'> & { value: string | number };

export function SelectOption({ value, ...props }: SelectOptionProps) {
  return <SelectItem {...props} value={String(value)} />;
}

// Radix accepts the empty value in forms and displays its placeholder on the trigger.
// Reuse the option’s localized label so the visible text and posted value stay in sync.
function emptyLabel(options: ReactNode): ReactNode {
  for (const option of Children.toArray(options)) {
    if (!isValidElement<{ value?: string; children?: ReactNode }>(option)) continue;
    if (option.type === SelectOption && option.props.value === '') return option.props.children;
    if (option.type === Fragment || option.type === SelectGroup) {
      const label = emptyLabel(option.props.children);
      if (label != null) return label;
    }
  }
}

type SelectFieldProps = Omit<ComponentProps<typeof SelectTrigger>, 'value' | 'onChange' | 'type'> & {
  value?: string | number;
  onValueChange: (value: string) => void;
  required?: boolean;
  iconOnly?: boolean;
};

export function SelectField({
  value = '', onValueChange, name, form, required, disabled, children, iconOnly, ...trigger
}: SelectFieldProps) {
  return (
    <Select value={String(value)} onValueChange={onValueChange} name={name} form={form} required={required} disabled={disabled}>
      <SelectTrigger {...trigger} type="button" data-icon-only={iconOnly || undefined}>
        <SelectValue placeholder={value === '' ? emptyLabel(children) : undefined} />
      </SelectTrigger>
      <SelectContent position="popper" align="start">{children}</SelectContent>
    </Select>
  );
}
