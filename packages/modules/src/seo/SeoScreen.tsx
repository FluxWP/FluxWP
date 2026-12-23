// Flux SEO. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write goes through the
// Flux SEO GraphQL operations (plugins/flx-seo/graphql/operations). It is the only admin page (no classic tabs):
// General (site name, titles, search engines, IndexNow, indexing, images), Organization and social,
// SEO check (content recommendations), Site audit (on-site + PageSpeed, agent readiness, recommendations
// with one-click fixes, report history) and Settings (PageSpeed key, agents, security headers, schedule, guide).
import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Chart } from '../deferred';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxSeoAuditRun, FlxSeoAuditScreen, FlxSeoContentCheck, FlxSeoFixApply, FlxSeoGuide, FlxSeoIndexNowSubmit, FlxSeoPsiKeySave, FlxSeoSettingsSave, FlxSeoSettingsScreen } from '@fluxwp/graphql/operations';
import type { FlxSeoAuditScreenQuery, FlxSeoGuideLang, FlxSeoPriority, FlxSeoSettingsFieldsFragment, FlxSeoSettingsScreenQuery, FlxSeoStrategy, FlxSettingsFlxseoInput } from '@fluxwp/graphql/types';
import { Check, Loading, Screen } from '@fluxwp/ui';
import {
  Alert, AlertDescription, Badge, Button, Card, CardContent, CardFooter, Input, Label, SelectField, SelectOption,
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea,
} from '@fluxwp/ui/reui';
import { ArrowUpRight, ChevronRight, CircleCheck, X } from 'lucide-react';
import { useHost } from '../host';
import { translator, type Translate } from './i18n';
import './seo.css';

type Tab = 'genel' | 'kurum' | 'kontrol' | 'denetim' | 'ayarlar';
type Notice = { kind: 'success' | 'error'; text: string };
type Settings = FlxSeoSettingsFieldsFragment;
type SettingsKey = keyof Settings;
type Setup = FlxSeoSettingsScreenQuery['flxSeoSetup'];
type AuditData = FlxSeoAuditScreenQuery;
type Finding = AuditData['flxSeoAudit']['findings'][number];
type HistoryEntry = NonNullable<AuditData['flxSeoAuditHistory']>['entries'][number];

const TABS: Tab[] = ['genel', 'kurum', 'kontrol', 'denetim', 'ayarlar'];
const PRIORITIES: FlxSeoPriority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo', 'agentic', 'security'];

const isTab = (v: string | undefined): v is Tab => TABS.includes(v as Tab);

export function SeoScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Seo />
    </FlxGraphQLProvider>
  );
}

function Seo() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  const [tab, setTab] = useState<Tab>(isTab(host.startPage) ? host.startPage : 'genel');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dirty, setDirty] = useState(false);

  const labels: Record<Tab, string> = {
    genel: t('General'),
    kurum: t('Organization and social'),
    kontrol: t('SEO check'),
    denetim: t('Site audit'),
    ayarlar: t('Settings'),
  };
  const go = (next: Tab) => {
    setTab(next);
    setNotice(null);
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.get('page') === 'flxseo') {
        if (next === 'genel') u.searchParams.delete('tab');
        else u.searchParams.set('tab', next);
        window.history.replaceState(null, '', u.toString());
      }
    } catch {
      /* the address bar is only a convenience */
    }
  };

  return (
    <Screen className="flxseo-app flx-reui" icon={host.appIcon} title={t('SEO')} subtitle={t('Meta tags, schema, sitemap and SEO audit')} tabs={TABS.map((k) => ({ id: k, label: labels[k] }))} tab={tab} onTab={go}>
      {notice && (
        <Alert className="flxseo-notice" variant={notice.kind === 'error' ? 'destructive' : 'success'} role={notice.kind === 'error' ? 'alert' : 'status'}>
          <AlertDescription>{notice.text}</AlertDescription>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Close')} onClick={() => setNotice(null)}>
            <X aria-hidden="true" />
          </Button>
        </Alert>
      )}
      {tab === 'kontrol' ? <ContentCheck t={t} /> : tab === 'denetim' ? <Audit t={t} onNotice={setNotice} /> : <SettingsTabs tab={tab} t={t} onNotice={setNotice} dirty={dirty} setDirty={setDirty} />}
    </Screen>
  );
}

/* ---------------------------------------------------------------------------------------------------------
 * Shared bits
 * ------------------------------------------------------------------------------------------------------- */

/** Badge of an audit priority; its bar and edge take the same tone in seo.css. */
const PRIORITY = { CRITICAL: 'destructive-light', HIGH: 'warning-light', MEDIUM: 'info-light', LOW: 'secondary' } as const satisfies Record<FlxSeoPriority, string>;

const errText = (e: unknown, t: Translate) => (e instanceof Error && e.message ? e.message : t('The action could not be completed.'));

/* ---------------------------------------------------------------------------------------------------------
 * General, Organization and Settings tabs: the `flxseo` option
 * ------------------------------------------------------------------------------------------------------- */

const s = (v: unknown): string => (typeof v === 'string' ? v : '');
const b = (v: unknown): boolean => v === true;

