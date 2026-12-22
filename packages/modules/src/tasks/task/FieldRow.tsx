// Listenin özel alanı, özellik satırı olarak.
import type { FlxgField } from '@fluxwp/core';
import { Check } from '@fluxwp/ui';
import { tt } from '../i18n';
import { FileButton } from '../ui';
import { editFieldPop, FieldView } from '../views';
import { useDr, type Detail } from './state';
import { Attr } from './parts';
import { FileChip } from './Files';

export function FieldRow({ task, f }: { task: Detail; f: FlxgField }) {
  const d = useDr();
  const { c, canEdit: edit, save } = d;
  const v = task.fields?.[f.id];
  const opts = (f.options ?? {}) as Record<string, unknown>;
  if (f.type === 'file') {
    const ids = Array.isArray(v) ? (v as number[]) : [];
    const fl = task.attachments.filter((x) => ids.includes(x.id));
    return (
      <Attr ftype={f.type} label={f.name} k={'f' + f.id}>
        <div className="flxg-field-files">
          {fl.map((x) => (
            <FileChip key={x.id} f={x} task={task} onRemove={() => void save({ fields: { [f.id]: ids.filter((z) => z !== x.id) } })} />
          ))}
          {edit && (
            <FileButton
              icon="upload"
              label={tt("Add file")}
              multiple
              onFiles={(list) =>
                void Promise.all(list.map((file) => c.e.api.upload(file, { task: task.id, context: 'pending' })))
                  .then((up) => save({ fields: { [f.id]: [...ids, ...up.map((u) => u.id)] } }))
                  .catch(c.ui.fail)
              }
            />
          )}
        </div>
      </Attr>
    );
  }
  if (f.type === 'checkbox') {
    return (
      <Attr ftype={f.type} label={f.name} k={'f' + f.id}>
        <Check checked={!!v} disabled={!edit} aria-label={f.name} onChange={(on) => void save({ fields: { [f.id]: on } })} />
      </Attr>
    );
  }
  const view = <FieldView field={f} v={v} />;
  const empty = v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
  return (
    <Attr
      ftype={f.type}
      label={f.name}
      k={'f' + f.id}
      title={(opts.hint as string) || undefined}
      linked={!empty && ['url', 'email', 'phone'].includes(f.type)}
      onEdit={edit ? (a) => editFieldPop(c, a, task, { id: f.id, name: f.name, type: f.type, options: opts }, () => void d.load(task.id), (id, p) => save(p).then((r) => r)) : null}
    >
      {empty ? <span className="flxg-muted">{tt("Empty")}</span> : view}
    </Attr>
  );
}
