// CRM › Overview: counters, value segments, roles, people to reach out to, recent activity, sources.
import { useState } from 'react';
import { ArrowRight, BadgeCheck, ChartLine, CircleAlert, CircleCheck, Clock, Coins, Layers, Link2, Plus, TrendingUp, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmOverview, FlxCrmScoreRun, FlxCrmSyncStep } from '@fluxwp/graphql/operations';
import { Avatar, Loading } from '@fluxwp/ui';
import { Button, Stat, StatGroup } from '@fluxwp/ui/reui';
import { EmptyBox, Note, Section, StatusBadge } from '../parts';
import { Bars, ColorBadge, EventIcon, Failed, Head, ItemList, Money, errText, href, toneOf, useCrm } from './ui';
import { runSync } from './sync';

const TONES = { ok: 'success', warn: 'warning', bad: 'danger', info: 'default', accent: 'default' } as const;

export function Overview(_props: { go: (to: string) => void }) {
  const crm = useCrm();
  const { t, num, short, percent, can, shell } = crm;
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxCrmOverview, {});
  const [progress, setProgress] = useState('');
  const sync = useFlxMutation(FlxCrmSyncStep);
  const score = useFlxMutation(FlxCrmScoreRun);
  const busy = sync.isPending || score.isPending || progress !== '';

  const reload = () => void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCrmOverview) });
  const syncAll = async () => {
    try {
      await runSync((step, page) => sync.mutateAsync({ input: { step, page } }).then((r) => r.flxCrmSyncStep), setProgress, t);
      crm.tell('ok', t('Past data synced.'));
    } catch (e) {
      crm.fail(e);
    } finally {
      setProgress('');
      reload();
    }
  };
  const recalc = async () => {
    try {
      let done = false;
      let n = 0;
      while (!done && n++ < 200) {
        const r = (await score.mutateAsync({ input: {} })).flxCrmScoreRun;
        if (!r || r.errors.length) throw new Error(errText(r?.errors));
        done = r.result?.done ?? true;
        setProgress(t('Scoring: %s of %s', num(r.result?.scored ?? 0), num(r.result?.total ?? 0)));
      }
      crm.tell('ok', t('Scores recalculated.'));
    } catch (e) {
      crm.fail(e);
    } finally {
      setProgress('');
      reload();
    }
  };

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const o = q.data.flxCrmOverview;
  const risk = q.data.atRisk.nodes;
  const delta = o.newPrev ? ((o.new30 - o.newPrev) / o.newPrev) * 100 : null;
  const scored = o.segments.some((s) => s.count > 0);

  return (
    <>
      <Head
        title={t('CRM')}
        lead={t('Donors, customers, volunteers and leads in one place: who did what, who is drifting away, who should hear what.')}
        actions={
          can && (
            <Button asChild>
              <a href={href('contacts/new')}>
                <Plus aria-hidden="true" />
                {t('Add contact')}
              </a>
            </Button>
          )
        }
      />
      {o.needsSync && can && (
        <Note
          action={
            o.syncSources.length > 0 && (
              <Button variant="outline" size="sm" type="button" disabled={busy} onClick={() => void syncAll()}>
                {t('Sync everything')}
              </Button>
            )
          }
        >
          <strong>{t('Import your past data.')}</strong>{' '}
          {o.syncSources.length
            ? t('New records arrive on their own. To link older ones to contacts too, sync: %s.', o.syncSources.join(', '))
            : t('No source brings in contacts; you can add them by hand.')}
        </Note>
      )}
      {progress && <Note>{progress}</Note>}

      <StatGroup>
        <Stat icon={<Users aria-hidden="true" />} label={t('Contact')} value={num(o.total)} note={t('%s have paid', num(o.paying))} />
        <Stat icon={<Plus aria-hidden="true" />} label={t('New in the last 30 days')} value={num(o.new30)} note={delta !== null ? t('%s against the previous 30 days', percent(delta, true)) : ''} />
        <Stat icon={<TrendingUp aria-hidden="true" />} label={t('Active')} value={num(o.active)} note={t('with activity in the last %s days', num(o.activeDays))} />
        <Stat icon={<CircleAlert aria-hidden="true" />} label={t('High churn risk')} value={num(o.risk)} note={t('risk %s%% and above', o.riskThreshold)} tone={o.risk > 0 ? 'warning' : 'default'} />
        <Stat icon={<Coins aria-hidden="true" />} label={t('Total value')} value={short(o.ltv.amount)} note={o.paying ? t('%s per contact', short(o.ltv.amount / o.paying)) : ''} />
      </StatGroup>

      <div className="flxcrm-grid">
        <Section
          className="is-wide"
          title={t('RFM segments')}
          icon={ChartLine}
          description={o.scoredAt ? t('Calculated: %s', o.scoredAt.relative) : undefined}
          actions={
            can && (
              <Button variant="outline" size="sm" type="button" disabled={busy} onClick={() => void recalc()}>
                {t('Recalculate')}
              </Button>
            )
          }
        >
          {!scored ? (
            <EmptyBox icon={ChartLine} title={t('Once contacts have paid, donors and customers are grouped here by frequency, recency and value.')} />
          ) : (
            <div className="flxcrm-two">
              <Bars
                items={o.segments.map((s) => {
                  const tone = toneOf(s.tone);
                  return { key: s.key, name: s.label, label: <strong>{s.label}</strong>, value: s.count, text: num(s.count), tone: tone ? TONES[tone] : 'default', href: href('contacts?segment=' + s.key), sub: short(s.value.amount) + ' · ' + s.hint };
                })}
              />
            </div>
          )}
        </Section>

        <Section title={t('Roles')} icon={BadgeCheck}>
          {o.roles.length === 0 ? (
            <EmptyBox icon={Users} title={t('No contacts yet.')} />
          ) : (
            <ItemList
              items={o.roles.map((r) => ({
                key: r.key,
                href: href('contacts?role=' + r.key),
                title: <ColorBadge color={r.color}>{r.label}</ColorBadge>,
                side: <strong className="flxpt-tabular">{num(r.count)}</strong>,
              }))}
            />
          )}
        </Section>

        <Section className="is-wide" title={t('Recent activity')} icon={Clock}>
          {q.data.flxCrmRecentEvents.length === 0 ? (
            <EmptyBox icon={Clock} title={t('Donations, orders, forms and WhatsApp activity appear here.')} />
          ) : (
            <ItemList
              items={q.data.flxCrmRecentEvents.map((e) => ({
                key: e.databaseId,
                href: href('contact/' + e.contactId),
                icon: <EventIcon icon={e.icon} type={e.type} />,
                title: (
                  <span>
                    <strong>{e.contactName ?? '#' + e.contactId}</strong> <small>{e.typeLabel}</small>
                  </span>
                ),
                sub: e.title,
                side: (
                  <>
                    {e.amount && e.amount.amount > 0 && <Money value={e.amount} strike={!e.paid} />}
                    <small>{e.at.relative}</small>
                  </>
                ),
              }))}
            />
          )}
        </Section>

        <div className="flxpt-stack">
          <Section
            title={t('Reach out')}
            icon={CircleAlert}
            actions={
              <Button asChild variant="ghost" size="sm">
                <a href={href('contacts?risk=1&orderby=CHURN')}>
                  {t('All')}
                  <ArrowRight aria-hidden="true" className="flxpt-flip" />
                </a>
              </Button>
            }
          >
            {risk.length === 0 ? (
              <EmptyBox icon={CircleCheck} title={t('No valuable contacts with a high churn risk.')} />
            ) : (
              <ItemList
                items={risk.map((c) => ({
                  key: c.id,
                  href: href('contact/' + c.databaseId),
                  icon: <Avatar name={c.name} size={30} />,
                  title: <strong>{c.name}</strong>,
                  sub: t('last payment %s', c.lastPaidAt?.relative ?? '—'),
                  side: (
                    <>
                      {c.ltv && <Money value={c.ltv} />}
                      <StatusBadge tone="bad">{percent(c.churn ?? 0)}</StatusBadge>
                    </>
                  ),
                }))}
              />
            )}
          </Section>

          <Section title={t('Where they came from')} icon={Link2}>
            {o.sources.length === 0 ? (
              <EmptyBox icon={Users} title={t('No contacts yet.')} />
            ) : (
              <Bars items={o.sources.map((x) => ({ key: x.label, label: x.label, name: x.label, value: x.count, text: num(x.count) }))} />
            )}
          </Section>

          {shell.flxSegments.length > 0 && (
            <Section title={t('Saved segments')} icon={Layers}>
              <ItemList
                items={shell.flxSegments.slice(0, 5).map((s) => ({
                  key: s.databaseId,
                  href: href('contacts?sid=' + s.databaseId),
                  title: s.name,
                  side: <strong className="flxpt-tabular">{num(s.count)}</strong>,
                }))}
              />
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
