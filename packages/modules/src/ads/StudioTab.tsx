import { useState, type FormEvent } from 'react';
import { Copy, FilePlus2, FileText, Sparkles, Trash2 } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsDraftDelete, FlxAdsDraftDuplicate, FlxAdsDraftGenerate, FlxAdsStudio } from '@fluxwp/graphql/operations';
import type { FlxAdsStudioPageFragment } from '@fluxwp/graphql/types';
import { DataTable, DatePicker, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, DropdownMenuItem, Field, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { EmptyBox, Note, RowMenu, Section, StatusBadge, type Tone } from '../parts';
import { Failed, SetupNote, useAct, useEnv } from './common';

type Draft = FlxAdsStudioPageFragment['drafts'][number];
const TONES: Record<string, Tone> = { sent: 'ok', error: 'bad' };

/** Flux Ads › Studio: a brief for Flux AI and the campaign drafts; one draft opens in the editor (#/studio/<id>). */
export function StudioTab() {
  const { t, num, ctx, go, ask } = useEnv();
  const q = useFlxQuery(FlxAdsStudio, {});
  const open = (id: string | null | undefined) => {
    if (id) go('studio/' + encodeURIComponent(id));
  };
  const dup = useAct(FlxAdsDraftDuplicate, (r) => r.flxAdsDraftDuplicate, t('Draft saved.'), [FlxAdsStudio], (r) => open(r.flxAdsDraftDuplicate?.id));
  const del = useAct(FlxAdsDraftDelete, (r) => r.flxAdsDraftDelete, t('Draft deleted.'), [FlxAdsStudio]);
  if (q.isLoading) return <Loading />;
  const s = q.data?.flxAdsStudio;
  if (!s) return <Failed q={q} t={t} />;

  const columns: DataTableColumn<Draft>[] = [
    {
      id: 'campaign',
      label: t('Campaign'),
      className: 'flxpt-block',
      render: (d) => (
        <span className="flxpt-row">
          <Button type="button" variant="link" size={null} className="flxpt-link" onClick={() => open(d.id)}>
            {d.name}
          </Button>
          <StatusBadge tone={TONES[d.status] ?? 'warn'}>{d.statusLabel}</StatusBadge>
        </span>
      ),
    },
    { id: 'goal', label: t('Goal'), render: (d) => d.objectiveLabel },
    { id: 'budget', label: t('Daily budget'), minPreset: 'simple', className: 'flxpt-num', render: (d) => <span className="flxpt-amount">{d.dailyBudget.formatted}</span> },
    { id: 'size', label: t('Ad sets / ads'), className: 'flxpt-num flxpt-tabular', render: (d) => num(d.adsetCount) + ' / ' + num(d.adCount) },
    { id: 'updated', label: t('Updated'), className: 'flxpt-nowrap', render: (d) => d.updated },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (d) => (
        <span className="flxads-controls">
          {d.status === 'sent' && d.metaCampaignId !== '' && (
            <Button type="button" variant="outline" size="sm" onClick={() => go('campaigns/' + encodeURIComponent(d.metaCampaignId))}>
              {t('Open in Campaigns')}
            </Button>
          )}
          {ctx.canManage && (
            <RowMenu label={t('Actions')} name={d.name} disabled={dup.isPending || del.isPending}>
              <DropdownMenuItem onSelect={() => dup.mutate({ input: { id: d.id } })}>
                <Copy aria-hidden="true" />
                {t('Duplicate')}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() =>
                  ask({
                    text: d.status === 'sent' ? t('Only the draft here is deleted. The paused campaign stays in Meta.') : t('The draft is deleted.'),
                    ok: t('Delete'),
                    danger: true,
                    run: () => del.mutate({ input: { id: d.id } }),
                  })
                }
              >
                <Trash2 aria-hidden="true" />
                {t('Delete')}
              </DropdownMenuItem>
            </RowMenu>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      {s.missing.length > 0 && <SetupNote>{t('You can write drafts now. To send them to Meta, add: %s.', s.missing.join(', '))}</SetupNote>}
      {ctx.canManage && <Brief s={s} onDraft={open} />}
      <DataTable<Draft>
        id="flxads-drafts"
        label={t('Drafts')}
        header={<h2 className="flxpt-head">{t('Drafts')}</h2>}
        rows={s.drafts}
        rowId={(d) => d.id}
        columns={columns}
        features={['resizing', 'reordering']}
        busy={q.isFetching}
        status={s.drafts.length === 0 ? <EmptyBox icon={FileText} title={t('No drafts yet.')} /> : undefined}
      />
    </>
  );
}

function Brief({ s, onDraft }: { s: FlxAdsStudioPageFragment; onDraft: (id: string | null | undefined) => void }) {
  const { t, q } = useEnv();
  const [f, setF] = useState({ brief: q.get('brief') ?? '', link: '', dailyBudget: '', objective: s.objectives[0]?.key ?? '', start: q.get('start') ?? '', end: q.get('end') ?? '' });
  const set = (p: Partial<typeof f>) => setF((o) => ({ ...o, ...p }));
  const gen = useAct(FlxAdsDraftGenerate, (r) => r.flxAdsDraftGenerate, t('Draft written. Read it and edit what you need.'), [FlxAdsStudio], (r) => onDraft(r.flxAdsDraftGenerate?.id));
  return (
    <Section icon={Sparkles} title={t('Write a draft with AI')}>
      {!s.aiReady && <Note kind="warn">{t('Flux AI is not ready. Install Flux AI & MCP and add a model key, or start from an empty draft.')}</Note>}
      <form
        className="flxpt-fields"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          gen.mutate({
            input: { brief: { brief: f.brief, link: f.link || undefined, dailyBudget: Number(f.dailyBudget), objective: f.objective, start: f.start || undefined, end: f.end || undefined } },
          });
        }}
      >
        <Field label={t('Brief')} required className="is-wide">
          <Textarea rows={4} required maxLength={2000} value={f.brief} placeholder={t('e.g. Sapling campaign for November; reach people like our donors in Istanbul and Ankara, leave out people who donated this month.')} onChange={(e) => set({ brief: e.currentTarget.value })} />
        </Field>
        <Field label={t('Page the ads open')}>
          <Input type="url" value={f.link} placeholder={s.siteUrl} onChange={(e) => set({ link: e.currentTarget.value })} />
        </Field>
        <Field label={t('Daily budget')} required>
          <Input type="number" min={1} step={1} required placeholder="500" value={f.dailyBudget} onChange={(e) => set({ dailyBudget: e.currentTarget.value })} />
        </Field>
        <Field label={t('Goal')}>
          <SelectField value={f.objective} onValueChange={(objective) => set({ objective })}>
            {s.objectives.map((o) => (
              <SelectOption key={o.key} value={o.key}>
                {o.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        <Field label={t('Start')}>
          <DatePicker value={f.start} onChange={(start) => set({ start })} />
        </Field>
        <Field label={t('End')}>
          <DatePicker value={f.end} onChange={(end) => set({ end })} />
        </Field>
        <div className="is-wide flxpt-row">
          <Button type="submit" disabled={!s.aiReady || gen.isPending}>
            <Sparkles aria-hidden="true" />
            {gen.isPending ? t('Writing…') : t('Write draft')}
          </Button>
          <Button type="button" variant="outline" onClick={() => onDraft('new')}>
            <FilePlus2 aria-hidden="true" />
            {t('Empty draft')}
          </Button>
        </div>
      </form>
    </Section>
  );
}
