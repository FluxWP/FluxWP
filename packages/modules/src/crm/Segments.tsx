// CRM › Segments: saved rule lists, the rule editor with a live count.
import { useEffect, useState, type FormEvent } from 'react';
import { Layers, ListFilter, Plus, Users, X } from 'lucide-react';
import { useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmSegmentDelete, FlxCrmSegmentEditor, FlxCrmSegmentPreview, FlxCrmSegmentSave } from '@fluxwp/graphql/operations';
import type { FlxCrmSegmentPreviewQuery, FlxSegmentMatch } from '@fluxwp/graphql/types';
import { Loading } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ConfirmDialog, Section } from '../parts';
import { Blank, Failed, Head, ItemList, errText, href, useCrm, type Route } from './ui';

interface Rule {
  field: string;
  op: string;
  value: string;
}

export function Segments({ route, go }: { route: Route; go: (to: string) => void }) {
  if (route.id) return <SegmentEditor key={route.id} id={route.id} go={go} />;
  return <SegmentList go={go} />;
}

function SegmentList({ go }: { go: (to: string) => void }) {
  const crm = useCrm();
  const { t, num, can, shell } = crm;
  const del = useFlxMutation(FlxCrmSegmentDelete);
  const [ask, setAsk] = useState<{ id: number; name: string } | null>(null);
  const list = shell.flxSegments;
  const remove = async () => {
    if (!ask) return;
    const id = ask.id;
    setAsk(null);
    try {
      const r = (await del.mutateAsync({ input: { id } })).flxSegmentDelete;
      if (!r || r.errors.length) throw new Error(errText(r?.errors));
      crm.tell('ok', t('Segment deleted.'));
      crm.reloadShell();
    } catch (e) {
      crm.fail(e);
    }
  };
  return (
    <>
      <Head
        title={t('Segments')}
        lead={t('Live lists defined by rules: a contact joins when they match and leaves when they no longer do. Use them as recipients for bulk sends in Flux Mail.')}
        actions={
          can && (
            <Button asChild>
              <a href={href('segments/new')}>
                <Plus aria-hidden="true" />
                {t('New segment')}
              </a>
            </Button>
          )
        }
      />
      {list.length === 0 ? (
        <Blank icon={Layers} title={t('No segments yet.')} hint={t('Examples: "Gave a qurban donation last year but not this year", "Volunteers in Istanbul", "Customers with no purchase for 3 months".')} />
      ) : (
        <div className="flxcrm-cards">
          {list.map((s) => (
            <Section
              key={s.databaseId}
              title={<a href={href('contacts?sid=' + s.databaseId)}>{s.name}</a>}
              description={s.description || undefined}
              actions={
                <span className="flxcrm-count">
                  <strong>{num(s.count)}</strong>
                  <small>{t('contacts')}</small>
                </span>
              }
            >
              <p className="flxpt-muted">{s.summary}</p>
              <div className="flxpt-row">
                <Button asChild variant="outline" size="sm">
                  <a href={href('contacts?sid=' + s.databaseId)}>{t('View contacts')}</a>
                </Button>
                {can && (
                  <>
                    <Button variant="outline" size="sm" type="button" onClick={() => go('segments/' + s.databaseId)}>
                      {t('Edit')}
                    </Button>
                    <Button variant="ghost" size="sm" type="button" className="flxcrm-danger" onClick={() => setAsk({ id: s.databaseId, name: s.name })}>
                      {t('Delete')}
                    </Button>
                  </>
                )}
              </div>
            </Section>
          ))}
        </div>
      )}
      {ask && (
        <ConfirmDialog title={t('Delete segment')} text={t('"%s" segment will be deleted. Contacts stay.', ask.name)} cancel={t('Cancel')} action={t('Delete')} onConfirm={() => void remove()} onClose={() => setAsk(null)} />
      )}
    </>
  );
}

