import { useState, type FormEvent } from 'react';
import { Coins, Plus, RefreshCw } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsReport, FlxAdsSpend, FlxAdsSpendAdd, FlxAdsSpendDelete, FlxAdsSpendSync } from '@fluxwp/graphql/operations';
import type { FlxAdsSpendPageFragment } from '@fluxwp/graphql/types';
import { DataTable, DatePicker, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { EmptyBox, Note, Section } from '../parts';
import { Channel, DeleteButton, Failed, FilterBar, toVars, useAct, useEnv, useFilter } from './common';

type Campaign = FlxAdsSpendPageFragment['campaigns'][number];
type Manual = FlxAdsSpendPageFragment['manual'][number];

/** Flux Ads › Ad spend: what Meta reported, the totals per campaign and the spend typed in by hand. */
export function SpendTab() {
  const { t, ctx, go, ask } = useEnv();
  const f = useFilter();
  const q = useFlxQuery(FlxAdsSpend, { filter: toVars(f.applied) }, { placeholderData: (old) => old });
  const sync = useAct(FlxAdsSpendSync, (r) => r.flxAdsSpendSync, t('Meta spend updated.'), [FlxAdsSpend]);
  const del = useAct(FlxAdsSpendDelete, (r) => r.flxAdsSpendDelete, t('Spend deleted.'), [FlxAdsSpend, FlxAdsReport]);
  if (q.isLoading) return <Loading />;
  const p = q.data?.flxAdsSpend;
  if (!p) return <Failed q={q} t={t} />;
  const st = p.metaStatus;

  const campaigns: DataTableColumn<Campaign>[] = [
    { id: 'campaign', label: t('Campaign'), className: 'flxpt-block', render: (c) => c.name },
    { id: 'channel', label: t('Channel'), minPreset: 'simple', render: (c) => <Channel ch={c.channel}>{c.channelLabel}</Channel> },
    { id: 'spend', label: t('Spend'), minPreset: 'simple', className: 'flxpt-num', render: (c) => <span className="flxpt-amount">{c.spend.formatted}</span> },
  ];
  const manual: DataTableColumn<Manual>[] = [
    { id: 'date', label: t('Date'), className: 'flxpt-nowrap', render: (m) => m.dayLabel },
    { id: 'channel', label: t('Channel'), render: (m) => <Channel ch={m.channel}>{m.channelLabel}</Channel> },
    { id: 'campaign', label: t('Campaign'), minPreset: 'simple', className: 'flxpt-block', render: (m) => nameOf(m) },
    { id: 'amount', label: t('Amount'), minPreset: 'simple', className: 'flxpt-num', render: (m) => <span className="flxpt-amount">{m.spend.formatted}</span> },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (m) => (
        <DeleteButton
          name={nameOf(m) || m.dayLabel}
          disabled={del.isPending}
          onClick={() => ask({ text: t('Delete this spend? The report no longer counts it.'), ok: t('Delete'), danger: true, run: () => del.mutate({ input: { id: m.id } }) })}
        />
      ),
    },
  ];

  return (
    <>
      <Section
        title={<Channel ch="meta">{t('Meta ad spend')}</Channel>}
        actions={
          ctx.canManage &&
          p.metaReady && (
            <Button type="button" variant="outline" size="sm" disabled={sync.isPending} onClick={() => sync.mutate({ input: {} })}>
              <RefreshCw aria-hidden="true" />
              {t('Update now')}
            </Button>
          )
        }
      >
        {!p.metaReady ? (
          <>
            <p className="flxpt-muted">{t('Enter the ad account ID in Settings › Meta. Spend per campaign and ad is then read every 6 hours, so the report shows ROAS and cost per donation.')}</p>
            {ctx.canManage && (
              <div>
                <Button type="button" variant="outline" onClick={() => go('settings')}>
                  {t('Settings')}
                </Button>
              </div>
            )}
          </>
        ) : !st ? (
          <p className="flxpt-muted">{t('Not read yet. It runs in the background after this page loads; refresh in a minute.')}</p>
        ) : st.ok ? (
          <Note kind="ok">{t('Updated %1$s: %2$s – %3$s, %4$d rows. Updates every 6 hours.', st.at?.relative ?? '', st.sinceLabel, st.untilLabel, st.rows)}</Note>
        ) : (
          <>
            <Note kind="bad">
              {t('Last update failed:')} {st.message} <small>{st.at?.relative}</small>
            </Note>
            <p className="flxpt-muted">{t('The key needs the ads_read permission on this ad account: Business Settings › Users › System users › add the ad account › Generate token (ads_read).')}</p>
          </>
        )}
      </Section>
      <FilterBar f={f} ranges={['7', '30', '90', '365', 'custom']} from={p.from} to={p.to} showKind={false} />
      <DataTable<Campaign>
        id="flxads-spend"
        label={t('Ad spend')}
        header={
          p.campaigns.length > 0 && (
            <p className="flxpt-row">
              {t('Total')} <span className="flxpt-amount">{p.total.formatted}</span>
            </p>
          )
        }
        rows={p.campaigns}
        rowId={(c) => c.channel + '|' + c.name}
        columns={campaigns}
        features={['resizing', 'reordering']}
        busy={q.isFetching}
        status={p.campaigns.length === 0 ? <EmptyBox icon={Coins} title={t('No spend in this period.')} /> : undefined}
      />
      <p className="flxpt-muted">{t('Spend is matched to donations by campaign name (utm_campaign) and ad name (utm_content). Use the Meta URL parameters from the Ad link tab so the names are the same.')}</p>
      {ctx.canManage && (
        <>
          <AddSpend base={p.base} channels={p.channels} />
          {p.manual.length > 0 && (
            <DataTable<Manual> id="flxads-spend-manual" label={t('Add spend by hand')} rows={p.manual} rowId={(m) => String(m.id)} columns={manual} features={['resizing', 'reordering']} busy={q.isFetching} />
          )}
        </>
      )}
    </>
  );
}

