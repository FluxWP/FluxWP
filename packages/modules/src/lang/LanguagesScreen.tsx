// Flux Lang › Languages. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write goes
// through the Flux Lang GraphQL operations (plugins/flx-lang/graphql/operations).
// The language table (active, name, flag, locale, default,
// remove, add from the catalog), translated content types, fallback, switcher style and place, the
// automatic language for visitors (mode, suggested language, home countries, country info), the site
// texts per language and the AI translation note.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxLanguageSettingsScreen, FlxLanguageSettingsUpdate } from '@fluxwp/graphql/operations';
import type { FlxLanguageSettingsFieldsFragment, FlxLanguageSuggestMode, FlxLanguageSwitcherPlace, FlxLanguageSwitcherStyle } from '@fluxwp/graphql/types';
import { Check, Loading, Screen } from '@fluxwp/ui';
import {
  Alert,
  AlertAction,
  AlertDescription,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  SaveBar,
  SelectField,
  SelectOption,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from '@fluxwp/ui/reui';
import { X } from 'lucide-react';
import { useHost } from '../host';
import { guardNavigation } from '../leaveGuard';
import { translator } from './i18n';
import './lang.css';

type Settings = FlxLanguageSettingsFieldsFragment;
type Notice = { kind: 'success' | 'error'; text: string };

interface Row {
  code: string;
  name: string;
  flag: string;
  locale: string;
  active: boolean;
  remove: boolean;
}

interface Draft {
  rows: Row[];
  def: string;
  postTypes: string[];
  fallback: boolean;
  suggest: FlxLanguageSuggestMode;
  suggestTo: string;
  homeCountries: string;
  switcher: FlxLanguageSwitcherStyle;
  switcherPlace: FlxLanguageSwitcherPlace;
  /** language → text key → value */
  texts: Record<string, Record<string, string>>;
}

const draftOf = (s: Settings): Draft => {
  const texts: Draft['texts'] = {};
  for (const x of s.texts) (texts[x.lang] ??= {})[x.key] = x.value;
  return {
    rows: s.languages.map((l) => ({ code: l.code, name: l.name, flag: l.flag ?? '', locale: l.locale, active: l.active, remove: false })),
    def: s.defaultLanguage,
    postTypes: s.postTypes,
    fallback: s.fallback,
    suggest: s.suggest,
    suggestTo: s.suggestTo,
    homeCountries: s.homeCountries.join(', '),
    switcher: s.switcher,
    switcherPlace: s.switcherPlace,
    texts,
  };
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flxl-stack">{children}</CardContent>
    </Card>
  );
}

export function LanguagesScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Languages />
    </FlxGraphQLProvider>
  );
}

