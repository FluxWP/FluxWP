// Manifest form. Field rules and submit live in useFormController; this file only draws the controls.
import { Controller, type Control, type UseFormRegisterReturn } from 'react-hook-form';
import type { FormField, FormScreen as FormModel, Manifest } from '@fluxwp/manifest';
import { useFormController, useRenderer } from '@fluxwp/runtime';
import { Check, DatePicker } from '@fluxwp/ui';
import { Alert, AlertDescription, Button, ColorField, Field, Input, Segmented, Textarea } from '@fluxwp/ui/reui';
import { Waiting } from './blank';
import { Choice } from './ui';
import { useMinWidth, TABLE_MIN } from './width';

const INPUT_TYPE: Partial<Record<FormField['type'], string>> = { email: 'email', url: 'url', number: 'number', time: 'time', phone: 'tel', secret: 'password' };

type Shown = ReturnType<typeof useFormController>['fields'][number];

interface RowProps {
  f: Shown;
  control: Control<Record<string, unknown>>;
  /** The controlled fields take the rules here, the plain ones through `register`. */
  rules: ReturnType<ReturnType<typeof useFormController>['rules']>;
  register: () => UseFormRegisterReturn;
  value: () => unknown;
  error: string;
}

function FormRow({ f, control, rules, register, value, error }: RowProps) {
  const cls = f.width === 'half' ? 'half' : undefined;
  const shell = { label: f.label, help: f.help, error: error || undefined, required: f.required, className: cls };
  const options = Array.isArray(f.options) ? f.options : null;

  if (f.type === 'switch') {
    return (
      <Controller
        control={control}
        name={f.name}
        rules={rules}
        render={({ field }) => <Check switch className={cls} checked={!!field.value} disabled={f.readonly} onChange={field.onChange} note={f.help} error={error || undefined}>{f.label}</Check>}
      />
    );
  }
  if (options && (f.type === 'segmented' || f.type === 'select')) {
    return (
      <Controller
        control={control}
        name={f.name}
        rules={rules}
        render={({ field }) =>
          f.type === 'segmented' ? (
            <Field {...shell} group><Segmented aria-label={f.label} value={String(field.value ?? '')} onValueChange={field.onChange} options={options} disabled={f.readonly} /></Field>
          ) : (
            <Field {...shell}><Choice value={String(field.value ?? '')} onChange={field.onChange} options={options} disabled={f.readonly} /></Field>
          )
        }
      />
    );
  }
  if (f.type === 'date' || f.type === 'datetime' || f.type === 'color') {
    return (
      <Controller
        control={control}
        name={f.name}
        rules={rules}
        render={({ field }) => (
          <Field {...shell}>
            {f.type === 'color' ? (
              <ColorField value={String(field.value ?? '')} onValueChange={field.onChange} disabled={f.readonly} />
            ) : (
              <DatePicker value={String(field.value ?? '')} onChange={field.onChange} time={f.type === 'datetime'} disabled={f.readonly} required={f.required} />
            )}
          </Field>
        )}
      />
    );
  }
  return (
    <Field {...shell}>
      {f.type === 'textarea' || f.type === 'markdown' ? (
        <Textarea {...register()} placeholder={f.placeholder} readOnly={f.readonly} rows={4} />
      ) : f.type === 'readonly' ? (
        <Input readOnly value={String(value() ?? '')} />
      ) : (
        <Input type={INPUT_TYPE[f.type] ?? 'text'} {...register()} placeholder={f.placeholder} readOnly={f.readonly} />
      )}
    </Field>
  );
}

export function FormScreen({ manifest, screen, params }: { manifest: Manifest; screen: FormModel; params: Record<string, string> }) {
  const c = useFormController(manifest, screen, params);
  const { t, nav, ui } = useRenderer();
  const wide = useMinWidth(TABLE_MIN);
  const { register, control, formState } = c.form;

  const cancel = async () => {
    if (c.dirtyGuard && c.dirty && !(await ui.confirm({ title: t('desktop.cancel'), tone: 'danger' }))) return;
    nav.back();
  };

  return (
    <div className={'fx-screen flx-reui' + (wide ? ' form-side' : '')}>
      <form className="fx-form" noValidate onSubmit={(e) => void c.submit(e)}>
        <header className="fx-head">
          <h1>{c.title}</h1>
          <div className="fx-row">
            <Button type="button" variant="outline" onClick={() => void cancel()}>{t('desktop.back')}</Button>
            <Button type="submit" disabled={c.submitting}>{c.submitting ? t('form.saving') : t('form.submit')}</Button>
          </div>
        </header>
        {c.loading && <Waiting />}
        {formState.errors.root?.message && <Alert variant="destructive" className="fx-note"><AlertDescription>{t(String(formState.errors.root.message))}</AlertDescription></Alert>}
        <div className="fx-fields">
          {c.fields.map((f) => {
            const err = formState.errors[f.name]?.message;
            return (
              <FormRow
                key={f.name}
                f={f}
                control={control}
                rules={c.rules(f)}
                register={() => register(f.name, c.rules(f))}
                value={() => c.form.getValues(f.name)}
                error={typeof err === 'string' ? t(err) : ''}
              />
            );
          })}
        </div>
      </form>
    </div>
  );
}