const nameOf = (m: { campaign: string; ad: string }) => (m.campaign + (m.ad ? ' · ' + m.ad : '')).trim();

function AddSpend({ base, channels }: { base: string; channels: FlxAdsSpendPageFragment['channels'] }) {
  const { t } = useEnv();
  const [row, setRow] = useState({ channel: 'google', day: new Date().toISOString().slice(0, 10), campaign: '', ad: '', spend: '', currency: '' });
  const set = (p: Partial<typeof row>) => setRow((o) => ({ ...o, ...p }));
  const add = useAct(FlxAdsSpendAdd, (r) => r.flxAdsSpendAdd, t('Spend added.'), [FlxAdsSpend, FlxAdsReport], () => set({ campaign: '', ad: '', spend: '' }));
  return (
    <Section icon={Plus} title={t('Add spend by hand')} description={t('For Google Ads, TikTok, posters or anything not read automatically. Use the same campaign name as in the ad link.')}>
      <form
        className="flxpt-fields"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          add.mutate({ input: { ...row, currency: row.currency || base } });
        }}
      >
        <Field label={t('Channel')}>
          <SelectField value={row.channel} onValueChange={(channel) => set({ channel })}>
            {channels
              .filter((c) => c.key !== '')
              .map((c) => (
                <SelectOption key={c.key} value={c.key}>
                  {c.label}
                </SelectOption>
              ))}
          </SelectField>
        </Field>
        <Field label={t('Date')}>
          <DatePicker required value={row.day} onChange={(day) => set({ day })} />
        </Field>
        <Field label={t('Campaign')}>
          <Input value={row.campaign} placeholder="fidan-kasim-2026" onChange={(e) => set({ campaign: e.currentTarget.value })} />
        </Field>
        <Field label={t('Ad (optional)')}>
          <Input value={row.ad} placeholder="video-1" onChange={(e) => set({ ad: e.currentTarget.value })} />
        </Field>
        <Field label={t('Amount')} required>
          <Input inputMode="decimal" required value={row.spend} placeholder="1500" onChange={(e) => set({ spend: e.currentTarget.value })} />
        </Field>
        <Field label={t('Currency')}>
          <Input maxLength={3} value={row.currency || base} onChange={(e) => set({ currency: e.currentTarget.value })} />
        </Field>
        <div className="is-wide">
          <Button type="submit" disabled={add.isPending}>
            {t('Add spend')}
          </Button>
        </div>
      </form>
    </Section>
  );
}
