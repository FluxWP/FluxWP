// CRM › Journeys: automatic contact flows (templates, list, editor).
import { useState, type FormEvent } from 'react';
import { Layers, Plus, Send, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmJourneyDelete, FlxCrmJourneyFromTemplate, FlxCrmJourneySave, FlxCrmJourneySetStatus, FlxCrmJourneys } from '@fluxwp/graphql/operations';
import type { FlxCrmJourneysQuery, FlxJourneyStatus } from '@fluxwp/graphql/types';
import { Loading } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { ConfirmDialog, Section, StatusBadge, type Tone } from '../parts';
import { Blank, Failed, Head, errText, href, useCrm, type Route } from './ui';

type Journey = FlxCrmJourneysQuery['flxJourneys'][number];
interface Step {
  type: string;
  days: string;
  hours: string;
  tag: string;
  condition: string;
  value: string;
  subject: string;
  text: string;
}
const STATUS_TONE: Record<string, Tone | undefined> = { ACTIVE: 'ok', PAUSED: 'warn' };

export function Journeys({ route, go }: { route: Route; go: (to: string) => void }) {
  const crm = useCrm();
  const q = useFlxQuery(FlxCrmJourneys, {});
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Failed error={q.error} />;
  return route.id && crm.can ? <Editor key={route.id} id={route.id} data={q.data} go={go} /> : <List data={q.data} go={go} />;
}

function useRefresh() {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const crm = useCrm();
  return () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCrmJourneys) });
    crm.reloadShell();
  };
}