function SegmentEditor({ id, go }: { id: string; go: (to: string) => void }) {
  const crm = useCrm();
  const { t, num, shell } = crm;
  const { client } = useGraphQL();
  const ed = useFlxQuery(FlxCrmSegmentEditor, {}, { staleTime: 60_000 });
  const save = useFlxMutation(FlxCrmSegmentSave);
  const isNew = id === 'new';
  const existing = isNew ? undefined : shell.flxSegments.find((s) => s.databaseId === Number(id));
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [match, setMatch] = useState<FlxSegmentMatch>(existing?.match ?? 'ALL');
  const [rules, setRules] = useState<Rule[]>(existing ? existing.rules.map((r) => ({ ...r })) : [{ field: 'role', op: 'has', value: 'donor' }]);
  const [preview, setPreview] = useState<FlxCrmSegmentPreviewQuery['flxSegmentPreview'] | null>(null);

  const key = JSON.stringify([match, rules]);
  useEffect(() => {
    const h = setTimeout(() => {
      client
        .request(FlxCrmSegmentPreview, { match, rules: rules.map((r) => ({ field: r.field, op: r.op, value: r.value })) })
        .then((r) => setPreview(r.flxSegmentPreview))
        .catch(() => setPreview(null));
    }, 350);
    return () => clearTimeout(h);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (ed.isLoading) return <Loading />;
  if (!ed.data) return <Failed error={ed.error} />;
  if (!isNew && !existing) return <Blank icon={Users} title={t('Segment not found.')} />;
  const e = ed.data.flxSegmentEditor;
  const field = (k: string) => e.fields.find((f) => f.key === k);
  const opLabel = (k: string) => e.ops.find((o) => o.key === k)?.label ?? k;
  const options = (type: string) => e.options.find((o) => o.type === type)?.values ?? [];
  const patch = (i: number, p: Partial<Rule>) => setRules((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const onField = (i: number, k: string) => {
    const f = field(k);
    const type = f?.type ?? 'text';
    patch(i, { field: k, op: f?.ops[0] ?? '', value: options(type)[0]?.value ?? '' });
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    try {
      const r = (await save.mutateAsync({ input: { id: isNew ? null : Number(id), name, description, match, rules: rules.map((x) => ({ field: x.field, op: x.op, value: x.value })) } })).flxSegmentSave;
      if (!r?.segment) throw new Error(errText(r?.errors));
      crm.reloadShell();
      crm.tell('ok', t('Segment saved.'));
      go('segments');
    } catch (err) {
      crm.fail(err);
    }
  };

  return (
    <>
      <Head title={isNew ? t('New segment') : t('Edit segment')} lead={t('Add rules; the number of matching contacts updates on the right as you go.')} back={{ to: 'segments', label: t('Segments') }} />
      <form className="flxcrm-profile" onSubmit={(ev) => void submit(ev)}>
        <div className="flxpt-stack">
          <Section>
            <Field label={t('Name')}>
              <Input type="text" value={name} required placeholder={t('E.g. Donors drifting away')} onChange={(x) => setName(x.currentTarget.value)} />
            </Field>
            <Field label={t('Description')}>
              <Input type="text" value={description} onChange={(x) => setDescription(x.currentTarget.value)} />
            </Field>
          </Section>
          <Section title={t('Rules')} icon={ListFilter}>
            <div className="flxpt-row">
              {t('Contact')}
              <SelectField className="flxcrm-pick" value={match} aria-label={t('Contact') + ' … ' + t('Contact matches')} onValueChange={(next) => setMatch(next as FlxSegmentMatch)}>
                <SelectOption value="ALL">{t('all rules')}</SelectOption>
                <SelectOption value="ANY">{t('at least one')}</SelectOption>
              </SelectField>
              {t('Contact matches')}
            </div>
            <ol className="flxcrm-rules">
              {rules.map((r, i) => {
                const f = field(r.field);
                const type = f?.type ?? 'text';
                const choices = options(type);
                const number = type === 'number' || type === 'days';
                return (
                  <li key={i}>
                    {i > 0 && <small>{match === 'ALL' ? t('and') : t('or')}</small>}
                    <SelectField value={r.field} aria-label={t('Field')} onValueChange={(next) => onField(i, next)}>
                      {e.fields.map((x) => (
                        <SelectOption key={x.key} value={x.key}>
                          {x.label}
                        </SelectOption>
                      ))}
                    </SelectField>
                    <SelectField value={r.op} aria-label={t('Operator')} onValueChange={(next) => patch(i, { op: next })}>
                      {(f?.ops ?? []).map((o) => (
                        <SelectOption key={o} value={o}>
                          {opLabel(o)}
                        </SelectOption>
                      ))}
                    </SelectField>
                    {type === 'bool' ? null : choices.length > 0 ? (
                      <SelectField value={r.value} aria-label={t('Value')} onValueChange={(next) => patch(i, { value: next })}>
                        {choices.map((c) => (
                          <SelectOption key={c.value} value={c.value}>
                            {c.label}
                          </SelectOption>
                        ))}
                      </SelectField>
                    ) : (
                      <Input type={number ? 'number' : 'text'} min={number ? 0 : undefined} value={r.value} aria-label={t('Value')} onChange={(x) => patch(i, { value: x.currentTarget.value })} />
                    )}
                    <Button variant="ghost" size="icon-sm" type="button" aria-label={t('Remove rule')} onClick={() => setRules((rs) => rs.filter((_, j) => j !== i))}>
                      <X aria-hidden="true" />
                    </Button>
                  </li>
                );
              })}
            </ol>
            <div>
              <Button variant="outline" size="sm" type="button" onClick={() => setRules((rs) => [...rs, { field: 'role', op: 'has', value: options('role')[0]?.value ?? '' }])}>
                <Plus aria-hidden="true" />
                {t('Add rule')}
              </Button>
            </div>
          </Section>
          <div className="flxpt-row">
            <Button type="submit" disabled={save.isPending}>
              {t('Save segment')}
            </Button>
            <Button asChild variant="outline">
              <a href={href('segments')}>{t('Cancel')}</a>
            </Button>
          </div>
        </div>
        <aside className="flxcrm-side-card" aria-live="polite">
          <Section title={t('Matching contacts')} icon={Users} description={preview?.summary}>
            <strong className="flxcrm-big">{preview ? num(preview.count) : '…'}</strong>
            {preview && preview.sample.length > 0 && <ItemList items={preview.sample.map((s) => ({ key: s.databaseId, href: href('contact/' + s.databaseId), title: s.name }))} />}
          </Section>
        </aside>
      </form>
    </>
  );
}