function SettingsTabs({ tab, t, onNotice, dirty, setDirty }: { tab: Tab; t: Translate; onNotice: (n: Notice | null) => void; dirty: boolean; setDirty: (d: boolean) => void }) {
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxSeoSettingsScreen, {});
  const [draft, setDraft] = useState<Settings | null>(() => q.data?.flxSettings.flxseo ?? null);
  const [psiKey, setPsiKey] = useState('');
  const [psiClear, setPsiClear] = useState(false);

  useEffect(() => {
    if (q.data?.flxSettings.flxseo && !dirty) setDraft(q.data.flxSettings.flxseo);
  }, [q.data, dirty]);

  const key = flxQueryKey(scope, FlxSeoSettingsScreen, {});
  const told = (text: string) => {
    onNotice({ kind: 'success', text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  const fail = (text: string) => {
    onNotice({ kind: 'error', text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const save = useFlxMutation(FlxSeoSettingsSave, {
    onSuccess: (r) => {
      const p = r.flxSettingsUpdate;
      if (!p) return fail(t('The action could not be completed.'));
      if (p.errors.length) return fail(p.errors.map((e) => e.message).join(' '));
      const next = p.settings?.flxseo;
      if (next) {
        qc.setQueryData<FlxSeoSettingsScreenQuery>(key, (old) => old && { ...old, flxSettings: { ...old.flxSettings, flxseo: next } });
        setDraft(next);
      }
      setDirty(false);
      void qc.invalidateQueries({ queryKey: key });
      told(t('Saved.'));
    },
    onError: (e) => fail(errText(e, t)),
  });
  const psi = useFlxMutation(FlxSeoPsiKeySave, {
    onSuccess: (r) => {
      const p = r.flxSeoPsiKeySave;
      if (!p || p.errors.length) return fail(p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.'));
      setPsiKey('');
      setPsiClear(false);
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => fail(errText(e, t)),
  });
  const indexnow = useFlxMutation(FlxSeoIndexNowSubmit, {
    onSuccess: (r) => {
      const p = r.flxSeoIndexNowSubmit;
      if (!p || p.errors.length) return fail(p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.'));
      if (p.setup) qc.setQueryData<FlxSeoSettingsScreenQuery>(key, (old) => old && { ...old, flxSeoSetup: p.setup as Setup });
      told(t('%s addresses sent to IndexNow.', p.submitted ?? 0));
    },
    onError: (e) => fail(errText(e, t)),
  });

  if (q.isLoading || (!draft && !q.isError)) return <Loading />;
  const server = q.data?.flxSettings.flxseo;
  if (q.isError || !q.data || !draft || !server) return <Alert variant="destructive"><AlertDescription>{q.error?.message || t('The action could not be completed.')}</AlertDescription></Alert>;

  const setup = q.data.flxSeoSetup;
  const set = <K extends SettingsKey>(k: K, v: Settings[K]) => {
    setDraft((o) => o && { ...o, [k]: v });
    setDirty(true);
  };
  const text = (k: SettingsKey) => s(draft[k]);
  const on = (k: SettingsKey) => b(draft[k]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const changed: Record<string, unknown> = {};
    for (const k of Object.keys(draft) as SettingsKey[]) {
      if (draft[k] === server[k]) continue;
      changed[k] = draft[k];
    }
    if (Object.keys(changed).length) save.mutate({ flxseo: changed as FlxSettingsFlxseoInput });
    else if (!psiKey && !psiClear) told(t('Nothing to save.'));
    if (tab === 'ayarlar' && (psiKey.trim() || psiClear)) psi.mutate({ input: { key: psiKey.trim(), clear: psiClear } });
  };
  const busy = save.isPending || psi.isPending;
  const verifyPaste = (k: SettingsKey, raw: string) => {
    // A pasted <meta> tag becomes its content value (the kit strips tags, so it is done here first).
    const m = /content=["']([^"']+)["']/.exec(raw);
    set(k, (m ? m[1] : raw) as Settings[typeof k]);
  };

  const saveFooter = (
    <CardFooter>
      <Button type="submit" size="lg" disabled={busy}>
        {t('Save Changes')}
      </Button>
    </CardFooter>
  );

  return (
    <form onSubmit={submit}>
      {tab === 'genel' && (
        <Card className="flxseo-form">
          {setup.otherPlugin && (
            <Alert variant="warning" role="note">
              <AlertDescription>{t("Another SEO plugin is active. To avoid conflicts this plugin's meta and schema output is off; favicon, SEO check and AI tools keep working.")}</AlertDescription>
            </Alert>
          )}
          {!setup.aiReady && (
            <Alert variant="info" role="note">
              <AlertDescription>{t("Flux SEO's AI (MCP) tools run through the shared MCP server. The server, keys and settings are in Flux AI & MCP › MCP; install and activate Flux AI 0.7.0 or later.")}</AlertDescription>
            </Alert>
          )}
          <CardContent className="flxseo-fields">
            <div className="flxseo-row">
              <div className="flxseo-caption">{t('SEO output')}</div>
              <div className="flxseo-field">
                <Check checked={on('enabled')} onChange={(v) => set('enabled', v)}>
                  {t('Add meta tags, Open Graph and schema')}
                </Check>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-sn">{t('Site name shown in Google')}</Label>
              </div>
              <div className="flxseo-field">
                <Input id="ys-sn" type="text" className="flxseo-regular" value={text('siteName')} placeholder={setup.blogName} onChange={(e) => set('siteName', e.currentTarget.value)} />
                <p className="flxseo-help">
                  {t('Search results show this name instead of the domain (WebSite schema). Pick a short, well-known name. A change shows in Google after it crawls again.')} {t('Alternative:')}{' '}
                  <Input type="text" className="flxseo-regular" aria-label={t('Alternative name')} value={text('altName')} onChange={(e) => set('altName', e.currentTarget.value)} />
                </p>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-sep">{t('Title separator')}</Label>
              </div>
              <div className="flxseo-field">
                <Input id="ys-sep" type="text" className="flxseo-small" value={text('sep')} onChange={(e) => set('sep', e.currentTarget.value)} />{' '}
                <span className="flxseo-help">{t('Example: %s', t('About') + ' ' + text('sep') + ' ' + text('altName'))}</span>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-ht">{t('Home page title')}</Label>
              </div>
              <div className="flxseo-field">
                <Input id="ys-ht" type="text" className="flxseo-large" maxLength={70} value={text('homeTitle')} placeholder={setup.homeTitle} onChange={(e) => set('homeTitle', e.currentTarget.value)} />
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-hd">{t('Home page description')}</Label>
              </div>
              <div className="flxseo-field">
                <Textarea id="ys-hd" className="flxseo-large" rows={3} maxLength={320} value={text('homeDesc')} placeholder={setup.homeDesc} onChange={(e) => set('homeDesc', e.currentTarget.value)} />
                <p className="flxseo-help">{t('150–160 characters is ideal. When empty, the site tagline is used.')}</p>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-og">{t('Default share image')}</Label>
              </div>
              <div className="flxseo-field">
                <Input id="ys-og" type="text" className="flxseo-large flxseo-code" value={text('ogImage')} placeholder={setup.imageDefault} onChange={(e) => set('ogImage', e.currentTarget.value)} />
                <p className="flxseo-help">{t("Used on pages without a featured image. 1200×630 JPG/PNG. When empty, the plugin's image.")}</p>
              </div>
            </div>
            <div className="flxseo-row" id="search-engines">
              <div className="flxseo-caption">{t('Search engines')}</div>
              <div className="flxseo-field">
                <p className="flxseo-help">
                  {t(
                    "Search engines other than Google (Bing, Yandex, DuckDuckGo, Yahoo, Ecosia) crawl a site quickly only once it is introduced to them. Add the site in each one's webmaster panel, paste the verification code below and submit the sitemap URL.",
                  )}
                </p>
                <p>
                  <Label htmlFor="flxseo-sitemap-url">
                    <strong>{t('Sitemap URL')}</strong>
                  </Label>
                  <Input id="flxseo-sitemap-url" type="text" className="flxseo-regular flxseo-code" readOnly value={setup.sitemapUrl} onClick={(e) => e.currentTarget.select()} />{' '}
                  <span className="flxseo-help">{t('Also listed in robots.txt; add this URL in Search Console, Bing and Yandex.')}</span>
                </p>
                <Table className="flxseo-engines" aria-label={t('Search engines')}>
                  <TableBody>
                    {setup.engines.map((e) => {
                      const f = e.field as SettingsKey;
                      return (
                        <TableRow key={e.key}>
                          <TableCell>
                            <Label htmlFor={'flxseo-' + e.key}>
                              <strong>{e.name}</strong>
                            </Label>
                            <a href={e.url} target="_blank" rel="noopener noreferrer">
                              {e.link} <ArrowUpRight className="flxseo-icon" size={14} aria-hidden="true" />
                            </a>
                          </TableCell>
                          <TableCell>
                            <Input id={'flxseo-' + e.key} type="text" className="flxseo-regular flxseo-code" value={text(f)} placeholder={e.placeholder} onChange={(ev) => verifyPaste(f, ev.currentTarget.value)} />
                            {text(f) ? <CircleCheck className="flxseo-icon flxseo-verified" size={17} role="img" aria-label={t('Verification tag is on the site')} /> : null}
                            {e.key === 'verify_google' && setup.sitekit ? (
                              <p>
                                <CircleCheck className="flxseo-icon flxseo-verified" size={16} aria-hidden="true" />{' '}
                                {t('Connected with Google Site Kit; Search Console verification and the sitemap are handled there. You can leave this empty.')}
                              </p>
                            ) : null}
                            <p className="flxseo-help">{e.help}</p>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
            <div className="flxseo-row" id="indexnow">
              <div className="flxseo-caption">IndexNow</div>
              <div className="flxseo-field">
                <p>
                  <Check checked={on('indexnow')} onChange={(v) => set('indexnow', v)}>
                    {t('Instantly notify Bing, Yandex, DuckDuckGo (via Bing), Seznam and Naver about published and updated pages')}
                  </Check>
                </p>
                <p className="flxseo-help">
                  {t('Key file:')}{' '}
                  <a href={setup.indexnowUrl} target="_blank" rel="noopener noreferrer">
                    {setup.indexnowKey}.txt
                  </a>
                  . {t('When on, the whole site is submitted once automatically. Google does not use IndexNow; add your sitemap in Search Console for Google.')}
                  {!setup.sitePublic && (
                    <>
                      <br />
                      <strong>{t('The site is hidden from search engines (Settings › Reading); IndexNow sends nothing.')}</strong>
                    </>
                  )}
                  {setup.indexnowLast && (
                    <>
                      <br />
                      {t('Last bulk submission:')} {setup.indexnowLast}
                    </>
                  )}
                </p>
                <p>
                  <Button type="button" variant="outline" size="lg" disabled={indexnow.isPending} onClick={() => indexnow.mutate({ input: {} })}>
                    {t('Submit the whole site now')}
                  </Button>
                </p>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">{t('Indexing')}</div>
              <div className="flxseo-field">
                <p>
                  <Check checked={on('noindexShop')} onChange={(v) => set('noindexShop', v)}>
                    {t('Keep cart, checkout and My Account pages out of the index')}
                  </Check>
                </p>
                <p>
                  <Check checked={on('noindexSearch')} onChange={(v) => set('noindexSearch', v)}>
                    {t('Keep on-site search results out of the index')}
                  </Check>
                </p>
                <p>
                  <Check checked={on('noindexAuthor')} onChange={(v) => set('noindexAuthor', v)}>
                    {t('Turn off author pages (redirect to the home page, remove from the sitemap)')}
                  </Check>
                </p>
                <p>
                  <Check checked={on('noindexTags')} onChange={(v) => set('noindexTags', v)}>
                    {t('Keep tag pages out of the index (also removed from the sitemap; categories stay open)')}
                  </Check>
                </p>
                <p className="flxseo-help">{t('RSS feeds are always served with a "noindex" header; they should not show up as pages in Google.')}</p>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">{t('Images')}</div>
              <div className="flxseo-field">
                <Check checked={on('autoAlt')} onChange={(v) => set('autoAlt', v)}>
                  {t('Give images with empty alt text the media library alt text, or else the file name')}
                </Check>
              </div>
            </div>
          </CardContent>
          {saveFooter}
        </Card>
      )}

      {tab === 'kurum' && (
        <Card className="flxseo-form">
          <CardContent className="flxseo-fields">
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-on">{t('Organization name')}</Label>
              </div>
              <div className="flxseo-field">
                <Input id="ys-on" type="text" className="flxseo-large" value={text('orgName')} onChange={(e) => set('orgName', e.currentTarget.value)} />
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-ot">{t('Organization type')}</Label>
              </div>
              <div className="flxseo-field">
                <SelectField id="ys-ot" value={draft.orgType ?? 'ORGANIZATION'} onValueChange={(next) => set('orgType', next as Settings['orgType'])}>
                  <SelectOption value="NGO">{t('Association / NGO')}</SelectOption>
                  <SelectOption value="ORGANIZATION">{t('Organization (Organization)')}</SelectOption>
                </SelectField>{' '}
                <Label htmlFor="ys-founded">{t('Founded')}</Label>
                <Input id="ys-founded" type="text" className="flxseo-small" value={text('founding')} onChange={(e) => set('founding', e.currentTarget.value)} />
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-lg">{t('Logo (square)')}</Label>
              </div>
              <div className="flxseo-field">
                <Input id="ys-lg" type="text" className="flxseo-large flxseo-code" value={text('logo')} placeholder={setup.logoDefault} onChange={(e) => set('logo', e.currentTarget.value)} />
                <p className="flxseo-help">{t('For the Google knowledge panel. At least 112×112 PNG. When empty, the Flux SEO icon.')}</p>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">{t('Address')}</div>
              <div className="flxseo-field">
                <Input type="text" className="flxseo-regular" placeholder={t('Street, number')} aria-label={t('Street, number')} value={text('street')} onChange={(e) => set('street', e.currentTarget.value)} />{' '}
                <Input type="text" className="flxseo-regular" placeholder={t('District, city')} aria-label={t('District, city')} value={text('locality')} onChange={(e) => set('locality', e.currentTarget.value)} />{' '}
                <Input type="text" className="flxseo-small" placeholder={t('Postal code')} aria-label={t('Postal code')} value={text('postal')} onChange={(e) => set('postal', e.currentTarget.value)} />{' '}
                <Input type="text" className="flxseo-small" maxLength={2} placeholder="TR" aria-label={t('Country code')} value={text('country')} onChange={(e) => set('country', e.currentTarget.value)} />
                <p className="flxseo-help">{t('Country is a two-letter code (TR, US, DE). Empty fields are filled from the organization profile (Flux Setup) when it has an address or phone.')}</p>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">{t('Contact')}</div>
              <div className="flxseo-field">
                <Input type="text" className="flxseo-regular" placeholder="+90 ..." aria-label={t('Phone')} value={text('phone')} onChange={(e) => set('phone', e.currentTarget.value)} />{' '}
                <Input type="text" className="flxseo-regular" placeholder={t('email')} aria-label={t('Email')} value={text('email')} onChange={(e) => set('email', e.currentTarget.value)} />
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-sa">{t('Social media profiles')}</Label>
              </div>
              <div className="flxseo-field">
                <Textarea
                  id="ys-sa"
                  className="flxseo-large flxseo-code"
                  rows={5}
                  placeholder={'https://www.instagram.com/...\nhttps://www.youtube.com/@...'}
                  value={text('sameAs')}
                  onChange={(e) => set('sameAs', e.currentTarget.value)}
                />
                <p className="flxseo-help">{t('One address per line. Google matches the organization to these profiles.')}</p>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-tw">{t('X (Twitter) username')}</Label>
              </div>
              <div className="flxseo-field">
                <Input id="ys-tw" type="text" className="flxseo-regular" placeholder={t('@username')} value={text('twitter')} onChange={(e) => set('twitter', e.currentTarget.value)} />
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-ka">{t('Areas of expertise')}</Label>
              </div>
              <div className="flxseo-field">
                <Textarea id="ys-ka" className="flxseo-large" rows={4} placeholder={t('One topic per line')} value={text('knowsAbout')} onChange={(e) => set('knowsAbout', e.currentTarget.value)} />
                <p className="flxseo-help">{t('Topics the organization is an expert in (schema knowsAbout). Search engines and AI assistants match the organization to these topics. Left out when empty.')}</p>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-as">{t('Area served')}</Label>
              </div>
              <div className="flxseo-field">
                <Input id="ys-as" type="text" className="flxseo-regular" placeholder={t('e.g. United States')} value={text('areaServed')} onChange={(e) => set('areaServed', e.currentTarget.value)} />
                <p className="flxseo-help">{t('Country served (schema areaServed). Left out when empty.')}</p>
              </div>
            </div>
            <div className="flxseo-row">
              <div className="flxseo-caption">
                <Label htmlFor="ys-dl">{t('Donation call to action')}</Label>
              </div>
              <div className="flxseo-field">
                <Input id="ys-dl" type="text" className="flxseo-regular" placeholder={t('e.g. Donate')} value={text('donateLabel')} onChange={(e) => set('donateLabel', e.currentTarget.value)} />{' '}
                <Input
                  type="text"
                  className="flxseo-regular flxseo-code"
                  placeholder={setup.homeUrl + '…/'}
                  aria-label={t('Donation page address')}
                  value={text('donateUrl')}
                  onChange={(e) => set('donateUrl', e.currentTarget.value)}
                />
                <p className="flxseo-help">{t('For organizations that accept donations (schema DonateAction). Left out when the label is empty; when the URL is empty the donation page is found automatically.')}</p>
              </div>
            </div>
          </CardContent>
          {saveFooter}
        </Card>
      )}

      {tab === 'ayarlar' && (
        <div className="flxseo-au" id="flxseo-au">
          <section className="au-grid2">
            <Card className="au-card au-settings" data-freq={(draft.auditFreq ?? 'DAILY').toLowerCase()}>
              <h2>{t('Site audit and agent readiness')}</h2>
              <p>
                <Label htmlFor="au-key">
                  <strong>{t('PageSpeed Insights API key')}</strong>
                </Label>
                <Input
                  type="password"
                  id="au-key"
                  className="flxseo-regular flxseo-code"
                  autoComplete="off"
                  value={psiKey}
                  placeholder={setup.psiKeySaved ? t('Saved (type to replace)') : 'AIza…'}
                  onChange={(e) => {
                    setPsiKey(e.currentTarget.value);
                    setDirty(true);
                  }}
                />
                {setup.psiKeySaved ? (
                  <Check
                    checked={psiClear}
                    onChange={(v) => {
                      setPsiClear(v);
                      setDirty(true);
                    }}
                  >
                    {t('Delete key')}
                  </Check>
                ) : null}
                <span className="flxseo-help">
                  {t('Optional but recommended: the keyless quota is shared and runs out quickly. In Google Cloud Console › APIs, enable "PageSpeed Insights API" and create a free key.')}
                </span>
              </p>
              <fieldset>
                <legend>
                  <strong>{t('Agentic browsing')}</strong>
                </legend>
                <Check checked={on('llms')} onChange={(v) => set('llms', v)}>
                  {t('Generate /llms.txt (site name, description, menu pages, recent content)')}
                </Check>
                <Label htmlFor="au-intro" className="au-sub">
                  {t('llms.txt intro text (optional)')}
                </Label>
                <Textarea
                  id="au-intro"
                  rows={3}
                  className="flxseo-large"
                  placeholder={t('E.g. who your organization is, what it does, which pages agents should read first.')}
                  value={text('llmsIntro')}
                  onChange={(e) => set('llmsIntro', e.currentTarget.value)}
                />
                <Check
                  checked={on('webmcp')}
                  onChange={(v) => set('webmcp', v)}
                >
                  {t('WebMCP: register site tools for browser agents (search, read page as Markdown, site overview) and mark the search form as a tool')}
                </Check>
                <Check checked={on('markdown')} onChange={(v) => set('markdown', v)}>
                  {t('Serve Markdown when an agent asks for it (Accept: text/markdown)')}
                </Check>
                <Check checked={on('contentSignal')} onChange={(v) => set('contentSignal', v)}>
                  {t('Declare Content-Signal in robots.txt')}
                </Check>
                <div className="au-cs">
                  {(
                    [
                      ['csSearch', t('Search (search)')],
                      ['csAiInput', t('AI answers (ai-input)')],
                      ['csAiTrain', t('AI training (ai-train)')],
                    ] as [SettingsKey, string][]
                  ).map(([k, l]) => (
                    <div key={k}>
                      <Label htmlFor={'au-' + k}>{l}</Label>
                      <SelectField id={'au-' + k} value={text(k)} onValueChange={(next) => set(k, next as Settings[typeof k])}>
                        <SelectOption value="yes">{t('Allowed')}</SelectOption>
                        <SelectOption value="no">{t('Not allowed')}</SelectOption>
                        <SelectOption value="">{t('Not stated')}</SelectOption>
                      </SelectField>
                    </div>
                  ))}
                </div>
                <span className="flxseo-help">
                  {t(
                    'Content signals tell crawlers how your content may be used: in search results, as live input to AI answers, and for training AI models. They are a stated preference; crawlers are not forced to follow them.',
                  )}
                </span>
              </fieldset>
              <fieldset>
                <legend>
                  <strong>{t('Security headers')}</strong>
                </legend>
                <Check checked={on('hdrFrame')} onChange={(v) => set('hdrFrame', v)}>
                  {t("Clickjacking protection (X-Frame-Options: SAMEORIGIN, frame-ancestors 'self')")}
                </Check>
                <Check checked={on('hdrCoop')} onChange={(v) => set('hdrCoop', v)}>
                  {t('Origin isolation (Cross-Origin-Opener-Policy: same-origin-allow-popups)')}
                </Check>
                <Check checked={on('hdrCsp')} onChange={(v) => set('hdrCsp', v)}>
                  {t("Basic CSP (object-src 'none'; base-uri 'self'; upgrade-insecure-requests)")}
                </Check>
                <Check checked={on('hstsSub')} onChange={(v) => set('hstsSub', v)}>
                  {t('HSTS covers subdomains (includeSubDomains)')}
                </Check>
                <Check checked={on('hstsPreload')} onChange={(v) => set('hstsPreload', v)}>
                  {t('HSTS preload (takes months to undo; every subdomain must be HTTPS)')}
                </Check>
                <Check checked={on('hdrPerm')} onChange={(v) => set('hdrPerm', v)}>
                  {t('Permissions-Policy: camera, microphone and location off')}
                </Check>
              </fieldset>
              <fieldset>
                <legend>
                  <strong>{t('Hardening')}</strong>
                </legend>
                <Check checked={on('hideUsers')} onChange={(v) => set('hideUsers', v)}>
                  {t('Hide user names from visitors (REST user list, ?author=N, user sitemap)')}
                </Check>
                <Check checked={on('hideVersions')} onChange={(v) => set('hideVersions', v)}>
                  {t('Hide version traces (X-Powered-By, generator tag, readme.html)')}
                </Check>
                <Check checked={on('noXmlrpc')} onChange={(v) => set('noXmlrpc', v)}>
                  {t('Turn off XML-RPC (keep on if you use Jetpack or an old mobile app)')}
                </Check>
              </fieldset>
              <fieldset>
                <legend>
                  <strong>{t('Automatic audit')}</strong>
                </legend>
                <div className="au-sched">
                  <div>
                    <Label htmlFor="au-freq">{t('Frequency')}</Label>
                    <SelectField id="au-freq" value={draft.auditFreq ?? 'DAILY'} onValueChange={(next) => set('auditFreq', next as Settings['auditFreq'])}>
                      <SelectOption value="DAILY">{t('Daily')}</SelectOption>
                      <SelectOption value="WEEKLY">{t('Weekly')}</SelectOption>
                      <SelectOption value="OFF">{t('Off')}</SelectOption>
                    </SelectField>
                  </div>
                  <div className="au-day">
                    <Label htmlFor="au-day">{t('Day')}</Label>
                    <SelectField id="au-day" value={text('auditDay') || '1'} onValueChange={(next) => set('auditDay', next)}>
                      {[t('Monday'), t('Tuesday'), t('Wednesday'), t('Thursday'), t('Friday'), t('Saturday'), t('Sunday')].map((d, i) => (
                        <SelectOption key={d} value={String(i + 1)}>
                          {d}
                        </SelectOption>
                      ))}
                    </SelectField>
                  </div>
                  <div>
                    <Label htmlFor="au-hour">{t('Time')}</Label>
                    <SelectField id="au-hour" value={text('auditHour') || '3'} onValueChange={(next) => set('auditHour', next)}>
                      {Array.from({ length: 24 }, (_, h) => (
                        <SelectOption key={h} value={String(h)}>
                          {String(h).padStart(2, '0') + ':00'}
                        </SelectOption>
                      ))}
                    </SelectField>
                  </div>
                </div>
                <span className="flxseo-help">
                  {t('Runs in the background and saves the result to Report history. The time uses the site time zone; if the site gets no visit at that time, it starts on the next request.')}
                </span>
                <Check checked={on('auditPsi')} onChange={(v) => set('auditPsi', v)}>
                  {t('Also run PageSpeed Insights (mobile + desktop; needs the API key)')}
                </Check>
                <Check checked={on('auditLive')} onChange={(v) => set('auditLive', v)}>
                  {t('Also run the live security check (the site checks itself from outside)')}
                </Check>
                <Check checked={on('auditMail')} onChange={(v) => set('auditMail', v)}>
                  {t('Send an email when a new critical or high priority recommendation appears')}
                </Check>
                <Label htmlFor="au-mail" className="au-sub">
                  {t('Email address (empty: site admin)')}
                </Label>
                <Input type="email" id="au-mail" className="flxseo-regular" value={text('auditMailTo')} placeholder={setup.adminEmail} onChange={(e) => set('auditMailTo', e.currentTarget.value)} />
              </fieldset>
              <Button type="submit" size="lg" disabled={busy}>
                {t('Save')}
              </Button>
            </Card>

            <Card className="au-card au-guide">
              <h2>{t('New site build guide')}</h2>
              <p>
                {t(
                  'Rules and a checklist for SEO, performance, accessibility, security and agent readiness when you build a new page, theme or preset. AI agents get the same guide with the MCP tool flxseo_site_build_guide, and Flux AI chat gets it as a tool.',
                )}
              </p>
              <p>
                <GuideButton lang="TR" label={t('Download Turkish (.md)')} t={t} onError={fail} /> <GuideButton lang="EN" label={t('Download English (.md)')} t={t} onError={fail} />
              </p>
              <ul className="au-toc">
                {setup.guideSections.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </Card>
          </section>
        </div>
      )}
    </form>
  );
}

/** The guide is a query, but it is only asked for when the person presses a download button. */
function GuideButton({ lang, label, t, onError }: { lang: FlxSeoGuideLang; label: string; t: Translate; onError: (text: string) => void }) {
  const { client } = useGraphQL();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const r = await client.request(FlxSeoGuide, { lang });
      const blob = new Blob([r.flxSeoGuide.markdown], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'flux-seo-site-build-guide-' + lang.toLowerCase() + '.md';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      onError(errText(e, t));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => void run()}>
      {label}
    </Button>
  );
}

/* ---------------------------------------------------------------------------------------------------------
 * SEO check: published content with recommendations
 * ------------------------------------------------------------------------------------------------------- */

/** A translated text with %1$s… placeholders filled by React nodes (bold numbers, emphasis). */
function rich(text: string, parts: ReactNode[]): ReactNode[] {
  return text.split(/(%\d\$s)/).map((p, i) => {
    const m = /^%(\d)\$s$/.exec(p);
    return m ? <Fragment key={i}>{parts[Number(m[1]) - 1]}</Fragment> : p;
  });
}

function ContentCheck({ t }: { t: Translate }) {
  const q = useFlxQuery(FlxSeoContentCheck, { limit: 300 });
  const [selected, setSelected] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  if (q.isLoading) return <Loading />;
  const d = q.data?.flxSeoContentCheck;
  if (q.isError || !d) return <Alert variant="destructive"><AlertDescription>{q.error?.message || t('The action could not be completed.')}</AlertDescription></Alert>;
  const rows = d.items.slice(0, 100);
  const item = rows.find((row) => row.databaseId === selected);
  return (
    <Card className="flxseo-content">
      <p>
        {rich(t('%1$s published items were checked; %2$s have recommendations. To fix one, open the item and use the %3$s panel on the right or tell the AI assistant (MCP) "fix the SEO gaps".', '%1$s', '%2$s', '%3$s'), [
          <strong key="c">{d.checked}</strong>,
          <strong key="t">{d.total}</strong>,
          <em key="e">SEO</em>,
        ])}
      </p>
      <Table className="flxseo-check-table">
        <TableHeader>
          <TableRow>
            <TableHead>{t('Content')}</TableHead>
            <TableHead>{t('Type')}</TableHead>
            <TableHead>{t('Suggestions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow
              key={r.databaseId}
              onClick={(e) => {
                if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                if ((e.target as Element).closest('a, button') || window.getSelection()?.toString()) return;
                e.currentTarget.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')?.click();
              }}
            >
              <TableCell>
                {r.editUrl ? (
                  <a href={r.editUrl}>
                    <strong>{r.title}</strong>
                  </a>
                ) : (
                  <strong>{r.title}</strong>
                )}
                <br />
                <a href={r.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>
                  {t('view')}
                </a>
              </TableCell>
              <TableCell><Badge variant="secondary">{r.postType}</Badge></TableCell>
              <TableCell>
                <div className="flxseo-summary">
                  <span>{r.issues[0]?.message}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-haspopup="dialog"
                    aria-label={t('Suggestions') + ' · ' + r.title + ' (' + r.issues.length + ')'}
                    onClick={(e) => {
                      trigger.current = e.currentTarget;
                      setSelected(r.databaseId);
                      setOpen(true);
                    }}
                  >
                    <Badge variant={r.issues.some((issue) => issue.level === 'ERROR') ? 'destructive-light' : 'warning-light'}>{r.issues.length}</Badge>
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={3}>{t('All good.')}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <Sheet open={open && !!item} onOpenChange={setOpen}>
        {item && (
          <SheetContent
            className="flxseo-suggestions"
            onCloseAutoFocus={(e) => {
              if (trigger.current?.isConnected) {
                e.preventDefault();
                trigger.current.focus({ preventScroll: true });
              }
            }}
          >
            <SheetHeader>
              <SheetTitle>
                {item.editUrl ? <a href={item.editUrl}>{item.title || t('Content')}</a> : item.title || t('Content')}
              </SheetTitle>
              <SheetDescription>{item.postType} · {t('Suggestions')} ({item.issues.length})</SheetDescription>
            </SheetHeader>
            <div className="flxseo-issues">
              {item.issues.map((issue) => (
                <Alert key={issue.code} variant={issue.level === 'ERROR' ? 'destructive' : 'warning'} role="note">
                  <AlertDescription>{issue.message}</AlertDescription>
                </Alert>
              ))}
              <a href={item.url} target="_blank" rel="noopener noreferrer">{t('view')} <ArrowUpRight className="flxseo-icon" size={14} aria-hidden="true" /></a>
            </div>
          </SheetContent>
        )}
      </Sheet>
    </Card>
  );
}

/* ---------------------------------------------------------------------------------------------------------
 * Site audit
 * ------------------------------------------------------------------------------------------------------- */

const tone = (score: number | null) => (score === null ? 'na' : score >= 90 ? 'good' : score >= 50 ? 'mid' : 'bad');

function Ring({ score, label, text }: { score: number | null; label: string; text?: string }) {
  const c = 2 * Math.PI * 26;
  const v = score === null ? 0 : Math.max(0, Math.min(100, score));
  return (
    <figure className={'au-ring au-tone-' + tone(score)}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="26" className="au-ring__bg" />
        <circle cx="32" cy="32" r="26" className="au-ring__fg" strokeDasharray={`${((c * v) / 100).toFixed(1)} ${c.toFixed(1)}`} transform="rotate(-90 32 32)" />
      </svg>
      <span className="au-ring__val">{text || (score === null ? '–' : String(v))}</span>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

function Audit({ t, onNotice }: { t: Translate; onNotice: (n: Notice | null) => void }) {
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const key = flxQueryKey(scope, FlxSeoAuditScreen, {});
  const q = useFlxQuery(FlxSeoAuditScreen, {}, { refetchInterval: (query) => (query.state.data?.flxSeoAuditHistory?.running ? 6000 : false) });
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('');
  const [running, setRunning] = useState(false);
  const [prio, setPrio] = useState<'' | FlxSeoPriority>('');
  const [cat, setCat] = useState('');
  const urlSet = useRef(false);
  const run = useFlxMutation(FlxSeoAuditRun);
  const fix = useFlxMutation(FlxSeoFixApply);

  useEffect(() => {
    const local = q.data?.flxSeoAudit.local?.url;
    if (local && !urlSet.current) {
      urlSet.current = true;
      setUrl(local);
    }
  }, [q.data]);

  if (q.isLoading) return <Loading />;
  const a = q.data?.flxSeoAudit;
  if (q.isError || !a) return <Alert variant="destructive"><AlertDescription>{q.error?.message || t('The action could not be completed.')}</AlertDescription></Alert>;
  const history = q.data?.flxSeoAuditHistory ?? null;

  const apply = (audit: AuditData['flxSeoAudit'] | null | undefined, hist: AuditData['flxSeoAuditHistory'] | null | undefined) => {
    qc.setQueryData<AuditData>(key, (old) => (old ? { ...old, flxSeoAudit: audit ?? old.flxSeoAudit, flxSeoAuditHistory: hist ?? old.flxSeoAuditHistory } : old));
  };

  const step = async (mode: 'LOCAL' | 'PAGESPEED' | 'LIVE', strategy: FlxSeoStrategy | null, text: string): Promise<string | null> => {
    setStatus(text);
    try {
      const r = await run.mutateAsync({ input: { mode, strategy, url: mode === 'LIVE' ? null : url.trim() || null } });
      const p = r.flxSeoAuditRun;
      if (!p) return t('The action could not be completed.');
      if (p.audit) apply(p.audit, p.history);
      return p.errors.length ? p.errors.map((e) => e.message).join(' ') : null;
    } catch (e) {
      return errText(e, t);
    }
  };
  const runLocal = async () => {
    setRunning(true);
    const err = await step('LOCAL', null, t('On-site audit running…'));
    finish(err ? [err] : []);
  };
  const runPsi = async () => {
    setRunning(true);
    const errs: string[] = [];
    for (const [strategy, text] of [
      ['MOBILE', t('Measuring PageSpeed mobile (30–40 s)…')],
      ['DESKTOP', t('Measuring PageSpeed desktop (30–40 s)…')],
    ] as [FlxSeoStrategy, string][]) {
      const err = await step('PAGESPEED', strategy, text);
      if (err) errs.push(err);
    }
    const err = await step('LOCAL', null, t('On-site audit running…'));
    if (err) errs.push(err);
    finish(errs);
  };
  const runLive = async () => {
    setRunning(true);
    const err = await step('LIVE', null, t('Live security check running (5–15 s)…'));
    finish(err ? [err] : []);
  };
  const finish = (errs: string[]) => {
    setRunning(false);
    setStatus('');
    void qc.invalidateQueries({ queryKey: key });
    onNotice(errs.length ? { kind: 'error', text: errs.join(' ') } : { kind: 'success', text: t('The audit is done.') });
  };
  const applyFix = (f: Finding) => {
    if (!f.fixId) return;
    fix.mutate(
      { input: { id: f.fixId } },
      {
        onSuccess: (r) => {
          const p = r.flxSeoFixApply;
          if (!p || p.errors.length) return onNotice({ kind: 'error', text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
          if (p.audit) apply(p.audit, undefined);
          void qc.invalidateQueries({ queryKey: key });
          onNotice({ kind: 'success', text: t('Turned on. Run the site audit again.') });
        },
        onError: (e) => onNotice({ kind: 'error', text: errText(e, t) }),
      },
    );
  };

  const prioLabel: Record<FlxSeoPriority, string> = { CRITICAL: t('Critical'), HIGH: t('High'), MEDIUM: t('Medium'), LOW: t('Low') };
  const catLabel: Record<string, string> = {
    performance: t('Performance'),
    accessibility: t('Accessibility'),
    'best-practices': t('Best practices'),
    seo: t('SEO'),
    agentic: t('Agentic browsing'),
    security: t('Security'),
  };
  const sourceLabel = { LOCAL: t('On-site'), PSI_MOBILE: t('PageSpeed mobile'), PSI_DESKTOP: t('PageSpeed desktop'), LIVE: t('Live check') };
  const list = a.findings.filter((f) => (!prio || f.priority === prio) && (!cat || f.category === cat || f.also.includes(cat)));
  const count = (p: FlxSeoPriority) => a.counts[p.toLowerCase() as 'critical'];

  return (
    <div className="flxseo-au" id="flxseo-au">
      <Card className="au-card au-head">
        <div className="au-head__text">
          <h2>{t('Site audit')}</h2>
          <p>
            {t(
              "The five PageSpeed Insights sections (Performance, Accessibility, Best Practices, SEO, Agentic Browsing) by priority. The on-site audit needs no key; a PageSpeed run adds Google's real Lighthouse result. Automatic audit, API key and security headers are in the Settings tab.",
            )}
          </p>
          <p className="au-meta">
            {a.local
              ? rich(t('On-site audit: %1$s · %2$s', '%1$s', '%2$s'), [
                  a.local.time.relative,
                  <a key="u" href={a.local.url} target="_blank" rel="noopener noreferrer">
                    {a.local.url}
                  </a>,
                ])
              : t('No audit has run yet.')}
          </p>
        </div>
        <div className="au-run" id="au-run">
          <Label className="sr-only" htmlFor="au-url">
            {t('Address to audit')}
          </Label>
          <Input
            type="url"
            id="au-url"
            className="flxseo-regular"
            value={url}
            placeholder={a.auditUrl}
            onChange={(e) => setUrl(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void runLocal();
              }
            }}
          />
          <Button type="button" size="lg" disabled={running} onClick={() => void runLocal()}>
            {t('On-site audit')}
          </Button>
          <Button type="button" variant="outline" size="lg" disabled={running} onClick={() => void runPsi()}>
            {t('Measure with PageSpeed')}
          </Button>
          <Button type="button" variant="outline" size="lg" disabled={running} onClick={() => void runLive()}>
            {t('Live security check')}
          </Button>
        </div>
        <p className="au-status" id="au-status" role="status" aria-live="polite">
          {running ? status : history?.running ? t('An audit is running in the background…') : ''}
        </p>
      </Card>

      <section className="au-scores">
        {(['MOBILE', 'DESKTOP'] as FlxSeoStrategy[]).map((st) => {
          const p = a.pageSpeed.find((x) => x.strategy === st);
          return (
            <Card key={st} className="au-card au-strat">
              <h3>
                {st === 'MOBILE' ? t('Mobile') : t('Desktop')}
                {p ? <span className="au-meta">{p.time.relative + (p.lighthouse ? ' · Lighthouse ' + p.lighthouse : '')}</span> : null}
              </h3>
              {!p ? (
                <p className="au-empty">{t('No PageSpeed run yet. Press "Measure with PageSpeed" (mobile + desktop takes about 1 minute).')}</p>
              ) : (
                <>
                  <div className="au-rings">
                    {p.scores.map((x) => (
                      <Ring key={x.category} score={x.score} label={catLabel[x.category] ?? x.label} />
                    ))}
                  </div>
                  {p.metrics.length ? (
                    <dl className="au-metrics">
                      {p.metrics.map((m) => (
                        <div key={m.key} className={'au-metric au-tone-' + tone(m.score === null ? null : m.score * 100)}>
                          <dt>{m.label}</dt>
                          <dd>{m.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </>
              )}
            </Card>
          );
        })}
        <Card className="au-card au-strat au-agentic">
          <h3>
            {t('Agentic browsing')} <Badge variant={a.agenticPassed === a.agentic.length ? 'success-light' : 'warning-light'} radius="full">{a.agenticPassed + '/' + a.agentic.length}</Badge>
          </h3>
          <ul className="au-checks">
            {a.agentic.map((c) => (
              <li key={c.id} className={c.passed ? 'is-ok' : 'is-bad'}>
                <span aria-hidden="true">{c.passed ? '✓' : '✕'}</span> {c.label}
              </li>
            ))}
          </ul>
          <p className="au-meta">
            <a href={a.llmsUrl} target="_blank" rel="noopener noreferrer">
              /llms.txt
            </a>{' '}
            · {a.mcpServerOn ? t('MCP server on') : t('MCP server off')}
          </p>
        </Card>
      </section>

      <LiveCheck live={a.live ?? null} t={t} />

      <Card className="au-card au-findings">
        <div className="au-bar">
          <h2>
            {t('Recommendations')} <span className="au-meta">{a.findings.length.toLocaleString()}</span>
          </h2>
          <div className="au-filters" role="group" aria-label={t('Filter by priority')}>
            <Button type="button" size="sm" variant={prio === '' ? 'default' : 'outline'} aria-pressed={prio === ''} onClick={() => setPrio('')}>
              {t('All')}
            </Button>
            {PRIORITIES.map((p) => (
              <Button key={p} type="button" size="sm" variant={prio === p ? 'default' : 'outline'} aria-pressed={prio === p} onClick={() => setPrio(prio === p ? '' : p)}>
                {prioLabel[p]} <b>{count(p)}</b>
              </Button>
            ))}
          </div>
          <Label className="sr-only" htmlFor="au-cat">
            {t('Section')}
          </Label>
          <SelectField id="au-cat" value={cat} onValueChange={setCat}>
            <SelectOption value="">{t('All sections')}</SelectOption>
            {CATEGORIES.map((c) => (
              <SelectOption key={c} value={c}>
                {catLabel[c]}
              </SelectOption>
            ))}
          </SelectField>
        </div>
        {a.findings.length === 0 ? <p className="au-empty">{a.local ? t('No recommendations. All good.') : t('Start the audit; recommendations are listed here by priority.')}</p> : null}
        <div className="au-list">
          {list.map((f) => (
            <details key={f.id} className={'au-f au-p-' + f.priority.toLowerCase()}>
              <summary>
                <Badge variant={PRIORITY[f.priority]} className="au-badge">{f.priorityLabel}</Badge>
                <span className="au-f__title">
                  {f.title}
                  {f.detail ? <span className="au-f__detail"> {f.detail}</span> : null}
                </span>
                <span className="au-tags">
                  {[...new Set([f.category, ...f.also])].map((c) => (
                    <Badge key={c} variant="secondary" size="sm">
                      {catLabel[c] ?? c}
                    </Badge>
                  ))}
                </span>
              </summary>
              <div className="au-f__body">
                {f.fix ? (
                  <p className="au-fix">
                    <strong>{t('How to fix:')}</strong> {f.fix}
                  </p>
                ) : null}
                {f.items.length > 0 ? (
                  <ul className="au-items">
                    {f.items.map((i) => (
                      <li key={i}>
                        <code>{i}</code>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="au-meta">
                  {f.ownerLabel ? <>{t('Where to fix: %s', f.ownerLabel)} · </> : null}
                  {f.sources.map((x) => sourceLabel[x]).join(', ')} · <code>{f.id}</code>
                </p>
                {f.fixId ? (
                  <Button type="button" size="lg" disabled={fix.isPending} onClick={() => applyFix(f)}>
                    {f.fixLabel || t('Fix')}
                  </Button>
                ) : null}
              </div>
            </details>
          ))}
        </div>
      </Card>

      <History history={history} t={t} />
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------------------
 * Live security check: what the site shows to the outside, grouped
 * ------------------------------------------------------------------------------------------------------- */

type LiveHost = NonNullable<AuditData['flxSeoAudit']['live']>;
const LIVE_MARK: Record<string, string> = { OK: '✓', WARN: '⚠', BAD: '✕', INFO: 'i' };

function LiveCheck({ live, t }: { live: LiveHost | null; t: Translate }) {
  const statusLabel: Record<string, string> = { OK: t('OK'), WARN: t('Needs a look'), BAD: t('Problem'), INFO: t('Info') };
  const groups: { key: string; label: string; rows: LiveHost['rows'] }[] = [];
  for (const r of live?.rows ?? []) {
    let g = groups.find((x) => x.key === r.group);
    if (!g) groups.push((g = { key: r.group, label: r.groupLabel, rows: [] }));
    g.rows.push(r);
  }
  const n = (s: string) => (live?.rows ?? []).filter((r) => r.status === s).length;
  return (
    <Card className="au-card au-live">
      <h2>
        {t('Live security check')}
        {live ? (
          <span className="au-meta">
            {' '}
            {live.host} · {live.time.relative}
          </span>
        ) : null}
      </h2>
      <p className="au-meta">
        {t('What the site shows to the outside: certificate and TLS, security headers, exposed files, user-name leaks, XML-RPC and email DNS records (SPF, DMARC, DKIM). It only reads; nothing is changed or logged into.')}
      </p>
      {!live ? (
        <p className="au-empty">{t('Not run yet. Press "Live security check"; it also runs with the automatic audit.')}</p>
      ) : (
        <>
          {live.error ? <Alert variant="destructive"><AlertDescription>{live.error}</AlertDescription></Alert> : null}
          <p className="au-live__sum">
            <Badge variant="success-light" radius="full">✓ {n('OK')}</Badge>
            <Badge variant="warning-light" radius="full">⚠ {n('WARN')}</Badge>
            <Badge variant="destructive-light" radius="full">✕ {n('BAD')}</Badge>
          </p>
          {groups.map((g) => {
            const bad = g.rows.some((r) => r.status === 'BAD' || r.status === 'WARN');
            return (
              <details key={g.key} className="au-live__group" open={bad}>
                <summary>
                  {g.label} <span className="au-meta">{g.rows.filter((r) => r.status === 'OK').length + '/' + g.rows.length}</span>
                </summary>
                <ul className="au-live__list">
                  {g.rows.map((r) => (
                    <li key={r.id} className={'au-live__row is-' + r.status.toLowerCase()}>
                      <span className="au-live__mark" title={statusLabel[r.status]}>
                        <span aria-hidden="true">{LIVE_MARK[r.status]}</span>
                        <span className="sr-only">{statusLabel[r.status]}</span>
                      </span>
                      <strong className="au-live__label">{r.label}</strong>
                      <span className="au-live__detail">{r.detail}</span>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
        </>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------------------------------------------------
 * Report history: charts + table
 * ------------------------------------------------------------------------------------------------------- */

interface Series {
  label: string;
  cls: string;
  points: (number | null)[];
}

const LINE_COLORS: Record<string, string> = {
  'is-critical': '#c62828',
  'is-high': '#d9480f',
  'is-medium': '#b26200',
  'is-low': '#2271b1',
  'is-c1': '#3b82f6',
  'is-c2': '#8b5cf6',
  'is-c3': '#14b8a6',
  'is-c4': '#f59e0b',
};

function HistChart({ title, kind, series, labels, max, empty, seg }: { title: ReactNode; kind: 'bar' | 'line'; series: Series[]; labels: string[]; max?: number; empty: string; seg?: ReactNode }) {
  const has = labels.length > 0 && series.some((x) => x.points.some((p) => p !== null));
  return (
    <figure className={'au-chart' + (kind === 'line' ? ' au-chart--scores' : '')}>
      <figcaption>
        {title}
        {seg}
      </figcaption>
      {has ? (
        <Chart
          kind={kind}
          stacked={kind === 'bar'}
          height={190}
          labels={labels}
          series={series.map((sr) => ({ label: sr.label, data: sr.points, color: LINE_COLORS[sr.cls] }))}
          legend
          format={(v) => (max === 100 ? String(Math.round(v)) : v.toLocaleString())}
          label={typeof title === 'string' ? title : undefined}
        />
      ) : (
        <p className="au-empty">{empty}</p>
      )}
    </figure>
  );
}

function History({ history, t }: { history: AuditData['flxSeoAuditHistory'] | null; t: Translate }) {
  const entries: HistoryEntry[] = history?.entries ?? [];
  const chrono = [...entries].reverse();
  const labels = chrono.map((e) => e.time.label);
  const score = (e: HistoryEntry, strategy: FlxSeoStrategy, category: string) => e.scores.find((x) => x.strategy === strategy && x.category === category)?.score ?? null;
  const recs: Series[] = [
    { label: t('Critical'), cls: 'is-critical', points: chrono.map((e) => e.counts.critical || null) },
    { label: t('High'), cls: 'is-high', points: chrono.map((e) => e.counts.high || null) },
    { label: t('Medium'), cls: 'is-medium', points: chrono.map((e) => e.counts.medium || null) },
    { label: t('Low'), cls: 'is-low', points: chrono.map((e) => e.counts.low || null) },
  ];
  const cats: [string, string, string][] = [
    ['performance', t('Performance'), 'is-c1'],
    ['accessibility', t('Accessibility'), 'is-c2'],
    ['best-practices', t('Best practices'), 'is-c3'],
    ['seo', t('SEO'), 'is-c4'],
  ];
  const strat: [FlxSeoStrategy, string][] = [
    ['MOBILE', t('Mobile')],
    ['DESKTOP', t('Desktop')],
  ];
  const hasPsi = entries.some((e) => e.scores.length > 0);
  const strats = strat.filter(([st]) => entries.some((e) => e.scores.some((x) => x.strategy === st)));
  const [devPick, setDev] = useState<FlxSeoStrategy | null>(null);
  const dev = devPick ?? strats[0]?.[0] ?? 'MOBILE';
  const shortLabels = chrono.map((e) => {
    const d = new Date(e.time.iso);
    return Number.isNaN(d.getTime()) ? e.time.label : d.toLocaleDateString(document.documentElement.lang || undefined, { day: 'numeric', month: 'short' });
  });
  const prioCls: [keyof HistoryEntry['counts'], string][] = [
    ['critical', t('Critical')],
    ['high', t('High')],
    ['medium', t('Medium')],
    ['low', t('Low')],
  ];
  return (
    <Card className="au-card au-history" id="au-history">
      <div className="au-bar">
        <h2>
          {t('Report history')} <span className="au-meta">{(history?.total ?? 0).toLocaleString()}</span>
        </h2>
        <p className="au-meta">
          {history?.next ? t('Next automatic audit: %s', history.next.label) : t('Automatic audit is off.')}
          {history && history.errors.length > 0 ? (
            <>
              {' · '}
              <span className="au-tone-bad">{history.errors.join(' · ')}</span>
            </>
          ) : null}
        </p>
      </div>
      {entries.length === 0 ? (
        <p className="au-empty">{t('No reports yet. Every audit (manual, automatic or by AI) is saved here.')}</p>
      ) : (
        <>
          <div className="au-charts">
            <HistChart kind="bar" title={t('Recommendations')} series={[...recs].reverse()} labels={shortLabels} empty={t('No data yet.')} />
            <HistChart
              kind="line"
              title={t('PageSpeed scores')}
              seg={
                strats.length > 1 ? (
                  <span className="au-seg" role="group" aria-label={t('Device')}>
                    {strats.map(([st, l]) => (
                      <Button key={st} type="button" size="sm" variant={dev === st ? 'default' : 'outline'} aria-pressed={dev === st} onClick={() => setDev(st)}>
                        {l}
                      </Button>
                    ))}
                  </span>
                ) : null
              }
              series={cats.map(([c, l, cls]) => ({ label: l, cls, points: chrono.map((e) => score(e, dev, c)) }))}
              labels={shortLabels}
              max={100}
              empty={hasPsi ? t('No data yet.') : t('No report with a PageSpeed run yet. Enter the API key and turn on PageSpeed in the automatic audit.')}
            />
          </div>
          <Table className="au-table">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{t('Date')}</TableHead>
                <TableHead scope="col">{t('Trigger')}</TableHead>
                <TableHead scope="col">{t('Recommendations')}</TableHead>
                <TableHead scope="col">{t('PageSpeed scores')}</TableHead>
                <TableHead scope="col">{t('Change')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((e, i) => (
                <TableRow key={e.time.iso + i}>
                  <TableCell className="au-td-date">
                    {e.time.label}
                    <br />
                    <span className="au-meta">{e.time.relative}</span>
                  </TableCell>
                  <TableCell className="au-td-trig">{e.triggerLabel}</TableCell>
                  <TableCell className="au-counts">
                    {prioCls.map(([k, l]) => (
                      <Badge variant={PRIORITY[k.toUpperCase() as FlxSeoPriority]} key={k} className="au-badge" title={l}>
                        {e.counts[k]}
                      </Badge>
                    ))}
                  </TableCell>
                  <TableCell className="au-scorecell">
                    {e.scores.length === 0 ? (
                      <span className="au-meta">{t('PageSpeed not run')}</span>
                    ) : (
                      strat.map(([st, l]) => {
                        const row = e.scores.filter((x) => x.strategy === st);
                        return row.length ? (
                          <span key={st} className="au-srow">
                            <span className="au-srow__k">{l}</span>
                            {row.map((x) => (
                              <span key={x.category} className={'au-tone-' + tone(x.score)} title={cats.find((c) => c[0] === x.category)?.[1] ?? x.category}>
                                {x.score ?? '–'}
                              </span>
                            ))}
                          </span>
                        ) : null;
                      })
                    )}
                  </TableCell>
                  <TableCell className="au-td-diff">
                    {e.added.length === 0 && e.resolved.length === 0 ? (
                      <span className="au-meta">{t('No change')}</span>
                    ) : (
                      <details>
                        <summary>
                          {e.added.length > 0 ? <span className="au-tone-bad">{'+' + e.added.length + ' ' + t('new')}</span> : null}{' '}
                          {e.resolved.length > 0 ? <span className="au-tone-good">{'−' + e.resolved.length + ' ' + t('resolved')}</span> : null}
                        </summary>
                        <ul className="au-diff">
                          {e.added.map((x) => (
                            <li key={'a' + x.id} className="au-tone-bad">
                              + {x.title}
                            </li>
                          ))}
                          {e.resolved.map((x) => (
                            <li key={'r' + x.id} className="au-tone-good">
                              ✓ {x.title}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </Card>
  );
}
