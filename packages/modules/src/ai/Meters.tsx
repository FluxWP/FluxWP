// Spending against the day / week / month limits.
import type { FlxAiBudgetRowFragment } from '@fluxwp/graphql/types';
import { Progress, Stat, StatGroup } from '@fluxwp/ui/reui';
import type { AiT } from './common';

export function Meters({ budget, ai }: { budget: ReadonlyArray<FlxAiBudgetRowFragment>; ai: Pick<AiT, 't' | 'usd'> }) {
  const { t, usd } = ai;
  return (
    <StatGroup className="flxai-stats">
      {budget.map((b) => {
        const tone = b.over ? 'danger' : b.pct >= 80 ? 'warning' : 'default';
        return (
          <Stat
            key={b.key}
            label={b.label}
            value={usd(b.spent)}
            tone={tone}
            note={
              b.limit > 0 ? (
                <span className="flxai-meter">
                  <Progress value={Math.min(100, b.pct)} tone={tone} aria-label={b.label} />
                  {t('Limit %1$s · resets %2$s', usd(b.limit, 2), b.resets.label)}
                </span>
              ) : (
                t('No limit')
              )
            }
          />
        );
      })}
    </StatGroup>
  );
}