function List({ data, go }: { data: FlxCrmJourneysQuery; go: (to: string) => void }) {
  const crm = useCrm();
  const { t, num, can } = crm;
  const refresh = useRefresh();
  const tpl = useFlxMutation(FlxCrmJourneyFromTemplate);
  const status = useFlxMutation(FlxCrmJourneySetStatus);
  const del = useFlxMutation(FlxCrmJourneyDelete);
  const [ask, setAsk] = useState<{ kind: 'on' | 'delete'; j: Journey } | null>(null);
  const statusName = (k: string) => data.flxJourneyConfig.statuses.find((s) => s.key === k.toLowerCase())?.label ?? k;

  const run = async (fn: () => Promise<{ errors: ReadonlyArray<{ message: string }> } | null | undefined>, ok: string) => {
    try {
      const r = await fn();
      if (!r || r.errors.length) throw new Error(errText(r?.errors));
      crm.tell('ok', ok);
      refresh();
    } catch (e) {
      crm.fail(e);
    }
  };
  const setTo = (j: Journey, to: FlxJourneyStatus) => run(async () => (await status.mutateAsync({ input: { id: j.databaseId, status: to } })).flxJourneySetStatus, t('Journey updated.'));
  const confirm = () => {
    if (!ask) return;
    const { kind, j } = ask;
    setAsk(null);
    if (kind === 'on') void setTo(j, 'ACTIVE');
    else void run(async () => (await del.mutateAsync({ input: { id: j.databaseId } })).flxJourneyDelete, t('Journey deleted.'));
  };

  return (
    <>
      <Head
        title={t('Journeys')}
        lead={t('Automatic flows: when something happens to a contact, messages and tags follow on a schedule. A new journey starts as a draft; nothing is sent until you turn it on. Messages go only to people who allowed that channel, never at night, and at most a few per week.')}
        actions={
          can && (
            <Button asChild>
              <a href={href('journeys/new')}>
                <Plus aria-hidden="true" />
                {t('New journey')}
              </a>
            </Button>
          )
        }
      />
      {can && (
        <Section title={t('Start from a template')} icon={Layers} description={t('A template is saved as a draft for you to read and edit before turning it on.')}>
          <div className="flxpt-row">
            {data.flxJourneyConfig.templates.map((x) => (
              <Button
                variant="outline"
                key={x.key}
                type="button"
                disabled={tpl.isPending}
                onClick={() =>
                  void tpl
                    .mutateAsync({ input: { template: x.key } })
                    .then((r) => {
                      const j = r.flxJourneyFromTemplate;
                      if (!j?.journey) throw new Error(errText(j?.errors));
                      refresh();
                      go('journeys/' + j.journey.databaseId);
                    })
                    .catch(crm.fail)
                }
              >
                {x.label}
              </Button>
            ))}
          </div>
        </Section>
      )}
      {data.flxJourneys.length === 0 ? (
        <Blank icon={Send} title={t('No journeys yet.')} />
      ) : (
        <div className="flxcrm-cards">
          {data.flxJourneys.map((j) => (
            <Section
              key={j.databaseId}
              title={
                <>
                  {j.name}
                  <StatusBadge tone={STATUS_TONE[j.status]}>{statusName(j.status)}</StatusBadge>
                </>
              }
              description={j.description}
              actions={
                <span className="flxcrm-count">
                  <strong>{num(j.stats.active)}</strong>
                  <small>{t('in the journey')}</small>
                </span>
              }
            >
              <p className="flxpt-muted">
                {t('Entered %1$s · finished %2$s · reached goal %3$s · messages sent %4$s · skipped %5$s', num(j.stats.entered), num(j.stats.finished), num(j.stats.goal), num(j.stats.sent), num(j.stats.skipped))}
              </p>
              {can && (
                <div className="flxpt-row">
                  <Button variant="outline" size="sm" type="button" onClick={() => go('journeys/' + j.databaseId)}>
                    {t('Edit')}
                  </Button>
                  <Button variant="outline" size="sm" type="button" disabled={status.isPending} onClick={() => (j.status === 'ACTIVE' ? void setTo(j, 'PAUSED') : setAsk({ kind: 'on', j }))}>
                    {j.status === 'ACTIVE' ? t('Pause') : t('Turn on')}
                  </Button>
                  <Button variant="ghost" size="sm" type="button" className="flxcrm-danger" onClick={() => setAsk({ kind: 'delete', j })}>
                    {t('Delete')}
                  </Button>
                </div>
              )}
            </Section>
          ))}
        </div>
      )}
      {ask && (
        <ConfirmDialog
          title={ask.kind === 'on' ? t('Turn on') : t('Delete journey')}
          text={ask.kind === 'on' ? t('"%s" starts now: contacts who match from now on enter it and get its messages.', ask.j.name) : t('"%s" and its progress will be deleted. Messages already sent stay on the timeline.', ask.j.name)}
          cancel={t('Cancel')}
          action={ask.kind === 'on' ? t('Turn on') : t('Delete')}
          safe={ask.kind === 'on'}
          onConfirm={confirm}
          onClose={() => setAsk(null)}
        />
      )}
    </>
  );
}

