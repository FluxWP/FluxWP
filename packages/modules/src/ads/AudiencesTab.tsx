import { useState, type FormEvent } from 'react';
import { Copy, RefreshCw, UserPlus, Users } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsAudienceCreate, FlxAdsAudienceDelete, FlxAdsAudienceLookalike, FlxAdsAudiences, FlxAdsAudienceSync } from '@fluxwp/graphql/operations';
import type { FlxAdsAudiencesPageFragment } from '@fluxwp/graphql/types';
import { Check, DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { EmptyBox, Note, Section, StatusBadge, type Tone } from '../parts';
import { Dash, DeleteButton, Failed, SetupNote, useAct, useEnv } from './common';

type Page = FlxAdsAudiencesPageFragment;
type Audience = Page['audiences'][number];
const RATIOS = [1, 2, 3, 5, 10];
const TONES: Record<string, Tone> = { target: 'ok', exclude: 'warn' };

/** Flux Ads › Audiences: groups of Flux CRM kept in Meta, and lookalikes made from them. */
export function AudiencesTab() {
  const { t, num, ctx, ask } = useEnv();
  const q = useFlxQuery(FlxAdsAudiences, {});
  const sync = useAct(FlxAdsAudienceSync, (r) => r.flxAdsAudienceSync, t('Audience updated.'), [FlxAdsAudiences]);
  const del = useAct(FlxAdsAudienceDelete, (r) => r.flxAdsAudienceDelete, t('Audience deleted.'), [FlxAdsAudiences]);
  if (q.isLoading) return <Loading />;
  const p = q.data?.flxAdsAudiences;
  if (!p) return <Failed q={q} t={t} />;
  if (!p.crmReady) return <Note kind="warn">{t('Audiences need Flux CRM: people, ad consent and segments come from there.')}</Note>;

  const columns: DataTableColumn<Audience>[] = [
    {
      id: 'audience',
      label: t('Audience'),
      className: 'flxpt-block',
      render: (a) => (
        <span className="flxpt-cell">
          <strong>{a.name}</strong>
          <small>Meta ID {a.metaId}</small>
        </span>
      ),
    },
    { id: 'group', label: t('Group'), render: (a) => a.groupLabel },
    { id: 'use', label: t('Use'), render: (a) => <StatusBadge tone={TONES[a.purpose]}>{a.purposeLabel}</StatusBadge> },
    { id: 'people', label: t('People'), minPreset: 'simple', className: 'flxpt-num flxpt-tabular', render: (a) => (a.kind === 'lookalike' ? <Dash>{t('Meta fills it')}</Dash> : num(a.count)) },
    {
      id: 'updated',
      label: t('Updated'),
      render: (a) =>
        a.error !== '' ? (
          <span className="flxads-error">{a.error}</span>
        ) : a.syncedAt && a.added !== null ? (
          t('%1$s · +%2$d / −%3$d', a.syncedAt.relative, a.added, a.removed ?? 0)
        ) : (
          (a.syncedAt?.relative ?? '')
        ),
    },
    ...(ctx.canManage
      ? [
          {
            id: 'actions',
            label: t('Actions'),
            locked: true,
            className: 'flxpt-num',
            render: (a: Audience) => (
              <span className="flxads-controls">
                {a.canSync && (
                  <Button type="button" variant="outline" size="sm" disabled={sync.isPending} onClick={() => sync.mutate({ input: { id: a.id } })}>
                    <RefreshCw aria-hidden="true" />
                    {t('Update now')}
                  </Button>
                )}
                <DeleteButton
                  name={a.name}
                  disabled={del.isPending}
                  onClick={() => ask({ text: t('The audience is deleted in Meta too. Ad sets that use it stop reaching these people.'), ok: t('Delete'), danger: true, run: () => del.mutate({ input: { id: a.id } }) })}
                />
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      {!p.metaReady && <SetupNote>{t('Enter the Meta ad account ID and a Marketing API key with the ads_management permission in Settings › Meta.')}</SetupNote>}
      <DataTable<Audience>
        id="flxads-audiences"
        label={t('Audiences')}
        rows={p.audiences}
        rowId={(a) => a.id}
        columns={columns}
        features={['resizing', 'reordering']}
        busy={q.isFetching}
        status={p.audiences.length === 0 ? <EmptyBox icon={Users} title={t('No audience yet.')} /> : undefined}
      />
      {ctx.canManage && p.metaReady && (
        <>
          <NewAudience p={p} />
          {p.customAudiences.length > 0 && <Lookalike options={p.customAudiences} />}
        </>
      )}
    </>
  );
}

/** Country and size of a lookalike audience. */
function LookalikeFields({ v, set }: { v: { country: string; ratio: string }; set: (p: { country?: string; ratio?: string }) => void }) {
  const { t } = useEnv();
  return (
    <>
      <Field label={t('Lookalike country')}>
        <Input maxLength={2} value={v.country} onChange={(e) => set({ country: e.currentTarget.value })} />
      </Field>
      <Field label={t('Lookalike size')}>
        <SelectField value={v.ratio} onValueChange={(ratio) => set({ ratio })}>
          {RATIOS.map((r) => (
            <SelectOption key={r} value={r}>
              {t('%d%% of the country', r)}
            </SelectOption>
          ))}
        </SelectField>
      </Field>
    </>
  );
}

function NewAudience({ p }: { p: Page }) {
  const { t, num } = useEnv();
  const [f, setF] = useState({ name: '', source: p.sources[0]?.key ?? '', purpose: p.purposes[0]?.key ?? '', lookalike: false, country: 'TR', ratio: '1' });
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const create = useAct(FlxAdsAudienceCreate, (r) => r.flxAdsAudienceCreate, t('Audience created in Meta and filled.'), [FlxAdsAudiences], () => set({ name: '' }));
  return (
    <Section icon={UserPlus} title={t('New audience')}>
      <form
        className="flxpt-fields"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          create.mutate({ input: { audience: { name: f.name, source: f.source, purpose: f.purpose, lookalike: f.lookalike, country: f.lookalike ? f.country : undefined, ratio: f.lookalike ? Number(f.ratio) : undefined } } });
        }}
      >
        <Field label={t('Name in Meta')} required>
          <Input required maxLength={100} value={f.name} placeholder={t('Donors – last 12 months')} onChange={(e) => set({ name: e.currentTarget.value })} />
        </Field>
        <Field label={t('Group')}>
          <SelectField value={f.source} onValueChange={(source) => set({ source })}>
            {p.sources.map((o) => (
              <SelectOption key={o.key} value={o.key}>
                {o.label + ' (' + t('%s people', num(o.people)) + ')'}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        <Field label={t('Use')}>
          <SelectField value={f.purpose} onValueChange={(purpose) => set({ purpose })}>
            {p.purposes.map((o) => (
              <SelectOption key={o.key} value={o.key}>
                {o.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        <div className="is-wide">
          <Check checked={f.lookalike} onChange={(lookalike) => set({ lookalike })}>
            {t('Also create a lookalike audience (people similar to this group)')}
          </Check>
        </div>
        {f.lookalike && <LookalikeFields v={f} set={set} />}
        <div className="is-wide">
          <Button type="submit" disabled={create.isPending}>
            {t('Create in Meta')}
          </Button>
        </div>
      </form>
      <p className="flxpt-muted">{t('Meta needs at least 100 matched people for a lookalike. 1% is the closest match; larger sizes reach more people with less similarity.')}</p>
    </Section>
  );
}

function Lookalike({ options }: { options: Page['customAudiences'] }) {
  const { t } = useEnv();
  const [f, setF] = useState({ id: '', country: 'TR', ratio: '1' });
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const look = useAct(FlxAdsAudienceLookalike, (r) => r.flxAdsAudienceLookalike, t('Lookalike audience created. Meta fills it within a few hours.'), [FlxAdsAudiences]);
  const id = f.id || (options[0]?.key ?? '');
  return (
    <Section icon={Copy} title={t('Lookalike from an existing audience')}>
      <form
        className="flxpt-fields"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          look.mutate({ input: { id, country: f.country, ratio: Number(f.ratio) } });
        }}
      >
        <Field label={t('Source audience')}>
          <SelectField value={id} onValueChange={(v) => set({ id: v })}>
            {options.map((o) => (
              <SelectOption key={o.key} value={o.key}>
                {o.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        <LookalikeFields v={f} set={set} />
        <div className="is-wide">
          <Button type="submit" variant="outline" disabled={look.isPending}>
            {t('Create lookalike')}
          </Button>
        </div>
      </form>
    </Section>
  );
}
