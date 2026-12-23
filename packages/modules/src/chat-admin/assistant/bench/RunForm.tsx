// New benchmark run: models, instructions, groups and what it will cost.
import { Check } from '@fluxwp/ui';
import { Button, Input } from '@fluxwp/ui/reui';
import { Block, Choice, Field, useTexts } from '../../common';
import { ModelPicker, useModels } from '../../ModelPicker';
import { CacheSelect } from '../parts';
import { useStudio, versionLabel } from '../studio';
import { byGroup, limitOf, useBench, type Bench, type RunConfig, type Scenario } from './shared';

type Models = ReturnType<typeof useModels>['models'];
const usd = (n: number) => '$' + (n < 0.01 ? n.toFixed(4) : n.toFixed(3));

/** Past average tokens of each scenario (or a default per message) times the price of the chosen models. */
function estimate(b: Bench, models: Models, c: RunConfig) {
  const e = b.estimate;
  const bot = models.find((m) => m.id === (c.model || b.modelBot));
  const judge = models.find((m) => m.id === (c.judge || b.modelJudge));
  // Real cost against the price without cache in earlier runs of this model.
  const ratio = e.ratios.find((r) => r.model === (c.model || b.modelBot))?.ratio ?? 1;
  const of = (s: Scenario): { bot: number; judge: number } => {
    const past = e.scenarios.find((x) => x.id === s.id);
    const messages = s.turns.some((m) => m.role === 'assistant') ? 1 : s.turns.filter((m) => m.role === 'user').length;
    const input = past ? past.botIn : messages * e.turnIn;
    const output = past ? past.botOut : messages * e.turnOut;
    const judged = s.expect.judge !== '';
    return {
      bot: bot ? (ratio * (input * bot.priceIn + output * bot.priceOut)) / 1e6 : 0,
      judge: judge && judged ? ((past?.judgeIn || e.judgeIn) * judge.priceIn + (past?.judgeOut || e.judgeOut) * judge.priceOut) / 1e6 : 0,
    };
  };
  return { known: !!bot, ratio, of };
}

export function RunForm({ running }: { running: boolean }) {
  const { t } = useTexts();
  const { data } = useStudio();
  const { bench, groupName, config, setConfig, start, busy } = useBench();
  const { models, loading } = useModels();
  const groups = byGroup(bench.scenarios);
  const chosen = bench.scenarios.filter((s) => !config.skipped.includes(s.group));
  const e = estimate(bench, models, config);
  const sum = (list: Scenario[]) =>
    list.map(e.of).reduce((a, b) => ({ bot: a.bot + b.bot, judge: a.judge + b.judge }), { bot: 0, judge: 0 });
  const total = sum(chosen);
  const cost = total.bot + total.judge;
  const past = bench.estimate;
  return (
    <Block
      title={t('New run')}
      lead={t('Scenarios are played like in the test chat: no WhatsApp message is sent and no record is created. The model is really called; the cost is charged to your AI account (OpenRouter or Anthropic) and the run stops when the limit is reached.')}
    >
      <div className="flxca-grid is-3">
        <Field label={t('Assistant model')}>{(id) => <ModelPicker id={id} value={config.model} onChange={(model) => setConfig({ model })} empty={t('Main model')} fallback={data.model} tools label={t('Assistant model')} />}</Field>
        <Choice
          label={t('Instructions')}
          value={config.prompt}
          options={[['live', t('Live instructions')], ['builtin', t('Built-in text')], ...data.prompt.versions.map((v): [string, string] => [v.id, versionLabel(v, t)])]}
          onChange={(prompt) => setConfig({ prompt })}
        />
        <Field label={t('Judge model')}>{(id) => <ModelPicker id={id} value={config.judge} onChange={(judge) => setConfig({ judge })} empty={t('Main model')} fallback={data.modelEdit} tools label={t('Judge model')} />}</Field>
        <Field label={t('Cost limit (USD)')} className="is-short">{(id) => <Input id={id} type="number" min="0.01" step="0.05" value={config.limit} onChange={(x) => setConfig({ limit: x.currentTarget.value })} />}</Field>
        {data.hasClaude && <Field label={t('Claude cache')}>{(id) => <CacheSelect id={id} value={config.cache} onChange={(cache) => setConfig({ cache })} />}</Field>}
      </div>
      <fieldset className="flxca-ticks">
        <legend>{t('Groups')}</legend>
        <div className="flxca-people">
          {groups.map(([id, list]) => {
            const s = sum(list);
            return (
              <Check key={id} checked={!config.skipped.includes(id)} onChange={(yes) => setConfig({ skipped: yes ? config.skipped.filter((x) => x !== id) : [...config.skipped, id] })}>
                {groupName(id)} ({list.length}){e.known && <small> · ~{usd(s.bot + s.judge)}</small>}
              </Check>
            );
          })}
        </div>
      </fieldset>
      <p className="flxca-small" aria-live="polite">
        {loading ? (
          t('Loading model prices for the cost estimate…')
        ) : !e.known ? (
          t("The selected model's price is unknown; no estimate.")
        ) : (
          <>
            <strong>{t('Estimated cost: ~{c}', { c: usd(cost) })}</strong> ({t('assistant {a} + judge {j}', { a: usd(total.bot), j: usd(total.judge) })}).{' '}
            {past.history
              ? t('Based on average token usage of {n} past scenario results; actual cost per scenario may vary.', { n: past.samples }) + (e.ratio < 0.98 ? ' ' + t('Prompt caching taken into account (×{r}).', { r: e.ratio }) : '')
              : t('No runs yet; default estimate: ~{i} input / {o} output tokens per donor message.', { i: past.turnIn, o: past.turnOut })}
            {cost > limitOf(config) && <b className="is-warning"> {t('The estimate exceeds the cost limit; the run stops when the limit is reached.')}</b>}
          </>
        )}
      </p>
      <Button type="button" disabled={busy || running || !chosen.length} aria-busy={busy} onClick={() => void start(chosen.map((s) => s.id))}>{t('Run {n} scenarios', { n: chosen.length })}</Button>
    </Block>
  );
}
