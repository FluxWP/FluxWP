import { useState, type FormEvent } from 'react';
import { CalendarPlus, PenLine } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsSeasonAdd, FlxAdsSeasonDelete, FlxAdsSeasons } from '@fluxwp/graphql/operations';
import { DatePicker, Loading } from '@fluxwp/ui';
import { Button, Field, Input } from '@fluxwp/ui/reui';
import { Section, StatusBadge } from '../parts';
import { DeleteButton, draftPath, Failed, toneOf, useAct, useEnv } from './common';

const BLANK = { name: '', prep: '14', start: '', end: '' };

/** Flux Ads › Season plan: the periods when giving peaks, with last year's numbers, and dates of your own. */
export function PlannerTab() {
  const { t, tn, num, ctx, go, ask } = useEnv();
  const q = useFlxQuery(FlxAdsSeasons, {});
  const [f, setF] = useState(BLANK);
  const set = (p: Partial<typeof f>) => setF((o) => ({ ...o, ...p }));
  const add = useAct(FlxAdsSeasonAdd, (r) => r.flxAdsSeasonAdd, t('Date saved.'), [FlxAdsSeasons], () => setF(BLANK));
  const del = useAct(FlxAdsSeasonDelete, (r) => r.flxAdsSeasonDelete, t('Date deleted.'), [FlxAdsSeasons]);
  if (q.isLoading) return <Loading />;
  const list = q.data?.flxAdsSeasons;
  if (!list) return <Failed q={q} t={t} />;
  return (
    <>
      <div className="flxads-cards">
        {list.map((e) => {
          const own = ctx.canManage && e.custom ? e.id : null;
          return (
            <Section
              key={e.key}
              title={e.name}
              description={`${e.startLabel} – ${e.endLabel}${e.approx ? ' · ' + t('approximate; check the official calendar') : ''}`}
              actions={<StatusBadge tone={toneOf(e.tone)}>{e.stateLabel}</StatusBadge>}
            >
              {e.hasLast ? (
                <p>
                  {t('Last year: %1$s payments, %2$s, %3$s new donors.', num(e.last.payments), e.last.income.formatted, num(e.last.newCount))}
                  {e.last.spend.amount > 0 && ' ' + t('Ad spend %1$s (ROAS %2$s).', e.last.spend.formatted, e.last.roas === null ? '—' : num(e.last.roas, 1) + '×')}
                </p>
              ) : (
                <p className="flxpt-muted">{t('No payments in this period last year.')}</p>
              )}
              <div className="flxpt-row flxads-foot">
                <Button type="button" onClick={() => go(draftPath(e))}>
                  <PenLine aria-hidden="true" />
                  {t('Write a draft')}
                </Button>
                {own && <DeleteButton name={e.name} disabled={del.isPending} onClick={() => ask({ text: t('Delete this date?'), ok: t('Delete'), danger: true, run: () => del.mutate({ input: { id: own } }) })} />}
                <small className="is-last">{e.state === 'now' ? t('running') : tn('in %s day', 'in %s days', e.days, num(e.days))}</small>
              </div>
            </Section>
          );
        })}
      </div>
      {ctx.canManage && (
        <Section icon={CalendarPlus} title={t('Add your own date')} description={t('A campaign day of your own: an anniversary, an event, a planting day.')}>
          <form
            className="flxpt-fields flxads-four"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              add.mutate({ input: { season: { name: f.name, prep: Number(f.prep) || 14, start: f.start, end: f.end || undefined } } });
            }}
          >
            <Field label={t('Name')} required>
              <Input required maxLength={80} value={f.name} onChange={(e) => set({ name: e.currentTarget.value })} />
            </Field>
            <Field label={t('Prepare days before')}>
              <Input type="number" min={3} max={60} value={f.prep} onChange={(e) => set({ prep: e.currentTarget.value })} />
            </Field>
            <Field label={t('Start')} required>
              <DatePicker required value={f.start} onChange={(start) => set({ start })} />
            </Field>
            <Field label={t('End')}>
              <DatePicker value={f.end} onChange={(end) => set({ end })} />
            </Field>
            <div className="is-wide">
              <Button type="submit" disabled={add.isPending}>
                {t('Add')}
              </Button>
            </div>
          </form>
        </Section>
      )}
    </>
  );
}
