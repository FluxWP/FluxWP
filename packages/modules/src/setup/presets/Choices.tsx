// What the preview asks before it is applied: where the pages of the preset go, and whether the empty organisation
// details are filled with the ones this site already has. Every answer only changes the preview.
import { useRef } from 'react';
import type { FlxSetupPresetPageMode, FlxSetupPresetPreviewQuery } from '@fluxwp/graphql/types';
import { Check } from '@fluxwp/ui';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, SelectField, SelectOption } from '@fluxwp/ui/reui';
import type { Translate } from '../i18n';

type Preview = FlxSetupPresetPreviewQuery['flxSetupPresetPreview'];
type Page = Preview['pages'][number];
export type PageChoice = { mode: FlxSetupPresetPageMode; pageId: number };
export type PageChoices = Readonly<Record<string, PageChoice>>;

const needsPage = (mode: FlxSetupPresetPageMode) => mode === 'APPEND' || mode === 'REPLACE';

interface Props {
  preview: Preview;
  choices: PageChoices;
  onPage: (key: string, choice: PageChoice) => void;
  siteData: boolean;
  onSiteData: (on: boolean) => void;
  busy: boolean;
  t: Translate;
}

export function PresetChoices({ preview: p, choices, onPage, siteData, onSiteData, busy, t }: Props) {
  // What the server proposed first: "update" is only offered for a page the preset made.
  const first = useRef(new Map<string, FlxSetupPresetPageMode>());
  for (const x of p.pages) if (!first.current.has(x.key)) first.current.set(x.key, x.mode);
  return (
    <>
      {p.pages.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('Where the pages go')}</CardTitle>
            <CardDescription>{t('Pages your site already has are suggested by their use, name and address. Your own pages do not change unless you choose so here.')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flxkp-places">
              {p.pages.map((x) => (
                <PagePlace key={x.key} page={x} choice={choices[x.key] ?? { mode: x.mode, pageId: x.pageId }} first={first.current.get(x.key) ?? x.mode} site={p.sitePages} onChange={(c) => onPage(x.key, c)} busy={busy} t={t} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {p.details.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('Details of your organisation')}</CardTitle>
            <CardDescription>{t('These were found on your site and the organisation profile is still empty there. Nothing is written before you apply.')}</CardDescription>
          </CardHeader>
          <CardContent className="flxkp-stack">
            <Check switch checked={siteData} disabled={busy} onChange={onSiteData}>
              {t('Use the details of my site')}
            </Check>
            <dl className="flxkp-details" data-off={siteData ? undefined : ''}>
              {p.details.map((d) => (
                <div key={d.label + d.source}>
                  <dt>{d.label}</dt>
                  <dd>
                    {d.value} <small>{d.source}</small>
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      )}
    </>
  );
}

interface PlaceProps {
  page: Page;
  choice: PageChoice;
  first: FlxSetupPresetPageMode;
  site: Preview['sitePages'];
  onChange: (c: PageChoice) => void;
  busy: boolean;
  t: Translate;
}

function PagePlace({ page: x, choice: c, first, site, onChange, busy, t }: PlaceProps) {
  const pick = (mode: FlxSetupPresetPageMode) => onChange({ mode, pageId: mode === 'NEW' ? 0 : c.pageId || x.pageId || (needsPage(mode) ? (site[0]?.id ?? 0) : 0) });
  return (
    <li>
      <div className="flxkp-places__what">
        <strong>{x.title}</strong>
        {x.purpose && <Badge variant="outline">{x.purpose}</Badge>}
      </div>
      <div className="flxkp-places__how">
        <SelectField size="sm" aria-label={t('What to do with %s', x.title)} value={c.mode} disabled={busy} onValueChange={(v) => pick(v as FlxSetupPresetPageMode)}>
          {first === 'UPDATE' && <SelectOption value="UPDATE">{t('Bring it up to date')}</SelectOption>}
          <SelectOption value="NEW">{t('Make a new page')}</SelectOption>
          {site.length > 0 && <SelectOption value="APPEND">{t('Add below a page of mine')}</SelectOption>}
          {site.length > 0 && <SelectOption value="REPLACE">{t('Replace a page of mine')}</SelectOption>}
          <SelectOption value="SKIP">{x.page || c.pageId ? t('Keep my page') : t('Leave it out')}</SelectOption>
        </SelectField>
        {needsPage(c.mode) && (
          <SelectField size="sm" aria-label={t('Page of my site for %s', x.title)} value={c.pageId || ''} disabled={busy} onValueChange={(v) => onChange({ mode: c.mode, pageId: Number(v) })}>
            {site.map((s) => (
              <SelectOption key={s.id} value={s.id}>
                {s.title + ' · ' + s.path}
              </SelectOption>
            ))}
          </SelectField>
        )}
        {x.page && x.reason && c.pageId === x.pageId && c.mode !== 'NEW' && <span className="flxkp-muted">{needsPage(c.mode) ? x.reason : x.page + ' · ' + x.reason}</span>}
        {c.mode === 'REPLACE' && <span className="flxkp-muted">{t('The old content stays in the revisions of the page.')}</span>}
      </div>
    </li>
  );
}