function Languages() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxLanguageSettingsScreen, {});
  const [draft, setDraft] = useState<Draft | null>(() => (q.data ? draftOf(q.data.flxLanguageSettings) : null));
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (q.data && !dirty) setDraft(draftOf(q.data.flxLanguageSettings));
  }, [q.data, dirty]);

  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);

  const fail = (e: unknown) => setNotice({ kind: 'error', text: e instanceof Error && e.message ? e.message : t('The action could not be completed.') });
  const save = useFlxMutation(FlxLanguageSettingsUpdate, {
    onSuccess: (r) => {
      const p = r.flxLanguageSettingsUpdate;
      if (!p) return fail(null);
      if (p.errors.length || !p.settings) return setNotice({ kind: 'error', text: p.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      qc.setQueryData(flxQueryKey(scope, FlxLanguageSettingsScreen, {}), { flxLanguageSettings: p.settings });
      setDirty(false);
      setDraft(draftOf(p.settings));
      setNotice({ kind: 'success', text: t('Saved.') });
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
    },
    onError: fail,
  });

  if (q.isLoading || (!draft && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !draft) {
    return (
      <div className="flxl-app flx-reui">
        <Alert variant="destructive">
          <AlertDescription>{q.error?.message || t('The action could not be completed.')}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const s = q.data.flxLanguageSettings;
  const change = (patch: Partial<Draft>) => {
    setDraft((o) => o && { ...o, ...patch });
    setDirty(true);
  };
  const setRow = (code: string, patch: Partial<Row>) => change({ rows: draft.rows.map((r) => (r.code === code ? { ...r, ...patch } : r)) });
  const others = draft.rows.filter((r) => !r.remove && r.code !== draft.def);
  const kept = draft.rows.filter((r) => !r.remove);
  const addable = s.catalog.filter((c) => !draft.rows.some((r) => r.code === c.code));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const codes = new Set(kept.map((r) => r.code));
    save.mutate({
      input: {
        languages: kept.map((r) => ({ code: r.code, name: r.name, locale: r.locale, flag: r.flag, active: r.code === draft.def || r.active })),
        defaultLanguage: codes.has(draft.def) ? draft.def : kept[0]?.code,
        postTypes: draft.postTypes,
        fallback: draft.fallback,
        suggest: draft.suggest,
        suggestTo: codes.has(draft.suggestTo) ? draft.suggestTo : (kept[0]?.code ?? draft.suggestTo),
        homeCountries: draft.homeCountries.split(/[\s,;]+/).filter(Boolean),
        switcher: draft.switcher,
        switcherPlace: draft.switcherPlace,
        texts: Object.entries(draft.texts).flatMap(([lang, vals]) => (codes.has(lang) && lang !== draft.def ? Object.entries(vals).map(([key, value]) => ({ lang, key, value })) : [])),
      },
    });
  };

  const addLanguage = (code: string) => {
    const c = s.catalog.find((x) => x.code === code);
    // Added inactive: prepare the content first, then activate it.
    if (c) change({ rows: [...draft.rows, { code: c.code, name: c.name, flag: c.flag, locale: c.locale, active: false, remove: false }] });
  };

  return (
    <Screen className="flxl-app flx-reui" width="md" icon={host.appIcon} title={t("Languages")} subtitle={t("The default language has no prefix in the address (example.org/hakkimizda/); other languages open with a prefix such as /en/. Each language version of a content is a separate page/post: create it from the language badge in the list or from the Language box in the editor. Theme and plugin interface texts use their own translations.")}>
      {notice && (
        <Alert variant={notice.kind === 'error' ? 'destructive' : 'success'} role={notice.kind === 'error' ? 'alert' : 'status'}>
          <AlertDescription>{notice.text}</AlertDescription>
          <AlertAction>
            <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Close')} onClick={() => setNotice(null)}>
              <X aria-hidden="true" />
            </Button>
          </AlertAction>
        </Alert>
      )}

      <form className="flxl-stack" onSubmit={submit}>
        <Section title={t("Languages")}>
          <Table className="flxl-langs">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{t("Active")}</TableHead>
                <TableHead scope="col">{t("Code / address")}</TableHead>
                <TableHead scope="col">{t("Name")}</TableHead>
                <TableHead scope="col">{t("Flag")}</TableHead>
                <TableHead scope="col">{t("WordPress locale")}</TableHead>
                <TableHead scope="col">{t("Default")}</TableHead>
                <TableHead scope="col">{t("Remove")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {draft.rows.map((r) => {
                const isDef = r.code === draft.def;
                return (
                  <TableRow key={r.code} data-removed={r.remove || undefined}>
                    <TableCell data-label={t("Active")}>
                      <Check switch aria-label={t('Active') + ': ' + r.name} checked={isDef || r.active} disabled={isDef || r.remove} onChange={(active) => setRow(r.code, { active })} />
                    </TableCell>
                    <TableCell data-label={t("Code / address")}>
                      <code>{isDef ? '/' : '/' + r.code + '/'}</code>
                    </TableCell>
                    <TableCell data-label={t("Name")}>
                      <Input className="flxl-small" aria-label={t('Name') + ': ' + r.code} disabled={r.remove} value={r.name} onChange={(e) => setRow(r.code, { name: e.currentTarget.value })} />
                    </TableCell>
                    <TableCell data-label={t("Flag")}>
                      <Input className="flxl-tiny" aria-label={t('Flag') + ': ' + r.code} disabled={r.remove} value={r.flag} onChange={(e) => setRow(r.code, { flag: e.currentTarget.value })} />
                    </TableCell>
                    <TableCell data-label={t("WordPress locale")}>
                      <Input className="flxl-small" aria-label={t('WordPress locale') + ': ' + r.code} disabled={r.remove} value={r.locale} onChange={(e) => setRow(r.code, { locale: e.currentTarget.value })} />
                    </TableCell>
                    <TableCell data-label={t("Default")}>
                      <Check radio name="flxl-default" aria-label={t('Default') + ': ' + r.name} checked={isDef} disabled={r.remove} onChange={() => change({ def: r.code })} />
                    </TableCell>
                    <TableCell data-label={t("Remove")} data-empty={isDef || undefined}>
                      {!isDef && <Check aria-label={t('Remove') + ': ' + r.name} checked={r.remove} onChange={(remove) => setRow(r.code, { remove })} />}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <Field layout="row" label={t("Add language")} help={t("A new language is added inactive: prepare its content, then activate it. Languages other than English also need the WordPress language pack (System check warns).")}>
            <SelectField value="" onValueChange={addLanguage}>
              <SelectOption value="">{t("— choose —")}</SelectOption>
              {addable.map((c) => (
                <SelectOption key={c.code} value={c.code}>
                  {c.flag + ' ' + c.name + ' (/' + c.code + '/)'}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
        </Section>

        <Section title={t("Content")}>
          <Field layout="row" group label={t("Translated content types")} help={t("Cart, checkout and my account pages are shared by all languages. Categories are shared; their names are translated per language on the category edit screen. Language-specific alt text and replacement images are on the media edit screen.")}>
            <div className="flxl-checks">
              {s.postTypeChoices.map((pt) => (
                <Check key={pt.name} checked={draft.postTypes.includes(pt.name)} onChange={(on) => change({ postTypes: on ? [...draft.postTypes, pt.name] : draft.postTypes.filter((x) => x !== pt.name) })}>
                  {pt.label}
                </Check>
              ))}
            </div>
          </Field>
          <Field layout="row" group label={t("Content without a translation")} help={t("When off, the English site lists only content that has an English version.")}>
            <Check switch checked={draft.fallback} onChange={(fallback) => change({ fallback })}>
              {t("Show the Turkish version in other languages (menu and interface stay in that language; search engines get the Turkish canonical address)")}
            </Check>
          </Field>
          <Field layout="row" label={t("Language switcher")} help={t("Elsewhere: the \"Flux Language Switcher\" block or the [flx_dil_secici] shortcode.")}>
            <SelectField value={draft.switcher} onValueChange={(v) => change({ switcher: v as FlxLanguageSwitcherStyle })}>
              <SelectOption value="CODE">TR · EN</SelectOption>
              <SelectOption value="NAME">Türkçe · English</SelectOption>
              <SelectOption value="FLAG">🇹🇷 · 🇬🇧</SelectOption>
            </SelectField>
          </Field>
          <Field layout="row" group label={t("Switcher position")}>
            <div className="flxl-radios">
              {(
                [
                  ['FOOTER', t("Footer")],
                  ['HEADER', t("Header and mobile menu")],
                  ['BOTH', t("Both")],
                ] as const
              ).map(([v, label]) => (
                <Check key={v} radio name="flxl-place" checked={draft.switcherPlace === v} onChange={() => change({ switcherPlace: v })}>
                  {label}
                </Check>
              ))}
            </div>
          </Field>
        </Section>

        <Section title={t("Language suggestion for visitors")}>
          <Field layout="row" group label={t("Automatic language")} help={t("On the first visit, before the page renders, the site opens in the visitor's browser language if it is active here; otherwise in their country's language; otherwise in the suggested language below. The choice is kept on later visits, and a visitor who picks another language in the switcher stays in it. Search engine bots are never redirected. Not applied to logged-in users; use a private window to test.")}>
            <div className="flxl-radios">
              {(
                [
                  ['REDIRECT', t("Open directly in their language (recommended)")],
                  ['BANNER', t("Show a suggestion bar at the top of the page")],
                  ['OFF', t("Off")],
                ] as const
              ).map(([v, label]) => (
                <Check key={v} radio name="flxl-suggest" checked={draft.suggest === v} onChange={() => change({ suggest: v })}>
                  {label}
                </Check>
              ))}
            </div>
          </Field>
          <Field layout="row" label={t("Suggested language")} help={t("Used when neither the browser language nor the country's language is active on the site.")}>
            <SelectField value={draft.suggestTo} onValueChange={(suggestTo) => change({ suggestTo })}>
              {kept.map((r) => (
                <SelectOption key={r.code} value={r.code}>
                  {r.name}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
          <Field layout="row" label={t("Countries that see the default language")} help={t("Two-letter country codes (TR, CY…). Used only when the browser language is not on the site.")}>
            <Input value={draft.homeCountries} onChange={(e) => change({ homeCountries: e.currentTarget.value })} />
          </Field>
          <Field layout="row" group label={t("Country information")}>
            <p className="flxl-text">{s.geo.country ? t("Country in your request: %1$s (%2$s header). Country-based suggestion works.", s.geo.country, s.geo.source ?? '') : t("The server sends no country information; the browser's time zone is used (Türkiye time = Turkish). For more accurate results, put the domain behind Cloudflare (free plan, the CF-IPCountry header is used automatically) or enable your host's GeoIP header.")}</p>
          </Field>
        </Section>

        {others.length > 0 && (
          <Section title={t("Site texts per language")}>
            <p className="flxl-desc">{t("Empty fields are shown in Turkish.")}</p>
            {others.map((l) => (
              <section key={l.code} className="flxl-texts">
                <h3>{(l.flag + ' ' + l.name).trim()}</h3>
                {s.textFields.map((f) => {
                  const value = draft.texts[l.code]?.[f.key] ?? '';
                  const set = (v: string) => change({ texts: { ...draft.texts, [l.code]: { ...draft.texts[l.code], [f.key]: v } } });
                  return (
                    <Field key={f.key} layout="row" label={f.label}>
                      {f.textarea ? (
                        <Textarea rows={2} lang={l.code} placeholder={f.placeholder} value={value} onChange={(e) => set(e.currentTarget.value)} />
                      ) : (
                        <Input lang={l.code} placeholder={f.placeholder} value={value} onChange={(e) => set(e.currentTarget.value)} />
                      )}
                    </Field>
                  );
                })}
              </section>
            ))}
          </Section>
        )}

        <SaveBar label={t("Save")} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
      </form>

      <Section title={t("Translation with AI")}>
        <p className="flxl-desc">{t("With Flux AI installed, a \"Translate with AI\" button appears in the list and the editor. AI agents connected over MCP (Claude etc.) and the Flux AI chat use these tools: flxl_languages, flxl_untranslated, flxl_translations, flxl_save_translation, flxl_set_language, flxl_image_language, flxl_term_translation, flxl_site_texts. Flux SEO tools (list_content, create_content, update_content) have a lang parameter.")}</p>
      </Section>
    </Screen>
  );
}
