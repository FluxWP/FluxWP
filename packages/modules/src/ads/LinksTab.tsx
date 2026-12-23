import { useState } from 'react';
import { Copy, Link } from 'lucide-react';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAdsLinkBuilder } from '@fluxwp/graphql/operations';
import { Loading } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Section } from '../parts';
import { Failed, useEnv } from './common';

const slug = (v: string) =>
  v
    .trim()
    .toLowerCase()
    .replace(/[çÇ]/g, 'c')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[ıİ]/g, 'i')
    .replace(/[öÖ]/g, 'o')
    .replace(/[şŞ]/g, 's')
    .replace(/[üÜ]/g, 'u')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

function tagged(url: string, v: { source: string; medium: string; campaign: string; content: string }): string {
  try {
    const u = new URL(url);
    for (const k of ['source', 'medium', 'campaign', 'content'] as const) {
      const s = slug(v[k]);
      if (s) u.searchParams.set('utm_' + k, s);
    }
    return u.toString();
  } catch {
    return '';
  }
}

/** Flux Ads › Ad link: a page address with the UTM tags of one ad. */
export function LinksTab() {
  const { t, notify } = useEnv();
  const q = useFlxQuery(FlxAdsLinkBuilder, {});
  const [v, setV] = useState({ url: '', source: 'facebook', medium: 'paid_social', campaign: '', content: '' });
  const set = (p: Partial<typeof v>) => setV((o) => ({ ...o, ...p }));
  if (q.isLoading) return <Loading />;
  const b = q.data?.flxAdsLinkBuilder;
  if (!b) return <Failed q={q} t={t} />;
  const out = tagged(v.url || b.homeUrl, v);
  const copy = () => void navigator.clipboard?.writeText(out).then(() => notify('ok', t('Copied')));
  const choice = (key: 'source' | 'medium', label: string, options: ReadonlyArray<{ key: string; label: string }>) => (
    <Field label={label}>
      <SelectField value={v[key]} onValueChange={(x) => set({ [key]: x })}>
        {options.map((o) => (
          <SelectOption key={o.key} value={o.key}>
            {o.label}
          </SelectOption>
        ))}
      </SelectField>
    </Field>
  );
  return (
    <Section
      icon={Link}
      title={t('Tag each ad with its own link')}
      description={t("Meta, Google and TikTok add their click ID by themselves. A UTM link also names the campaign and the ad, so the report can show \"which ad brought which donation\". Paste the link as the ad's website URL; use a different \"Ad\" value for each ad or video.")}
    >
      <div className="flxpt-fields">
        <Field label={t('Page')} className="is-wide">
          <Input type="url" list="flxads-pages" value={v.url || b.homeUrl} onChange={(e) => set({ url: e.currentTarget.value })} />
        </Field>
        <datalist id="flxads-pages">
          {b.pages.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        {choice('source', t('Platform'), b.sources)}
        {choice('medium', t('Type'), b.mediums)}
        <Field label={t('Campaign')}>
          <Input value={v.campaign} placeholder="fidan-kasim-2026" onChange={(e) => set({ campaign: e.currentTarget.value })} />
        </Field>
        <Field label={t('Ad')}>
          <Input value={v.content} placeholder="video-1" onChange={(e) => set({ content: e.currentTarget.value })} />
        </Field>
      </div>
      <div className="flxads-out">
        <code>{out}</code>
        <Button type="button" disabled={!out} onClick={copy}>
          <Copy aria-hidden="true" />
          {t('Copy')}
        </Button>
      </div>
      <p className="flxpt-muted">{t("Meta tip: instead of one link per ad you can put this in the ad's URL parameters field: utm_source={{site_source_name}}&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}")}</p>
    </Section>
  );
}
