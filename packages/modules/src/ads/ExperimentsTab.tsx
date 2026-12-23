import { useState, type FormEvent } from 'react';
import { FlaskConical, Pause, Square, Trash2, Users } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsCampaigns, FlxAdsChangeHistory, FlxAdsExperimentChoices, FlxAdsExperimentCreate, FlxAdsExperimentDelete, FlxAdsExperimentFinish, FlxAdsExperimentPauseLoser, FlxAdsExperiments } from '@fluxwp/graphql/operations';
import type { FlxAdsExperimentChoicesFragment, FlxAdsExperimentFragment } from '@fluxwp/graphql/types';
import { DatePicker, Loading, Select } from '@fluxwp/ui';
import { Button, Field, Input, Progress, SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { EmptyBox, Note, Section, StatusBadge } from '../parts';
import { Failed, useAct, useEnv } from './common';

const REFRESH = [FlxAdsExperiments, FlxAdsExperimentChoices];

/** Flux Ads › Tests: A/B and holdout tests with their result, and the forms that start one. */
export function ExperimentsTab() {
  const { t, ctx } = useEnv();
  const q = useFlxQuery(FlxAdsExperiments, {});
  const choices = useFlxQuery(FlxAdsExperimentChoices, {}, { enabled: ctx.canManage && ctx.metaReady });
  if (q.isLoading) return <Loading />;
  const list = q.data?.flxAdsExperiments;
  if (!list) return <Failed q={q} t={t} />;
  const c = choices.data?.flxAdsExperimentChoices;
  return (
    <>
      {list.length === 0 && (
        <Section>
          <EmptyBox icon={FlaskConical} title={t('No tests yet.')} />
        </Section>
      )}
      {list.map((e) => (
        <Experiment key={e.id} e={e} />
      ))}
      {ctx.canManage && ctx.metaReady && c && (
        <>
          <NewAb c={c} />
          <NewHoldout c={c} />
        </>
      )}
    </>
  );
}

function Experiment({ e }: { e: FlxAdsExperimentFragment }) {
  const { t, ctx, ask } = useEnv();
  const finish = useAct(FlxAdsExperimentFinish, (r) => r.flxAdsExperimentFinish, t('Test saved.'), REFRESH);
  const del = useAct(FlxAdsExperimentDelete, (r) => r.flxAdsExperimentDelete, t('Test deleted.'), REFRESH);
  const pause = useAct(FlxAdsExperimentPauseLoser, (r) => r.flxAdsExperimentPauseLoser, t('Status changed in Meta.'), [...REFRESH, FlxAdsCampaigns, FlxAdsChangeHistory]);
  const loser = e.running ? e.loserAd?.name : undefined;
  return (
    <Section
      icon={FlaskConical}
      title={e.name}
      description={`${e.startLabel} – ${e.endLabel} · ${e.subject}`}
      actions={
        <>
          <StatusBadge>{e.typeLabel}</StatusBadge>
          <StatusBadge tone={e.running ? 'warn' : 'ok'}>{e.running ? t('Running') : t('Ended')}</StatusBadge>
        </>
      }
    >
      {e.ok ? (
        <>
          <Table className="flxads-test" aria-label={e.name}>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" aria-label={e.typeLabel} />
                <TableHead scope="col" className={'flxpt-num' + (e.winner === 'a' ? ' is-win' : '')}>
                  {e.headA}
                </TableHead>
                <TableHead scope="col" className={'flxpt-num' + (e.winner === 'b' ? ' is-win' : '')}>
                  {e.headB}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {e.table.map((r) => (
                <TableRow key={r.label}>
                  <TableHead scope="row">{r.label}</TableHead>
                  <TableCell className="flxpt-num flxpt-tabular">{r.a}</TableCell>
                  <TableCell className="flxpt-num flxpt-tabular">{r.b}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {e.confidence !== null && !e.small && <Progress value={e.confidence} aria-label={e.verdict} />}
        </>
      ) : (
        e.error !== '' && <Note kind="bad">{e.error}</Note>
      )}
      {e.verdict !== '' && (e.winner ? <Note kind="ok">{e.verdict}</Note> : <p>{e.verdict}</p>)}
      {ctx.canManage && (
        <div className="flxpt-row">
          {loser !== undefined && (
            <Button type="button" disabled={pause.isPending} onClick={() => ask({ text: t('Pause "%s" in Meta?', loser), ok: t('Pause "%s"', loser), run: () => pause.mutate({ input: { id: e.id } }) })}>
              <Pause aria-hidden="true" />
              {t('Pause "%s"', loser)}
            </Button>
          )}
          {e.running && (
            <Button
              type="button"
              variant="outline"
              disabled={finish.isPending}
              onClick={() =>
                ask({
                  text: e.type === 'holdout' ? t('End the test? The held-out people go back into the Meta audience.') : t('End the test? The result is kept.'),
                  ok: t('End test'),
                  run: () => finish.mutate({ input: { id: e.id } }),
                })
              }
            >
              <Square aria-hidden="true" />
              {t('End test')}
            </Button>
          )}
          <Button type="button" variant="destructive" disabled={del.isPending} onClick={() => ask({ text: t('Delete this test and its result?'), ok: t('Delete'), danger: true, run: () => del.mutate({ input: { id: e.id } }) })}>
            <Trash2 aria-hidden="true" />
            {t('Delete')}
          </Button>
        </div>
      )}
    </Section>
  );
}

function NewAb({ c }: { c: FlxAdsExperimentChoicesFragment }) {
  const { t } = useEnv();
  const create = useAct(FlxAdsExperimentCreate, (r) => r.flxAdsExperimentCreate, t('Test saved.'), REFRESH);
  const [f, setF] = useState({ a: '', b: '', start: '', end: '' });
  const ads = c.adGroups.flatMap((g) => g.ads.map((a) => ({ value: a.key, label: a.label, group: g.campaign })));
  const ad = (k: 'a' | 'b', label: string) => (
    <Field label={label} required>
      <Select value={f[k]} options={ads} placeholder={t('Choose an ad')} onChange={(v) => setF((o) => ({ ...o, [k]: v }))} />
    </Field>
  );
  return (
    <Section icon={FlaskConical} title={t('New A/B test')} description={ads.length > 0 ? t('Pick two ads of the same campaign. Studio drafts already tag each variant (utm_content), so donations are counted per ad.') : undefined}>
      {ads.length === 0 ? (
        <p className="flxpt-muted">{t('No active campaign with ads. Create two variants in Studio first.')}</p>
      ) : (
        <form
          className="flxpt-fields flxads-four"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            create.mutate({ input: { experiment: { type: 'ab', a: f.a, b: f.b, start: f.start || c.today, end: f.end } } });
          }}
        >
          {ad('a', t('Ad A'))}
          {ad('b', t('Ad B'))}
          <Field label={t('Start')}>
            <DatePicker value={f.start || c.today} onChange={(start) => setF((o) => ({ ...o, start }))} />
          </Field>
          <Field label={t('End')}>
            <DatePicker value={f.end} onChange={(end) => setF((o) => ({ ...o, end }))} />
          </Field>
          <div className="is-wide">
            <Button type="submit" disabled={create.isPending || !f.a || !f.b}>
              {t('Start test')}
            </Button>
          </div>
        </form>
      )}
    </Section>
  );
}

function NewHoldout({ c }: { c: FlxAdsExperimentChoicesFragment }) {
  const { t, ask } = useEnv();
  const create = useAct(FlxAdsExperimentCreate, (r) => r.flxAdsExperimentCreate, t('Test saved.'), REFRESH);
  const [f, setF] = useState({ audience: '', pct: '10', start: '', end: '' });
  const audience = f.audience || c.audiences[0]?.id;
  if (!audience)
    return (
      <Section icon={Users} title={t('New holdout test')}>
        <p className="flxpt-muted">{t('Create a Meta audience that ads are shown to (Audiences) first. An audience runs one holdout test at a time.')}</p>
      </Section>
    );
  return (
    <Section icon={Users} title={t('New holdout test')} description={t('The held-out people are removed from the Meta audience right away and put back when the test ends. Run it for at least 4 weeks; the bigger the audience, the sooner the answer.')}>
      <form
        className="flxpt-fields flxads-four"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          ask({
            text: t('Start the test? The held-out people are removed from the Meta audience now.'),
            ok: t('Start test'),
            run: () => create.mutate({ input: { experiment: { type: 'holdout', audience, pct: Number(f.pct) || 10, start: f.start || c.today, end: f.end || c.defaultEnd } } }),
          });
        }}
      >
        <Field label={t('Audience')}>
          <SelectField value={audience} onValueChange={(v) => setF((o) => ({ ...o, audience: v }))}>
            {c.audiences.map((a) => (
              <SelectOption key={a.id} value={a.id}>
                {a.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        <Field label={t('Held out (%)')}>
          <Input
            type="number"
            min={5}
            max={50}
            value={f.pct}
            onChange={(e) => {
              const pct = e.currentTarget.value;
              setF((o) => ({ ...o, pct }));
            }}
          />
        </Field>
        <Field label={t('Start')}>
          <DatePicker value={f.start || c.today} onChange={(start) => setF((o) => ({ ...o, start }))} />
        </Field>
        <Field label={t('End')}>
          <DatePicker value={f.end || c.defaultEnd} onChange={(end) => setF((o) => ({ ...o, end }))} />
        </Field>
        <div className="is-wide">
          <Button type="submit" disabled={create.isPending}>
            {t('Start test')}
          </Button>
        </div>
      </form>
    </Section>
  );
}
