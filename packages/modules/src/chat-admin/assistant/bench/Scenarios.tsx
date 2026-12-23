// Scenarios of the benchmark: list, form, and writing one with AI.
import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxChatBenchScenarioDelete, FlxChatBenchScenariosReset } from '@fluxwp/graphql/operations';
import { confirmDialog } from '@fluxwp/ui';
import { Badge, Button } from '@fluxwp/ui/reui';
import { Plus, Sparkles } from 'lucide-react';
import { Section } from '../../../parts';
import { payloadError, useTexts, type T } from '../../common';
import { useStudio } from '../studio';
import { AiScenarioDialog, ScenarioDialog } from './ScenarioForm';
import { byGroup, useBench, type Bench, type Scenario } from './shared';

type Open = { kind: 'form' | 'ai'; scenario: Scenario | null };

export const turnAuthor = (role: string, who: string, t: T): string => (role === 'assistant' ? t('Assistant') : role === 'wait' ? t('Fast-forward') : who || t('Customer'));

function expectations(s: Scenario, bench: Bench, t: T): string[] {
  const e = s.expect;
  const yes = (v: boolean) => (v ? t('yes') : t('no'));
  const list = (name: string, items: string[]) => (items.length ? [name + ': ' + items.join(', ')] : []);
  return [
    ...(e.handoff === null ? [] : [t('Handoff to the team') + ': ' + yes(e.handoff)]),
    ...(e.donation === null ? [] : [t('Donation record') + ': ' + yes(e.donation)]),
    ...(e.priceList === null ? [] : [t('Price list') + ': ' + yes(e.priceList)]),
    ...(e.orderQty ? [t('Quantity') + ': ' + e.orderQty] : []),
    ...list(t('Must contain'), e.contains),
    ...list(t('Must not contain'), e.notContains),
    ...list(t('Tool must be called'), e.tools),
    ...list(t('Tool must not be called'), e.noTools),
    ...list(t('Outgoing message'), e.outbox),
    ...e.state.map((k) => (k.startsWith('!') ? t('Must not') : t('Must')) + ': ' + (bench.stateKeys.find((x) => x.value === k.replace('!', ''))?.label ?? k)),
    ...(e.judge ? [t('Judge')] : []),
  ];
}

export function Scenarios({ running }: { running: boolean }) {
  const { t } = useTexts();
  const { say, fail } = useStudio();
  const { bench, setScenarios, groupName, start, busy } = useBench();
  const reset = useFlxMutation(FlxChatBenchScenariosReset, {});
  const del = useFlxMutation(FlxChatBenchScenarioDelete, {});
  const [open, setOpen] = useState<Open | null>(null);
  const onReset = async () => {
    if (!(await confirmDialog(t('Reset the built-in scenarios? Scenarios you added are kept.')))) return;
    try {
      const { flxChatBenchScenariosReset: r } = await reset.mutateAsync({ input: {} });
      const problem = payloadError(r, t);
      if (problem || !r?.scenarios) throw new Error(problem);
      setScenarios(r.scenarios);
      say(t('Saved.'));
    } catch (e) {
      fail(e);
    }
  };
  const onDelete = async (s: Scenario) => {
    if (!(await confirmDialog(t('Delete this scenario?'), true))) return;
    try {
      const { flxChatBenchScenarioDelete: r } = await del.mutateAsync({ input: { id: s.id } });
      const problem = payloadError(r, t);
      if (problem || !r?.scenarios) throw new Error(problem);
      setScenarios(r.scenarios);
    } catch (e) {
      fail(e);
    }
  };
  return (
    <>
      <div className="flxpt-row">
        <Button type="button" onClick={() => setOpen({ kind: 'form', scenario: null })}><Plus size={16} aria-hidden="true" />{t('New scenario')}</Button>
        <Button type="button" variant="outline" onClick={() => setOpen({ kind: 'ai', scenario: null })}><Sparkles size={16} aria-hidden="true" />{t('Write a scenario with AI')}</Button>
        <Button type="button" variant="ghost" disabled={reset.isPending} onClick={() => void onReset()}>{t('Restore built-in scenarios')}</Button>
      </div>
      <p className="flxpt-muted">{t('In messages {tur} = "{a}", {birim} = "{b}", {brand} = "{c}".', { a: bench.fillType, b: bench.fillUnit, c: bench.fillBrand })}</p>
      {byGroup(bench.scenarios).map(([g, list]) => (
        <Section key={g} title={groupName(g) + ' (' + list.length + ')'}>
          <ul className="flxca-rows flxca-scenarios">
            {list.map((s) => (
              <li key={s.id}>
                <p className="flxpt-row">
                  <strong>{s.title}</strong>
                  {s.builtin && <Badge variant="secondary">{t('Built-in')}</Badge>}
                  {s.turns.some((m) => m.role === 'assistant') && <Badge variant="secondary" title={t("The assistant's reply after the scripted history is measured.")}>{t('Continuation')}</Badge>}
                  {s.staff && <Badge variant="secondary" title={t('Writes as the first Flux Roles user with staff tools.')}>{t('Staff writes')}</Badge>}
                  {s.setup.length > 0 && <Badge variant="secondary" title={s.setup.map((k) => bench.setups.find((x) => x.value === k)?.label ?? k).join(', ')}>{t('Start: {n}', { n: s.setup.length })}</Badge>}
                  {s.people.length > 0 && <Badge variant="secondary">{t('{n} people', { n: s.people.length + 1 })}</Badge>}
                  <small>{t('{n} messages', { n: s.turns.length })}</small>
                </p>
                <ol>
                  {s.turns.map((m, i) => (
                    <li key={i}><b>{turnAuthor(m.role, m.who, t)}</b> {m.role === 'wait' && '⏩ '}{m.text}</li>
                  ))}
                </ol>
                <p className="flxpt-row">{expectations(s, bench, t).map((x, i) => <Badge key={i} variant="outline">{x}</Badge>)}</p>
                {s.expect.judge && <p className="flxpt-muted">{s.expect.judge}</p>}
                <div className="flxpt-row">
                  <Button type="button" variant="link" size={null} aria-label={t('Edit') + ': ' + s.title} onClick={() => setOpen({ kind: 'form', scenario: s })}>{t('Edit')}</Button>
                  <Button type="button" variant="link" size={null} aria-label={t('Edit with AI') + ': ' + s.title} onClick={() => setOpen({ kind: 'ai', scenario: s })}>{t('Edit with AI')}</Button>
                  <Button type="button" variant="link" size={null} aria-label={t('Run only this') + ': ' + s.title} disabled={busy || running} onClick={() => void start([s.id])}>{t('Run only this')}</Button>
                  <Button type="button" variant="link" size={null} className="is-danger" aria-label={t('Delete') + ': ' + s.title} disabled={del.isPending} onClick={() => void onDelete(s)}>{t('Delete')}</Button>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      {open?.kind === 'form' && <ScenarioDialog scenario={open.scenario} onClose={() => setOpen(null)} />}
      {open?.kind === 'ai' && <AiScenarioDialog scenario={open.scenario} onClose={() => setOpen(null)} />}
    </>
  );
}