function Editor({ id, data, go }: { id: string; data: FlxCrmJourneysQuery; go: (to: string) => void }) {
  const crm = useCrm();
  const { t, shell } = crm;
  const refresh = useRefresh();
  const save = useFlxMutation(FlxCrmJourneySave);
  const cfg = data.flxJourneyConfig;
  const isNew = id === 'new';
  const j = isNew ? undefined : data.flxJourneys.find((x) => x.databaseId === Number(id));
  const tagName = (v: string) => shell.flxTags.find((x) => String(x.databaseId) === v)?.name ?? v;
  const [name, setName] = useState(j?.name ?? '');
  const [tt, setTt] = useState(j?.triggerType ?? 'segment');
  const [tv, setTv] = useState(j?.triggerValue ?? 'new');
  const [steps, setSteps] = useState<Step[]>(
    (j?.steps ?? [{ type: 'email', days: null, hours: null, subject: '', text: '', condition: null, value: null, tag: null }]).map((s) => ({
      type: s.type,
      days: String(s.days ?? 0),
      hours: String(s.hours ?? 0),
      tag: tagName(s.tag ?? ''),
      condition: s.condition ?? 'segment',
      value: s.condition === 'tag' || s.condition === 'no_tag' ? tagName(s.value ?? '') : (s.value ?? ''),
      subject: s.subject ?? '',
      text: s.text ?? '',
    })),
  );
  const d = cfg.defaults;
  const [o, setO] = useState({ goal: j?.opts.goal ?? d.goal, reenterDays: String(j?.opts.reenterDays ?? d.reenterDays), quietFrom: String(j?.opts.quietFrom ?? d.quietFrom), quietTo: String(j?.opts.quietTo ?? d.quietTo), capWeek: String(j?.opts.capWeek ?? d.capWeek) });
  if (!isNew && !j) return <Blank icon={Send} title={t('Journey not found.')} />;

  const values = cfg.triggerValues.find((x) => x.trigger === tt)?.values ?? [];
  const setStep = (i: number, p: Partial<Step>) => setSteps((s) => s.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const num = (v: string) => Number.parseInt(v, 10) || 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const r = (await save.mutateAsync({
        input: {
          id: isNew ? null : Number(id),
          name,
          triggerType: tt,
          triggerValue: values.length ? tv : '',
          steps: steps.map((s) => ({ type: s.type, days: num(s.days), hours: num(s.hours), tag: s.tag, condition: s.condition, value: s.value, subject: s.subject, text: s.text })),
          opts: { goal: o.goal, reenterDays: num(o.reenterDays), quietFrom: num(o.quietFrom), quietTo: num(o.quietTo), capWeek: num(o.capWeek) },
        },
      })).flxJourneySave;
      if (!r?.journey) throw new Error(errText(r?.errors));
      refresh();
      crm.tell('ok', t('Journey saved.'));
      go('journeys');
    } catch (err) {
      crm.fail(err);
    }
  };
  const onTrigger = (v: string) => {
    setTt(v);
    setTv(cfg.triggerValues.find((x) => x.trigger === v)?.values[0]?.value ?? '');
  };

  return (
    <>
      <Head title={isNew ? t('New journey') : t('Edit journey')} lead={t('Use {first_name}, {name} and {site} in texts. Saving an active journey pauses it so you can check it before turning it back on.')} back={{ to: 'journeys', label: t('Journeys') }} />
      <form className="flxpt-stack" onSubmit={(e) => void submit(e)}>
        <datalist id="flxcrm-jtags">
          {shell.flxTags.map((x) => (
            <option key={x.databaseId} value={x.name} />
          ))}
        </datalist>
        <Section>
          <div className="flxpt-fields">
            <Field label={t('Name')} className="is-wide">
              <Input type="text" required maxLength={190} value={name} onChange={(e) => setName(e.currentTarget.value)} />
            </Field>
            <Field label={t('Starts when a contact')}>
              <SelectField value={tt} onValueChange={onTrigger}>
                {cfg.triggers.map((x) => (
                  <SelectOption key={x.key} value={x.key}>
                    {x.label}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
            {values.length > 0 && (
              <Field label={t('Which')}>
                <SelectField value={tv} onValueChange={setTv}>
                  {values.map((x) => (
                    <SelectOption key={x.value} value={x.value}>
                      {x.label}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
            )}
          </div>
        </Section>

        <h2 className="flxpt-head">{t('Steps')}</h2>
        <ol className="flxcrm-steps">
          {steps.map((s, i) => (
            <li key={i}>
              <Section>
                <div className="flxcrm-step">
                  <div className="flxpt-fields">
                    <Field label={t('Step')}>
                      <SelectField value={s.type} onValueChange={(next) => setStep(i, { type: next })}>
                        {cfg.stepTypes.map((x) => (
                          <SelectOption key={x.key} value={x.key}>
                            {x.label}
                          </SelectOption>
                        ))}
                      </SelectField>
                    </Field>
                    {s.type === 'wait' && (
                      <>
                        <Field label={t('Days')}>
                          <Input type="number" min={0} max={365} value={s.days} onChange={(e) => setStep(i, { days: e.currentTarget.value })} />
                        </Field>
                        <Field label={t('Hours')}>
                          <Input type="number" min={0} max={23} value={s.hours} onChange={(e) => setStep(i, { hours: e.currentTarget.value })} />
                        </Field>
                      </>
                    )}
                    {(s.type === 'tag' || s.type === 'untag') && (
                      <Field label={t('Tag')}>
                        <Input type="text" list="flxcrm-jtags" value={s.tag} onChange={(e) => setStep(i, { tag: e.currentTarget.value })} />
                      </Field>
                    )}
                    {s.type === 'if' && (
                      <>
                        <Field label={t('Condition')}>
                          <SelectField value={s.condition} onValueChange={(next) => setStep(i, { condition: next })}>
                            {cfg.conditions.map((x) => (
                              <SelectOption key={x.key} value={x.key}>
                                {x.label}
                              </SelectOption>
                            ))}
                          </SelectField>
                        </Field>
                        <Field label={t('Value (value group key or tag)')}>
                          <Input type="text" value={s.value} placeholder="loyal" onChange={(e) => setStep(i, { value: e.currentTarget.value })} />
                        </Field>
                      </>
                    )}
                    {s.type === 'email' && (
                      <Field label={t('Subject')} className="is-wide">
                        <Input type="text" value={s.subject} onChange={(e) => setStep(i, { subject: e.currentTarget.value })} />
                      </Field>
                    )}
                    {(s.type === 'email' || s.type === 'whatsapp' || s.type === 'sms') && (
                      <Field label={t('Text')} className="is-wide">
                        <Textarea rows={4} value={s.text} onChange={(e) => setStep(i, { text: e.currentTarget.value })} />
                      </Field>
                    )}
                  </div>
                  <Button variant="ghost" size="icon-sm" type="button" aria-label={t('Remove step')} onClick={() => setSteps((x) => x.filter((_, k) => k !== i))}>
                    <X aria-hidden="true" />
                  </Button>
                </div>
              </Section>
            </li>
          ))}
        </ol>
        <div>
          <Button variant="outline" type="button" onClick={() => setSteps((s) => [...s, { type: 'wait', days: '1', hours: '0', tag: '', condition: 'segment', value: '', subject: '', text: '' }])}>
            <Plus aria-hidden="true" />
            {t('Add step')}
          </Button>
        </div>

        <Section title={t('Rules')}>
          <div className="flxpt-fields">
            <Field label={t('Goal: leave the journey when')}>
              <SelectField value={o.goal} onValueChange={(next) => setO({ ...o, goal: next })}>
                <SelectOption value="">{t('No goal (run all steps)')}</SelectOption>
                {cfg.goals.map((x) => (
                  <SelectOption key={x.key} value={x.key}>
                    {x.label}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
            <Field label={t('Can enter again after (days, 0 = never)')}>
              <Input type="number" min={0} max={3650} value={o.reenterDays} onChange={(e) => setO({ ...o, reenterDays: e.currentTarget.value })} />
            </Field>
            <Field group label={t('No messages between (hour)')}>
              <div className="flxpt-row is-tight">
                <Input type="number" min={0} max={23} value={o.quietFrom} aria-label={t('No messages between (hour)') + ' 1'} onChange={(e) => setO({ ...o, quietFrom: e.currentTarget.value })} />
                –
                <Input type="number" min={0} max={23} value={o.quietTo} aria-label={t('No messages between (hour)') + ' 2'} onChange={(e) => setO({ ...o, quietTo: e.currentTarget.value })} />
              </div>
            </Field>
            <Field label={t('Most messages per person in 7 days (all journeys)')}>
              <Input type="number" min={1} max={14} value={o.capWeek} onChange={(e) => setO({ ...o, capWeek: e.currentTarget.value })} />
            </Field>
          </div>
        </Section>
        <div className="flxpt-row">
          <Button type="submit" disabled={save.isPending}>
            {isNew ? t('Save as draft') : t('Save')}
          </Button>
          <Button asChild variant="outline">
            <a href={href('journeys')}>{t('Cancel')}</a>
          </Button>
        </div>
      </form>
    </>
  );
}
