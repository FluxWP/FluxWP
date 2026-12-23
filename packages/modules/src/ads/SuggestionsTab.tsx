import { Check, Lightbulb, RefreshCw } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsCampaigns, FlxAdsChangeHistory, FlxAdsContext, FlxAdsSuggestionApply, FlxAdsSuggestionDismiss, FlxAdsSuggestions, FlxAdsSuggestionsRefresh } from '@fluxwp/graphql/operations';
import type { FlxAdsSuggestionsPageFragment } from '@fluxwp/graphql/types';
import { DataTable, Loading, PageActions, type DataTableColumn } from '@fluxwp/ui';
import { Button } from '@fluxwp/ui/reui';
import { EmptyBox, Note, Section, StatusBadge } from '../parts';
import { draftPath, Failed, SetupNote, toneOf, useAct, useEnv } from './common';

type Suggestion = FlxAdsSuggestionsPageFragment['open'][number];

/** Flux Ads › Suggestions: what the daily check would change; nothing happens before it is applied here. */
export function SuggestionsTab() {
  const { t, tn, ctx, ask, go } = useEnv();
  const q = useFlxQuery(FlxAdsSuggestions, {});
  const refresh = useAct(
    FlxAdsSuggestionsRefresh,
    (r) => r.flxAdsSuggestionsRefresh,
    (r) => tn('Checked: %d new suggestion.', 'Checked: %d new suggestions.', r.flxAdsSuggestionsRefresh?.newCount ?? 0, r.flxAdsSuggestionsRefresh?.newCount ?? 0),
    [FlxAdsSuggestions, FlxAdsContext],
  );
  const apply = useAct(FlxAdsSuggestionApply, (r) => r.flxAdsSuggestionApply, t('Applied in Meta and written to the change history.'), [FlxAdsSuggestions, FlxAdsContext, FlxAdsChangeHistory, FlxAdsCampaigns]);
  const dismiss = useAct(FlxAdsSuggestionDismiss, (r) => r.flxAdsSuggestionDismiss, t('Dismissed. It does not come back for 14 days.'), [FlxAdsSuggestions, FlxAdsContext]);
  if (!ctx.metaReady) return <SetupNote>{t('Enter the Meta ad account ID and a Marketing API key in Settings › Meta. Reading needs ads_read; pausing and budget changes need ads_management.')}</SetupNote>;
  if (q.isLoading) return <Loading />;
  const p = q.data?.flxAdsSuggestions;
  if (!p) return <Failed q={q} t={t} />;

  const earlier: DataTableColumn<Suggestion>[] = [
    { id: 'when', label: t('When'), className: 'flxpt-nowrap', render: (x) => (x.decided ?? x.created)?.relative },
    { id: 'suggestion', label: t('Suggestion'), minPreset: 'simple', render: (x) => x.typeLabel },
    {
      id: 'what',
      label: t('What'),
      minPreset: 'simple',
      className: 'flxpt-block',
      render: (x) => (
        <span>
          {x.name} <small>{x.statusLabel}</small>
        </span>
      ),
    },
    { id: 'result', label: t('Result'), className: 'flxpt-block', render: (x) => [x.who, x.result].filter(Boolean).join(' · ') },
  ];
  const main = (o: Suggestion) => {
    const action = o.action;
    if (action)
      return (
        <Button type="button" disabled={apply.isPending} onClick={() => ask({ text: action.confirm, ok: action.label || t('Apply'), run: () => apply.mutate({ input: { id: o.id } }) })}>
          <Check aria-hidden="true" />
          {action.label}
        </Button>
      );
    return o.type === 'season' ? (
      <Button type="button" onClick={() => go(draftPath(o))}>
        {t('Write a draft')}
      </Button>
    ) : (
      <Button type="button" onClick={() => go('studio')}>
        {t('Open Studio')}
      </Button>
    );
  };

  return (
    <>
      {ctx.canManage && (
        <PageActions>
          <Button type="button" variant="outline" disabled={refresh.isPending} onClick={() => refresh.mutate({ input: {} })}>
            <RefreshCw aria-hidden="true" />
            {t('Check now')}
          </Button>
        </PageActions>
      )}
      <p className="flxpt-muted">
        {p.run?.at && t('Last check %s.', p.run.at.relative) + ' '}
        {p.rulesText}{' '}
        {ctx.canManage && (
          <Button type="button" variant="link" size={null} onClick={() => go('settings')}>
            {t('Change the rules')}
          </Button>
        )}
      </p>
      {p.run?.ok === false && (
        <Note kind="bad">
          {t('Meta could not be read:')} {p.run.message}
        </Note>
      )}
      {p.open.length === 0 ? (
        <Section>
          <EmptyBox icon={Lightbulb} title={t('No suggestions now. Your active campaigns are within the target.')} />
        </Section>
      ) : (
        <div className="flxads-cards">
          {p.open.map((o) => (
            <Section
              key={o.id}
              title={
                <Button type="button" variant="link" size={null} className="flxpt-link" onClick={() => go(o.level === 'season' ? 'planner' : 'campaigns')}>
                  {o.name}
                </Button>
              }
              description={o.context}
              actions={<StatusBadge tone={toneOf(o.tone)}>{o.typeLabel}</StatusBadge>}
            >
              <p>{o.reason}</p>
              <div className="flxpt-row flxads-foot">
                {ctx.canManage && main(o)}
                {ctx.canManage && (
                  <Button type="button" variant="outline" disabled={dismiss.isPending} onClick={() => dismiss.mutate({ input: { id: o.id } })}>
                    {t('Dismiss')}
                  </Button>
                )}
                <small className="is-last">{o.created?.relative}</small>
              </div>
            </Section>
          ))}
        </div>
      )}
      {p.earlier.length > 0 && (
        <DataTable<Suggestion>
          id="flxads-suggestions"
          label={t('Earlier suggestions')}
          header={<h2 className="flxpt-head">{t('Earlier suggestions')}</h2>}
          rows={p.earlier}
          rowId={(x) => x.id}
          columns={earlier}
          features={['resizing', 'reordering']}
          busy={q.isFetching}
        />
      )}
    </>
  );
}
