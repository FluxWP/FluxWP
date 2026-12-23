import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Megaphone, Plus, Send, Sparkles, Trash2, Type, Users } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsDraft, FlxAdsDraftSave, FlxAdsDraftSend, FlxAdsStudio } from '@fluxwp/graphql/operations';
import type { FlxAdsDraftFragment, FlxAdsStudioPageFragment } from '@fluxwp/graphql/types';
import { Check, DatePicker, Loading } from '@fluxwp/ui';
import { Button, Field, Input, SaveBar, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { Note, Section, useLeaveGuard } from '../parts';
import { Failed, useAct, useEnv } from './common';

interface AdsetForm {
  name: string;
  ageMin: number;
  ageMax: number;
  gender: string;
  countries: string;
  audiences: string[];
  exclude: string[];
  share: number;
}
interface AdForm {
  name: string;
  text: string;
  headline: string;
  description: string;
  cta: string;
  image: string;
}
interface Form {
  name: string;
  objective: string;
  link: string;
  dailyBudget: string;
  start: string;
  end: string;
  adsets: AdsetForm[];
  ads: AdForm[];
}

const newAdset = (): AdsetForm => ({ name: '', ageMin: 25, ageMax: 65, gender: 'all', countries: 'TR', audiences: [], exclude: [], share: 0 });
const newAd = (): AdForm => ({ name: '', text: '', headline: '', description: '', cta: 'DONATE_NOW', image: '' });
const empty = (s: FlxAdsStudioPageFragment): Form => ({
  name: '',
  objective: s.objectives[0]?.key ?? 'OUTCOME_SALES',
  link: s.siteUrl,
  dailyBudget: '',
  start: '',
  end: '',
  adsets: [{ ...newAdset(), share: 100 }],
  ads: [newAd()],
});
const formOf = (d: FlxAdsDraftFragment): Form => ({
  name: d.name,
  objective: d.objective,
  link: d.link,
  dailyBudget: d.dailyBudget ? String(d.dailyBudget) : '',
  start: d.start,
  end: d.end,
  adsets: d.adsets.map((s) => ({ ...s, countries: s.countries.join(', '), audiences: [...s.audiences], exclude: [...s.exclude] })),
  ads: d.ads.map((a) => ({ ...a })),
});

/** Flux Ads › Studio › one draft: campaign, ad sets and text variants, then the paused campaign in Meta. */
export function DraftEditor({ id }: { id: string }) {
  const { t, go } = useEnv();
  const isNew = id === 'new';
  const studio = useFlxQuery(FlxAdsStudio, {});
  const draft = useFlxQuery(FlxAdsDraft, { id }, { enabled: !isNew });
  const s = studio.data?.flxAdsStudio;
  const d = draft.data?.flxAdsDraft ?? null;
  if (studio.isLoading || (!isNew && draft.isLoading)) return <Loading />;
  if (!s) return <Failed q={studio} t={t} />;
  return (
    <>
      <div>
        <Button type="button" variant="outline" onClick={() => go('studio')}>
          <ArrowLeft aria-hidden="true" className="flxpt-flip" />
          {t('All drafts')}
        </Button>
      </div>
      {isNew || d ? <DraftForm s={s} d={d} /> : <Note kind="warn">{t('Draft not found.')}</Note>}
    </>
  );
}

function DraftForm({ s, d }: { s: FlxAdsStudioPageFragment; d: FlxAdsDraftFragment | null }) {
  const { t, ctx, go, ask } = useEnv();
  const [base, setBase] = useState(() => (d ? formOf(d) : empty(s)));
  const [form, setForm] = useState(base);
  const [created, setCreated] = useState('');
  const sent = d?.status === 'sent';
  const dirty = !sent && JSON.stringify(form) !== JSON.stringify(base);
  useLeaveGuard(dirty);
  const save = useAct(FlxAdsDraftSave, (r) => r.flxAdsDraftSave, t('Draft saved.'), [FlxAdsStudio, FlxAdsDraft], (r) => {
    const p = r.flxAdsDraftSave;
    if (p?.draft) {
      setBase(formOf(p.draft));
      setForm(formOf(p.draft));
    }
    if (!d && p?.id) setCreated(p.id);
  });
  const send = useAct(FlxAdsDraftSend, (r) => r.flxAdsDraftSend, t('The campaign is in Meta, paused. Turn it on under Campaigns when you are ready.'), [FlxAdsStudio, FlxAdsDraft]);
  // A new draft gets its own address, once nothing is unsaved any more.
  useEffect(() => {
    if (created && !dirty) go('studio/' + encodeURIComponent(created));
  }, [created, dirty, go]);

  const set = (p: Partial<Form>) => setForm((f) => ({ ...f, ...p }));
  const setAdset = (i: number, p: Partial<AdsetForm>) => setForm((f) => ({ ...f, adsets: f.adsets.map((x, j) => (j === i ? { ...x, ...p } : x)) }));
  const setAd = (i: number, p: Partial<AdForm>) => setForm((f) => ({ ...f, ads: f.ads.map((x, j) => (j === i ? { ...x, ...p } : x)) }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      input: {
        id: d?.id,
        draft: {
          name: form.name,
          objective: form.objective,
          link: form.link,
          dailyBudget: Number(form.dailyBudget) || 0,
          start: form.start || undefined,
          end: form.end || undefined,
          adsets: form.adsets.map((a) => ({
            ...a,
            countries: a.countries
              .split(',')
              .map((c) => c.trim().toUpperCase())
              .filter(Boolean),
          })),
          ads: form.ads,
        },
      },
    });
  };

  return (
    <>
      {sent && (
        <Note kind="ok">
          <div className="flxpt-stack">
            <p>{t('This draft is in Meta as a paused campaign. Turn it on or change it under Campaigns; to try a new version, duplicate it.')}</p>
            <div>
              <Button type="button" size="sm" onClick={() => go('campaigns')}>
                {t('Open in Campaigns')}
              </Button>
            </div>
          </div>
        </Note>
      )}
      {d && d.error !== '' && <Note kind="bad">{d.error}</Note>}
      {d && d.notes !== '' && (
        <Section icon={Sparkles} title={t('Why this plan (AI)')}>
          <p className="flxads-notes">{d.notes}</p>
        </Section>
      )}
      <form onSubmit={submit}>
        <fieldset className="flxads-form flxpt-stack" disabled={sent}>
          <Section icon={Megaphone} title={t('Campaign')}>
            <div className="flxpt-fields">
              <Field label={t('Name')} required>
                <Input required maxLength={120} value={form.name} onChange={(e) => set({ name: e.currentTarget.value })} />
              </Field>
              <Field label={t('Goal')}>
                <SelectField value={form.objective} disabled={sent} onValueChange={(objective) => set({ objective })}>
                  {s.objectives.map((o) => (
                    <SelectOption key={o.key} value={o.key}>
                      {o.label}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
              <Field label={t('Page the ads open')} required>
                <Input type="url" required value={form.link} onChange={(e) => set({ link: e.currentTarget.value })} />
              </Field>
              <Field label={t('Daily budget')} required>
                <Input type="number" min={1} step={1} required value={form.dailyBudget} onChange={(e) => set({ dailyBudget: e.currentTarget.value })} />
              </Field>
              <Field label={t('Start')}>
                <DatePicker value={form.start} disabled={sent} onChange={(start) => set({ start })} />
              </Field>
              <Field label={t('End')}>
                <DatePicker value={form.end} disabled={sent} onChange={(end) => set({ end })} />
              </Field>
            </div>
          </Section>

          <h2 className="flxpt-head">{t('Ad sets (who sees it)')}</h2>
          {form.adsets.map((a, i) => (
            <Section key={i} icon={Users} title={t('Ad set') + ' ' + (i + 1)} actions={!sent && <RemoveButton name={t('Ad set') + ' ' + (i + 1)} onClick={() => set({ adsets: form.adsets.filter((_, j) => j !== i) })} />}>
              <div className="flxpt-fields">
                <Field label={t('Ad set name')}>
                  <Input maxLength={120} value={a.name} onChange={(e) => setAdset(i, { name: e.currentTarget.value })} />
                </Field>
                <Field label={t('Ages')} group>
                  <div className="flxpt-row is-tight">
                    <Input type="number" className="flxads-age" min={18} max={65} aria-label={t('Ages')} value={a.ageMin} onChange={(e) => setAdset(i, { ageMin: Number(e.currentTarget.value) })} />
                    –
                    <Input type="number" className="flxads-age" min={18} max={65} aria-label={t('Ages')} value={a.ageMax} onChange={(e) => setAdset(i, { ageMax: Number(e.currentTarget.value) })} />
                  </div>
                </Field>
                <Field label={t('Gender')}>
                  <SelectField value={a.gender} disabled={sent} onValueChange={(gender) => setAdset(i, { gender })}>
                    <SelectOption value="all">{t('all genders')}</SelectOption>
                    <SelectOption value="female">{t('women')}</SelectOption>
                    <SelectOption value="male">{t('men')}</SelectOption>
                  </SelectField>
                </Field>
                <Field label={t('Countries (ISO, comma)')}>
                  <Input value={a.countries} onChange={(e) => setAdset(i, { countries: e.currentTarget.value })} />
                </Field>
                <Field label={t('Budget share %')}>
                  <Input type="number" min={0} max={100} value={a.share} onChange={(e) => setAdset(i, { share: Number(e.currentTarget.value) })} />
                </Field>
                {s.audiences.length > 0 &&
                  (['audiences', 'exclude'] as const).map((k) => (
                    <Field key={k} group className="is-wide" label={k === 'audiences' ? t('Show to audiences') : t('Leave out audiences')}>
                      <div className="flxads-checks">
                        {s.audiences.map((o) => (
                          <Check key={o.key} checked={a[k].includes(o.key)} disabled={sent} onChange={(on) => setAdset(i, { [k]: on ? [...a[k], o.key] : a[k].filter((x) => x !== o.key) })}>
                            {o.label}
                          </Check>
                        ))}
                      </div>
                    </Field>
                  ))}
              </div>
            </Section>
          ))}
          {!sent && form.adsets.length < 6 && (
            <div>
              <Button type="button" variant="outline" onClick={() => set({ adsets: [...form.adsets, newAdset()] })}>
                <Plus aria-hidden="true" />
                {t('Add ad set')}
              </Button>
            </div>
          )}

          <div>
            <h2 className="flxpt-head">{t('Ads (text variants)')}</h2>
            <p className="flxpt-muted">{t('Each variant runs in every ad set, so Meta can find the text that works best.')}</p>
          </div>
          {form.ads.map((a, i) => (
            <Section key={i} icon={Type} title={t('Ad') + ' ' + (i + 1)} actions={!sent && <RemoveButton name={t('Ad') + ' ' + (i + 1)} onClick={() => set({ ads: form.ads.filter((_, j) => j !== i) })} />}>
              <div className="flxads-variant">
                <div className="flxpt-fields">
                  <Field label={t('Variant name')} className="is-wide">
                    <Input maxLength={80} value={a.name} onChange={(e) => setAd(i, { name: e.currentTarget.value })} />
                  </Field>
                  <Field label={t('Primary text')} className="is-wide">
                    <Textarea rows={3} maxLength={2000} value={a.text} onChange={(e) => setAd(i, { text: e.currentTarget.value })} />
                  </Field>
                  <Field label={t('Headline')}>
                    <Input maxLength={100} value={a.headline} onChange={(e) => setAd(i, { headline: e.currentTarget.value })} />
                  </Field>
                  <Field label={t('Description')}>
                    <Input maxLength={120} value={a.description} onChange={(e) => setAd(i, { description: e.currentTarget.value })} />
                  </Field>
                  <Field label={t('Button')}>
                    <SelectField value={a.cta} disabled={sent} onValueChange={(cta) => setAd(i, { cta })}>
                      {s.ctas.map((o) => (
                        <SelectOption key={o.key} value={o.key}>
                          {o.label}
                        </SelectOption>
                      ))}
                    </SelectField>
                  </Field>
                  <Field label={t('Image address (optional)')}>
                    <Input type="url" placeholder="https://…/image.jpg" value={a.image} onChange={(e) => setAd(i, { image: e.currentTarget.value })} />
                  </Field>
                </div>
                <Preview ad={a} host={hostOf(s.siteUrl)} cta={s.ctas.find((c) => c.key === a.cta)?.label ?? ''} />
              </div>
            </Section>
          ))}
          {!sent && form.ads.length < 6 && (
            <div>
              <Button type="button" variant="outline" onClick={() => set({ ads: [...form.ads, newAd()] })}>
                <Plus aria-hidden="true" />
                {t('Add variant')}
              </Button>
            </div>
          )}
          {!sent && (
            <SaveBar label={t('Save draft')} busyLabel={t('Saving…')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')} resetLabel={t('Undo')} onReset={() => setForm(base)}>
              <Button type="button" variant="ghost" onClick={() => go('studio')}>
                {t('Cancel')}
              </Button>
            </SaveBar>
          )}
        </fieldset>
      </form>

      {!sent && d && ctx.canManage && (
        <Section icon={Send} title={t('Send to Meta')}>
          {s.missing.length > 0 ? (
            <p>{t('Missing: %s.', s.missing.join(', '))}</p>
          ) : (
            <>
              <p className="flxpt-muted">{t('Save your edits first. Ads open the page with UTM tags, so donations show up in the report and under Campaigns.')}</p>
              <div>
                <Button
                  type="button"
                  disabled={send.isPending}
                  onClick={() =>
                    ask({
                      text: t('A paused campaign with %1$d ad sets and %2$d ads is created in Meta. Nothing is shown or spent until you turn it on under Campaigns.', form.adsets.length, form.adsets.length * form.ads.length),
                      ok: t('Create paused'),
                      run: () => send.mutate({ input: { id: d.id } }),
                    })
                  }
                >
                  <Send aria-hidden="true" />
                  {t('Create in Meta (paused)')}
                </Button>
              </div>
            </>
          )}
        </Section>
      )}
    </>
  );
}

function RemoveButton({ name, onClick }: { name: string; onClick: () => void }) {
  const { t } = useEnv();
  return (
    <Button type="button" variant="ghost" size="icon-sm" title={t('Remove')} aria-label={t('Remove') + ' · ' + name} onClick={onClick}>
      <Trash2 aria-hidden="true" />
    </Button>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** Live preview of one ad, laid out as the network shows it: text, image, headline and button. */
function Preview({ ad, host, cta }: { ad: AdForm; host: string; cta: string }) {
  const image = /^https?:\/\//i.test(ad.image) ? 'url("' + ad.image.replace(/["\\]/g, '') + '")' : undefined;
  return (
    <div className="flxads-pv" aria-hidden="true">
      <p>{ad.text}</p>
      <div className="flxads-pv__img" style={image ? { backgroundImage: image } : undefined} />
      <div className="flxads-pv__foot">
        <div className="flxpt-cell">
          <small>{host}</small>
          <strong>{ad.headline}</strong>
          <span className="flxpt-muted">{ad.description}</span>
        </div>
        <span>{cta}</span>
      </div>
    </div>
  );
}
