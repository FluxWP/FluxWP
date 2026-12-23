// Flux Wiki: pages, settings and tools. Same screen in wp-admin (wp-embed) and the FluxWP app; every read
// and write goes through the Flux Wiki GraphQL operations (plugins/flx-wiki/graphql/operations).
// General / Appearance / AI
// settings, addresses, bundled guides import, page list with filters, sections and the Markdown editor
// (write / preview / side by side, toolbar, parent, section, status, summary, order).
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Bold, Bot, Brackets, Code, FileText, Heading2, Heading3, Italic, Link, Link2, List, MessageSquareWarning, Palette, Settings2, SquareCode, Table, Trash2 } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxWikiGuidesImport,
  FlxWikiPageEdit,
  FlxWikiPages,
  FlxWikiPageSave,
  FlxWikiPageTrash,
  FlxWikiPreview,
  FlxWikiScreen,
  FlxWikiSectionDelete,
  FlxWikiSectionSave,
  FlxWikiSettingsSave,
  FlxWikiTree,
} from '@fluxwp/graphql/operations';
import type { FlxSettingsWikiInput, FlxWikiPageStatus, FlxWikiPagesQuery, FlxWikiScreenQuery } from '@fluxwp/graphql/types';
import { Check, DataTable, Empty, ListFilters, listPerPage, Loading, sanitizeHtml, Screen, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, ColorField, Field, Input, Label, SaveBar, Segmented, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Callout, ConfirmDialog, NoticeBar, SearchSelect, Section, useLeaveGuard, type PanelConfirm, type PanelNotice } from '../panelParts';
import { translator, type Translate } from './i18n';
import './wiki.css';

type Screen = FlxWikiScreenQuery;
type Settings = NonNullable<Screen['flxSettings']['wiki']>;
type Row = FlxWikiPagesQuery['flxWikiPages']['nodes'][number];
type Notice = PanelNotice;
type Confirm = PanelConfirm;
type SettingsTab = 'general' | 'look' | 'ai';
type Tab = 'pages' | SettingsTab | 'tools';

const STATUSES: FlxWikiPageStatus[] = ['PUBLISH', 'DRAFT', 'PENDING', 'PRIVATE'];
const isSettings = (tab: Tab): tab is SettingsTab => tab === 'general' || tab === 'look' || tab === 'ai';

export function WikiScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Wiki />
    </FlxGraphQLProvider>
  );
}

const errText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

function Wiki() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t, tn } = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxWikiScreen, {});
  // wp-admin: the settings page (pages are listed and edited on the WordPress wiki screens); the app: everything.
  const wp = host.mode === 'wp';
  const [tab, setTab] = useState<Tab>(wp ? 'general' : 'pages');
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const told = (text: string) => {
    setNotice({ kind: 'success', text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  const fail = (e: unknown) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) });
  const refreshScreen = () => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxWikiScreen) });
  const refreshPages = () => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxWikiPages) });

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data)
    return (
      <div className="flxw-app flxpp-app flx-reui">
        <Callout kind="error">{q.error?.message || t('The action could not be completed.')}</Callout>
      </div>
    );

  const d = q.data;
  const o = d.flxWikiOverview;
  const s = d.flxSettings.wiki;
  const changed = () => {
    void refreshPages();
    void refreshScreen();
  };
  const settingsTabs: { id: Tab; label: string; icon: ReactNode }[] = [
    { id: 'general', label: t('General'), icon: <Settings2 aria-hidden="true" /> },
    { id: 'look', label: t('Appearance'), icon: <Palette aria-hidden="true" /> },
    { id: 'ai', label: t('AI'), icon: <Bot aria-hidden="true" /> },
  ];
  // Stays mounted while another section is open: what is typed is kept until it is saved.
  const settings = s && (
    <SettingsForm
      t={t}
      tab={isSettings(tab) ? tab : null}
      s={s}
      o={o}
      onSaved={() => {
        told(t('Settings saved.'));
        void refreshScreen();
      }}
      onFail={fail}
    />
  );
  const tools = <Tools t={t} o={o} onNotice={setNotice} onChanged={changed} />;

  return (
    <Screen<Tab>
      className="flxw-app flxpp-app flx-reui"
      icon={host.appIcon}
      title={wp ? t('Wiki settings') : t('Wiki')}
      {...(wp ? { subtitle: t('Developer wiki: Markdown pages, search, LLM and MCP support') } : {})}
      actions={
        <>
          {wp ? (
            <Button asChild variant="outline">
              <a href={(host.adminUrl ?? '/wp-admin/') + 'post-new.php?post_type=flx_wiki'}>{t('Add page')}</a>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setTab('pages');
                setEditing('new');
              }}
            >
              {t('Add page')}
            </Button>
          )}
          <Button asChild variant="outline">
            <a href={o.homeUrl} target="_blank" rel="noopener noreferrer">
              {t('Open wiki')}
            </a>
          </Button>
        </>
      }
      sections={{
        label: wp ? t('Wiki settings') : t('Wiki'),
        items: wp
          ? settingsTabs
          : [
              { id: 'pages', label: t('Pages'), icon: <FileText aria-hidden="true" /> },
              ...settingsTabs,
              { id: 'tools', label: t('Addresses and guides'), icon: <Link2 aria-hidden="true" /> },
            ],
        current: tab,
        onChange: (k) => {
          setTab(k);
          setEditing(null);
        },
        onReselect: () => setEditing(null),
      }}
      notice={
        <>
          {s && s.enabled === false && <Callout>{t('The wiki is closed to visitors; only people who can write pages see it.')}</Callout>}
          <NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />
        </>
      }
    >
      {wp ? (
        <div className="flxw-side">
          <div>{settings}</div>
          {tools}
        </div>
      ) : (
        settings
      )}
      {tab === 'pages' && editing === null && <PageList t={t} tn={tn} lang={i18n.language} sections={d.flxWikiSections} onEdit={setEditing} onNotice={setNotice} onConfirm={setConfirm} onChanged={changed} />}
      {tab === 'pages' && editing !== null && (
        <Editor
          key={editing}
          t={t}
          id={editing}
          sections={d.flxWikiSections}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            told(text);
            changed();
          }}
          onNotice={setNotice}
          onConfirm={setConfirm}
        />
      )}
      {tab === 'tools' && tools}

      {confirm && (
        <ConfirmDialog
          confirm={{
            ...confirm,
            run: () => {
              confirm.run();
              setConfirm(null);
            },
          }}
          onClose={() => setConfirm(null)}
          cancelLabel={t('Cancel')}
        />
      )}
    </Screen>
  );
}

interface Common {
  t: Translate;
}

/* ------------------------------ settings ------------------------------ */

const valuesOf = (s: Settings) => ({
  enabled: s.enabled ?? true,
  title: s.title ?? '',
  intro: s.intro ?? '',
  base: s.base ?? 'wiki',
  aiLinks: s.aiLinks ?? true,
  editLink: s.editLink ?? true,
  accent: s.accent ?? '',
  width: s.width ?? 'NORMAL',
  nav: s.nav ?? true,
  toc: s.toc ?? true,
  ask: s.ask ?? 'USERS',
  askLimit: String(s.askLimit ?? 20),
});
type Values = ReturnType<typeof valuesOf>;
/** What each section saves. */
const FIELDS: Record<SettingsTab, (keyof Values)[]> = {
  general: ['enabled', 'title', 'intro', 'base', 'aiLinks', 'editLink'],
  look: ['accent', 'width', 'nav', 'toc'],
  ai: ['ask', 'askLimit'],
};
const pick = (from: Values, keys: (keyof Values)[]): Partial<Values> => Object.fromEntries(keys.map((k) => [k, from[k]]));

function SettingsForm({ t, tab, s, o, onSaved, onFail }: Common & { /** null: another section is open. */ tab: SettingsTab | null; s: Settings; o: Screen['flxWikiOverview']; onSaved: () => void; onFail: (e: unknown) => void }) {
  const saved = useMemo(() => valuesOf(s), [s]);
  const [v, setV] = useState(saved);
  const [err, setErr] = useState('');
  const dirtyIn = (keys: (keyof Values)[]) => keys.some((k) => v[k] !== saved[k]);
  useLeaveGuard(dirtyIn(Object.values(FIELDS).flat()));
  // Fresh values from the server replace everything that is not being edited.
  const from = useRef(saved);
  useEffect(() => {
    const before = from.current;
    if (before === saved) return;
    from.current = saved;
    setV((now) => ({ ...now, ...pick(saved, (Object.keys(saved) as (keyof Values)[]).filter((k) => now[k] === before[k])) }));
  }, [saved]);
  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV((old) => ({ ...old, [k]: val }));
  const save = useFlxMutation(FlxWikiSettingsSave, { onError: onFail });
  if (!tab) return null;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    let wiki: FlxSettingsWikiInput;
    if (tab === 'general') {
      wiki = { enabled: v.enabled, title: v.title.trim(), intro: v.intro.trim(), base: v.base.trim().toLowerCase() || 'wiki', aiLinks: v.aiLinks, editLink: v.editLink };
    } else if (tab === 'look') {
      wiki = { accent: v.accent, width: v.width, nav: v.nav, toc: v.toc };
    } else {
      const n = Number.parseInt(v.askLimit, 10);
      wiki = { ask: v.ask, askLimit: Number.isFinite(n) ? Math.max(1, Math.min(500, n)) : 20 };
    }
    save.mutate(
      { input: { wiki } },
      {
        onSuccess: (r) => {
          const p = r.flxSettingsUpdate;
          if (p?.errors.length) return setErr(p.errors.map((x) => x.message).join(' '));
          setErr('');
          // As the server stored them (trimmed, clamped).
          const now = p?.settings?.wiki;
          if (now) setV((old) => ({ ...old, ...pick(valuesOf(now), FIELDS[tab]) }));
          onSaved();
        },
      },
    );
  };
  const title = { general: t('General'), look: t('Appearance'), ai: t('AI') }[tab];

  return (
    <form onSubmit={submit}>
      <Section title={title}>
        {err && <Callout kind="error">{err}</Callout>}
        {tab === 'general' && (
          <>
            <Field layout="row" label={t('Wiki')} group help={t('When closed, wiki addresses, .md and llms.txt return 404 to visitors and leave the sitemap. People who can write pages still see it.')}>
              <Check switch checked={v.enabled} onChange={(x) => set('enabled', x)}>
                {t('Wiki open to visitors')}
              </Check>
            </Field>
            <Field layout="row" id="flxw-title" label={t('Wiki name')}>
              <Input value={v.title} placeholder={o.defaultTitle} onChange={(e) => set('title', e.currentTarget.value)} />
            </Field>
            <Field layout="row" id="flxw-intro" label={t('Intro')} help={t('Used on the wiki home, in the search engine description and in llms.txt.')}>
              <Textarea rows={3} value={v.intro} placeholder={o.defaultIntro} onChange={(e) => set('intro', e.currentTarget.value)} />
            </Field>
            <Field layout="row" label={t('Address')} group help={t('Lowercase letters, digits and hyphens. Old addresses stop working when you change it.')}>
              <span className="flxpp-row flxw-address" dir="ltr">
                <span className="flxpp-code">{o.siteUrl}</span>
                <Input id="flxw-base" className="flxw-base" aria-label={t('Address')} value={v.base} placeholder="wiki" pattern="[a-z0-9\-]+" onChange={(e) => set('base', e.currentTarget.value)} />
                <span className="flxpp-code">/</span>
              </span>
            </Field>
            <Field layout="row" label={t('Page buttons')} group>
              <Check checked={v.aiLinks} onChange={(x) => set('aiLinks', x)}>
                {t('ChatGPT, Claude, Google AI and Perplexity links in the "Ask AI" menu')}
              </Check>
              <Check checked={v.editLink} onChange={(x) => set('editLink', x)}>
                {t('"Edit" button for editors')}
              </Check>
            </Field>
          </>
        )}
        {tab === 'look' && (
          <>
            <Field layout="row" label={t('Accent colour')} group help={t('Links, the selected menu item and accent buttons.')}>
              <Check checked={v.accent === ''} onChange={(x) => set('accent', x ? '' : DEFAULT_ACCENT)}>
                {t('Use the theme colour')}
              </Check>
              {v.accent !== '' && <ColorField aria-label={t('Accent colour')} value={v.accent} fallback={DEFAULT_ACCENT} onValueChange={(x) => set('accent', x || DEFAULT_ACCENT)} />}
            </Field>
            <Field layout="row" label={t('Width')} group>
              <Check radio name="flxw-width" checked={v.width === 'NORMAL'} onChange={() => set('width', 'NORMAL')}>
                {t('Normal')}
              </Check>
              <Check radio name="flxw-width" checked={v.width === 'WIDE'} onChange={() => set('width', 'WIDE')}>
                {t('Wide (for long code and tables)')}
              </Check>
            </Field>
            <Field layout="row" label={t('Page layout')} group>
              <Check checked={v.nav} onChange={(x) => set('nav', x)}>
                {t('Page menu and search on the left')}
              </Check>
              <Check checked={v.toc} onChange={(x) => set('toc', x)}>
                {t('"On this page" (contents) on the right')}
              </Check>
            </Field>
          </>
        )}
        {tab === 'ai' && (
          <>
            {!o.aiInstalled && <Callout kind="info">{t('Flux AI is not installed. Once installed, visitors can use "Ask the wiki", which answers from the wiki content.')}</Callout>}
            {o.aiInstalled && !o.aiReady && <Callout>{t('Flux AI has no key or the Flux Wiki system is off (Flux AI › Connected systems).')}</Callout>}
            <Field layout="row" label={t('Who can ask')} group help={t('Every question counts towards the Flux AI spending limit; keep the hourly limit low with "Everyone".')}>
              {(
                [
                  ['OFF', t('Off')],
                  ['USERS', t('Logged-in users')],
                  ['ALL', t('Everyone (including visitors)')],
                ] as const
              ).map(([k, label]) => (
                <Check key={k} radio name="flxw-ask" checked={v.ask === k} onChange={() => set('ask', k)}>
                  {label}
                </Check>
              ))}
            </Field>
            <Field layout="row" id="flxw-limit" label={t('Hourly question limit')} help={t('per person (unlimited for administrators)')}>
              <Input type="number" min={1} max={500} className="flxpp-short" value={v.askLimit} onChange={(e) => set('askLimit', e.currentTarget.value)} />
            </Field>
          </>
        )}
        <SaveBar label={t('Save')} busy={save.isPending} dirty={dirtyIn(FIELDS[tab])} dirtyLabel={t('Unsaved changes')} />
      </Section>
    </form>
  );
}

/** Where the picker starts when the theme colour is switched off. */
const DEFAULT_ACCENT = '#3b82f6';

/* ------------------------------- tools -------------------------------- */

function Tools({ t, o, onNotice, onChanged }: Common & { o: Screen['flxWikiOverview']; onNotice: (n: Notice) => void; onChanged: () => void }) {
  const imp = useFlxMutation(FlxWikiGuidesImport, {
    onSuccess: (r) => {
      const p = r.flxWikiGuidesImport;
      if (!p?.result) return onNotice({ kind: 'error', text: p?.errors[0]?.message ?? t('The action could not be completed.') });
      onNotice({ kind: 'success', text: t('Guides imported: %1$d new, %2$d updated, %3$d skipped (edited by hand or up to date).', p.result.created, p.result.updated, p.result.skipped) });
      onChanged();
    },
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  const rel = (u: string) => u.replace(/^https?:\/\/[^/]+/, '');
  const urls: [string, ReactNode][] = [
    [t('Wiki'), <Address href={o.homeUrl} text={rel(o.homeUrl)} />],
    ['llms.txt', <Address href={o.llmsUrl} text={'/' + o.base + '/llms.txt'} />],
    ['llms-full.txt', <Address href={o.llmsFullUrl} text={'/' + o.base + '/llms-full.txt'} />],
    [t('Search API'), <Address text={o.searchApi} />],
    ['MCP', o.mcpEnabled ? <Address text={o.mcpTools.join(', ')} /> : t('Flux AI › MCP is off')],
  ];
  return (
    <div className="flxw-tools">
      <Section title={t('Addresses')}>
        <dl className="flxw-urls">
          {urls.map(([label, value]) => (
            <div key={label}>
              <dt className="flxpp-note">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="flxpp-note">{t('Add .md to any page address to get it as Markdown. With Flux SEO installed, a "Wiki" section is added to the site\'s /llms.txt.')}</p>
      </Section>
      <Section title={t('Bundled guides')}>
        <p>
          {t(
            'The plugin ships %d guides: writing plugins and themes, AI-enabled plugins, MCP tools, settings schema, translation, versions and releases. Missing pages are added; pages you have not edited are updated to the new version.',
            o.guideCount,
          )}
        </p>
        <div className="flxpp-row">
          <Button type="button" variant="outline" disabled={imp.isPending} onClick={() => imp.mutate({})}>
            {t('Import / update guides')}
          </Button>
          <span className="flxpp-note">{t('%d published pages.', o.publishedCount)}</span>
        </div>
      </Section>
    </div>
  );
}

function Address({ href, text }: { href?: string; text: string }) {
  const code = (
    <span className="flxpp-mono" dir="ltr">
      {text}
    </span>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {code}
    </a>
  ) : (
    code
  );
}

/* ------------------------------ page list ----------------------------- */

function statusLabel(t: Translate, s: FlxWikiPageStatus): string {
  return { PUBLISH: t('Published'), DRAFT: t('Draft'), PENDING: t('Pending review'), PRIVATE: t('Private') }[s];
}
const STATUS_TONE = { PUBLISH: 'success-light', DRAFT: 'secondary', PENDING: 'warning-light', PRIVATE: 'secondary' } as const;
const TABLE_ID = 'flxw-pages';

function PageList({
  t,
  tn,
  lang,
  sections,
  onEdit,
  onNotice,
  onConfirm,
  onChanged,
}: Common & {
  tn: (single: string, plural: string, n: number, ...args: (string | number)[]) => string;
  lang: string;
  sections: Screen['flxWikiSections'];
  onEdit: (id: number) => void;
  onNotice: (n: Notice) => void;
  onConfirm: (c: Confirm) => void;
  onChanged: () => void;
}) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState<FlxWikiPageStatus | ''>('');
  const [section, setSection] = useState('');
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(() => listPerPage(TABLE_ID, 20));
  useEffect(() => {
    const h = window.setTimeout(() => {
      setTerm(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(h);
  }, [search]);
  const offset = (page - 1) * per;
  const q = useFlxQuery(
    FlxWikiPages,
    { first: per, after: offset > 0 ? btoa('flxo:' + String(offset - 1)) : null, search: term || null, statuses: status ? [status] : null, section: section || null },
    { placeholderData: (old) => old },
  );
  const trash = useFlxMutation(FlxWikiPageTrash, {
    onSuccess: (r) => {
      if (r.flxWikiPageTrash?.errors.length) return onNotice({ kind: 'error', text: r.flxWikiPageTrash.errors[0]?.message ?? '' });
      onNotice({ kind: 'success', text: t('The page was moved to the trash.') });
      onChanged();
    },
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  const list = q.data?.flxWikiPages;
  const rows = list?.nodes ?? [];
  const total = list?.totalCount ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / per));
  // The last row of the last page is gone: show the page before it.
  useEffect(() => {
    if (list && !q.isPlaceholderData && page > pages) setPage(pages);
  }, [list, q.isPlaceholderData, page, pages]);
  const clear = () => {
    setStatus('');
    setSection('');
    setPage(1);
  };
  const columns: DataTableColumn<Row>[] = [
    {
      id: 'title',
      label: t('Title'),
      locked: true,
      minPreset: 'simple',
      className: 'flxw-col-title',
      render: (p) => (
        <span className="flxw-name">
          <Button type="button" variant="link" size={null} onClick={() => onEdit(p.databaseId)}>
            {p.title || t('(no title)')}
          </Button>
          <span className="flxpp-note flxpp-mono" dir="ltr">
            /{p.path}
          </span>
        </span>
      ),
    },
    { id: 'section', label: t('Section'), render: (p) => p.section?.name ?? '—' },
    { id: 'status', label: t('Status'), minPreset: 'simple', render: (p) => <Badge variant={STATUS_TONE[p.status]}>{statusLabel(t, p.status)}</Badge> },
    { id: 'updated', label: t('Updated'), render: (p) => p.modified?.relative ?? '' },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      minPreset: 'simple',
      className: 'flxw-col-actions',
      render: (p) => (
        <span className="flxpp-row is-end">
          {p.status === 'PUBLISH' && (
            <Button asChild variant="outline" size="sm">
              <a href={p.url} target="_blank" rel="noopener noreferrer">
                {t('View')}
              </a>
            </Button>
          )}
          {p.markdownUrl && p.status === 'PUBLISH' && (
            <Button asChild variant="ghost" size="sm">
              <a href={p.markdownUrl} target="_blank" rel="noopener noreferrer">
                .md
              </a>
            </Button>
          )}
          {p.canEdit && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('Trash')}
              title={t('Trash')}
              onClick={() => onConfirm({ text: t('Move this page to the trash?'), action: t('Move to trash'), run: () => trash.mutate({ input: { id: String(p.databaseId) } }) })}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          )}
        </span>
      ),
    },
  ];
  const active = (status ? 1 : 0) + (section ? 1 : 0);
  return (
    <>
      <DataTable<Row>
        id={TABLE_ID}
        label={t('Pages')}
        locale={lang}
        rows={rows}
        rowId={(p) => String(p.databaseId)}
        columns={columns}
        searchActive={term !== ''}
        filtersActive={active > 0}
        busy={q.isFetching}
        header={list && <span className="flxpp-note">{tn('%s page', '%s pages', total, String(total))}</span>}
        status={q.isLoading ? <Loading /> : q.isError ? <Callout kind="error">{q.error.message}</Callout> : rows.length === 0 ? <Empty title={t('No pages found')} /> : undefined}
        pagination={{
          total,
          page,
          per,
          onPage: setPage,
          onPer: (n) => {
            setPer(n);
            setPage(1);
          },
        }}
        toolbar={(visible) => (
          <ListFilters
            id={TABLE_ID}
            locale={lang}
            active={active}
            {...(active ? { onClear: clear } : {})}
            search={
              visible.search && {
                label: t('Search pages…'),
                value: search,
                onChange: setSearch,
                onSubmit: () => {
                  setTerm(search.trim());
                  setPage(1);
                },
                ...(search ? { onClear: () => setSearch('') } : {}),
              }
            }
          >
            {visible.filters && (
              <>
                <Label>
                  {t('Status')}
                  <SelectField
                    aria-label={t('Status')}
                    value={status}
                    onValueChange={(x) => {
                      setStatus(x as FlxWikiPageStatus | '');
                      setPage(1);
                    }}
                  >
                    <SelectOption value="">{t('All statuses')}</SelectOption>
                    {STATUSES.map((s) => (
                      <SelectOption key={s} value={s}>
                        {statusLabel(t, s)}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
                <Label>
                  {t('Section')}
                  <SelectField
                    aria-label={t('Section')}
                    value={section}
                    onValueChange={(x) => {
                      setSection(x);
                      setPage(1);
                    }}
                  >
                    <SelectOption value="">{t('All sections')}</SelectOption>
                    {sections.map((s) => (
                      <SelectOption key={s.databaseId} value={s.slug}>
                        {s.name}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Label>
              </>
            )}
          </ListFilters>
        )}
      />
      <Sections t={t} sections={sections} onNotice={onNotice} onConfirm={onConfirm} onChanged={onChanged} />
    </>
  );
}

/* ------------------------------ sections ------------------------------ */

function Sections({ t, sections, onNotice, onConfirm, onChanged }: Common & { sections: Screen['flxWikiSections']; onNotice: (n: Notice) => void; onConfirm: (c: Confirm) => void; onChanged: () => void }) {
  const [name, setName] = useState('');
  const [orders, setOrders] = useState<Record<number, string>>({});
  const done = (ok: string) => (r: { errors: { message: string }[] } | null | undefined) => {
    if (r?.errors.length) return onNotice({ kind: 'error', text: r.errors.map((e) => e.message).join(' ') });
    onNotice({ kind: 'success', text: ok });
    onChanged();
  };
  const save = useFlxMutation(FlxWikiSectionSave, {
    onSuccess: (r) => done(t('Section saved.'))(r.flxWikiSectionSave),
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  const del = useFlxMutation(FlxWikiSectionDelete, {
    onSuccess: (r) => done(t('Section deleted; its pages stay on the wiki.'))(r.flxWikiSectionDelete),
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  return (
    <Section title={t('Sections')}>
      <p className="flxpp-note">{t('Lower numbers come first on the wiki home and in the menu.')}</p>
      {sections.length > 0 && (
        <ul className="flxpp-list">
          {sections.map((s) => (
            <li key={s.databaseId}>
              <span className="is-main">
                <span>
                  <strong>{s.name}</strong> <Badge variant="secondary">{s.pageCount}</Badge>
                </span>
              </span>
              <Label className="flxpp-row">
                {t('Order')}
                <Input
                  type="number"
                  className="flxw-order"
                  value={orders[s.databaseId] ?? String(s.order)}
                  onChange={(e) => {
                    const v = e.currentTarget.value;
                    setOrders((o) => ({ ...o, [s.databaseId]: v }));
                  }}
                />
              </Label>
              <Button
                type="button"
                variant="outline"
                disabled={save.isPending || orders[s.databaseId] === undefined || orders[s.databaseId] === String(s.order)}
                onClick={() => save.mutate({ input: { id: s.databaseId, name: s.name, order: Number.parseInt(orders[s.databaseId] ?? '0', 10) || 0 } })}
              >
                {t('Save')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('Delete section') + ': ' + s.name}
                title={t('Delete section')}
                onClick={() => onConfirm({ text: t('Delete this section? Its pages stay and move out of any section.'), action: t('Delete section'), run: () => del.mutate({ input: { id: s.databaseId } }) })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flxpp-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) {
            save.mutate({ input: { name: name.trim() } });
            setName('');
          }
        }}
      >
        <Input className="flxw-new" value={name} placeholder={t('New section')} aria-label={t('New section')} onChange={(e) => setName(e.currentTarget.value)} />
        <Button type="submit" variant="outline" disabled={save.isPending || !name.trim()}>
          {t('Add section')}
        </Button>
      </form>
    </Section>
  );
}

/* ------------------------------- editor ------------------------------- */

type Tool = 'h2' | 'h3' | 'b' | 'i' | 'code' | 'pre' | 'link' | 'wiki' | 'ul' | 'note' | 'table';

/** Inserts Markdown around the selection. */
function applyTool(tool: Tool, text: string, a: number, b: number, t: Translate): { text: string; start: number; end: number } {
  const sel = text.slice(a, b);
  const wrap = (l: string, r: string, ph: string) => {
    const mid = sel || ph;
    return { text: text.slice(0, a) + l + mid + r + text.slice(b), start: a + l.length, end: a + l.length + mid.length };
  };
  const line = (prefix: string, ph: string) => {
    const mid = sel || ph;
    const lead = a > 0 && text[a - 1] !== '\n' ? '\n' : '';
    return { text: text.slice(0, a) + lead + prefix + mid + text.slice(b), start: a + lead.length + prefix.length, end: a + lead.length + prefix.length + mid.length };
  };
  switch (tool) {
    case 'h2':
      return line('## ', t('Heading'));
    case 'h3':
      return line('### ', t('Subheading'));
    case 'b':
      return wrap('**', '**', t('text'));
    case 'i':
      return wrap('*', '*', t('text'));
    case 'code':
      return wrap('`', '`', t('code'));
    case 'pre':
      return wrap('\n```\n', '\n```\n', t('code'));
    case 'link':
      return wrap('[', '](https://)', t('link'));
    case 'wiki':
      return wrap('[[', ']]', t('page-slug'));
    case 'ul':
      return line('- ', t('item'));
    case 'note':
      return line('> [!NOTE]\n> ', t('Note'));
    case 'table':
      return wrap('\n| A | B |\n|---|---|\n| ', ' | |\n', '1');
  }
}

const EMPTY = { title: '', slug: '', parent: '0', section: '', status: 'DRAFT' as FlxWikiPageStatus, summary: '', order: '0', markdown: '' };

function Editor({
  t,
  id,
  sections,
  onClose,
  onSaved,
  onNotice,
  onConfirm,
}: Common & {
  id: number | 'new';
  sections: Screen['flxWikiSections'];
  onClose: () => void;
  onSaved: (text: string) => void;
  onNotice: (n: Notice) => void;
  onConfirm: (c: Confirm) => void;
}) {
  const existing = id === 'new' ? null : id;
  const page = useFlxQuery(FlxWikiPageEdit, { id: String(existing ?? 0) }, { enabled: existing !== null });
  const tree = useFlxQuery(FlxWikiTree, {});
  const [f, setF] = useState(EMPTY);
  const [clean, setClean] = useState(EMPTY);
  const [loaded, setLoaded] = useState(existing === null);
  const [view, setView] = useState<'write' | 'preview' | 'split'>('write');
  const [html, setHtml] = useState('');
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const area = useRef<HTMLTextAreaElement | null>(null);
  const p = page.data?.flxWikiPage;
  useEffect(() => {
    if (!loaded && p) {
      const next = { title: p.title, slug: p.slug, parent: String(p.parentId ?? 0), section: p.section?.name ?? '', status: p.status, summary: p.summary, order: String(p.menuOrder), markdown: p.markdown };
      setF(next);
      setClean(next);
      setLoaded(true);
    }
  }, [p, loaded]);
  const dirty = (Object.keys(f) as (keyof typeof f)[]).some((k) => f[k] !== clean[k]);
  useLeaveGuard(dirty);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((o) => ({ ...o, [k]: v }));
  const preview = useFlxMutation(FlxWikiPreview, { onSuccess: (r) => setHtml(r.flxWikiPreview?.rendered?.html ?? ''), onError: () => setHtml('') });
  const previewMutate = preview.mutate;
  useEffect(() => {
    if (view === 'write') return;
    if (!f.markdown.trim()) {
      setHtml('');
      return;
    }
    const h = window.setTimeout(() => previewMutate({ input: { markdown: f.markdown } }), 350);
    return () => window.clearTimeout(h);
  }, [view, f.markdown, previewMutate]);
  const save = useFlxMutation(FlxWikiPageSave, {
    onSuccess: (r) => {
      const res = r.flxWikiPageSave;
      if (res?.errors.length) {
        setFieldErr(Object.fromEntries(res.errors.map((e) => [e.field ?? '', e.message])));
        return onNotice({ kind: 'error', text: res.errors.map((e) => e.message).join(' ') });
      }
      onSaved(t('Page saved.'));
      onClose();
    },
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  const trash = useFlxMutation(FlxWikiPageTrash, {
    onSuccess: () => {
      onSaved(t('The page was moved to the trash.'));
      onClose();
    },
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  if (existing !== null && page.isLoading) return <Loading />;
  if (existing !== null && !p)
    return (
      <Section title={t('Edit wiki page')}>
        <p>{t('Wiki page not found.')}</p>
        <div className="flxpp-row">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Back to pages')}
          </Button>
        </div>
      </Section>
    );

  const parents = (tree.data?.flxWikiTree ?? []).flatMap((g) => g.pages).filter((e) => e.page.databaseId !== existing);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setFieldErr({});
    save.mutate({
      input: {
        id: existing === null ? null : String(existing),
        title: f.title,
        markdown: f.markdown,
        slug: f.slug,
        parentId: Number.parseInt(f.parent, 10) || 0,
        section: f.section,
        summary: f.summary,
        status: f.status,
        menuOrder: Number.parseInt(f.order, 10) || 0,
      },
    });
  };
  const tools: [Tool, ReactNode, string][] = [
    ['h2', <Heading2 aria-hidden="true" />, t('Heading')],
    ['h3', <Heading3 aria-hidden="true" />, t('Subheading')],
    ['b', <Bold aria-hidden="true" />, t('Bold')],
    ['i', <Italic aria-hidden="true" />, t('Italic')],
    ['code', <Code aria-hidden="true" />, t('Inline code')],
    ['pre', <SquareCode aria-hidden="true" />, t('Code block')],
    ['link', <Link aria-hidden="true" />, t('Link')],
    ['wiki', <Brackets aria-hidden="true" />, t('Wiki link')],
    ['ul', <List aria-hidden="true" />, t('List')],
    ['note', <MessageSquareWarning aria-hidden="true" />, t('Callout')],
    ['table', <Table aria-hidden="true" />, t('Table')],
  ];
  const insert = (tool: Tool) => {
    const el = area.current;
    const a = el?.selectionStart ?? f.markdown.length;
    const b = el?.selectionEnd ?? f.markdown.length;
    const r = applyTool(tool, f.markdown, a, b, t);
    set('markdown', r.text);
    window.setTimeout(() => {
      el?.focus();
      el?.setSelectionRange(r.start, r.end);
    }, 0);
  };

  return (
    <form onSubmit={submit}>
      <Section
        title={existing === null ? t('New wiki page') : t('Edit wiki page')}
        actions={
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t('Back to pages')}
          </Button>
        }
      >
        <Field id="flxw-t" label={t('Title')} error={fieldErr.title}>
          <Input required value={f.title} onChange={(e) => set('title', e.currentTarget.value)} />
        </Field>
        <div className="flxw-meta">
          <Field id="flxw-slug" label={t('Short name')} error={fieldErr.slug}>
            <Input value={f.slug} onChange={(e) => set('slug', e.currentTarget.value)} />
          </Field>
          <Field id="flxw-parent" label={t('Parent page')} error={fieldErr.parent}>
            <SearchSelect
              value={f.parent}
              onChange={(x) => set('parent', x)}
              options={[{ value: '0', label: t('(top level)') }, ...parents.map((e) => ({ value: String(e.page.databaseId), label: '— '.repeat(e.depth) + e.page.title }))]}
            />
          </Field>
          <Field id="flxw-section" label={t('Section')} help={t('Only top-level pages need a section.')} error={fieldErr.section}>
            <Input list="flxw-sections" value={f.section} onChange={(e) => set('section', e.currentTarget.value)} />
          </Field>
          <Field id="flxw-status" label={t('Status')} error={fieldErr.status}>
            <SelectField value={f.status} onValueChange={(x) => set('status', x as FlxWikiPageStatus)}>
              {STATUSES.map((s) => (
                <SelectOption key={s} value={s}>
                  {statusLabel(t, s)}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
          <Field id="flxw-order" label={t('Order')}>
            <Input type="number" value={f.order} onChange={(e) => set('order', e.currentTarget.value)} />
          </Field>
        </div>
        <datalist id="flxw-sections">
          {sections.map((s) => (
            <option key={s.databaseId} value={s.name} />
          ))}
        </datalist>
        <Field id="flxw-sum" label={t('Summary')} help={t('One sentence, used as the search engine description. Empty: the first paragraph is used.')} error={fieldErr.summary}>
          <Textarea rows={2} value={f.summary} onChange={(e) => set('summary', e.currentTarget.value)} />
        </Field>
        <div className="flxw-ed">
          <div className="flxpp-row is-between">
            <Segmented
              aria-label={t('Content')}
              value={view}
              onValueChange={setView}
              options={[
                { value: 'write', label: t('Write') },
                { value: 'preview', label: t('Preview') },
                { value: 'split', label: t('Side by side') },
              ]}
            />
            <div className="flxpp-row flxw-tools-row">
              {tools.map(([k, icon, title]) => (
                <Button key={k} type="button" variant="ghost" size="icon-sm" title={title} aria-label={title} onClick={() => insert(k)} disabled={view === 'preview'}>
                  {icon}
                </Button>
              ))}
            </div>
          </div>
          <div className={'flxw-edbody is-' + view}>
            {view !== 'preview' && (
              <Textarea
                ref={area}
                className="flxw-md"
                spellCheck
                value={f.markdown}
                aria-label={t('Content')}
                placeholder={t('Write Markdown. ## Heading, ```php code```, [[page-slug]] wiki link, > [!NOTE] callout.')}
                onChange={(e) => set('markdown', e.currentTarget.value)}
              />
            )}
            {view !== 'write' && <div className="flxw-preview" dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />}
          </div>
          <p className="flxpp-note">
            {t('Markdown: GitHub flavour (tables, code blocks). Wiki links [[slug]] or [[slug|label]]. Callouts: > [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]. Do not repeat the title in the content.')}
          </p>
        </div>
        <SaveBar label={t('Save')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')}>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          {p?.status === 'PUBLISH' && (
            <Button asChild variant="outline">
              <a href={p.url} target="_blank" rel="noopener noreferrer">
                {t('View')}
              </a>
            </Button>
          )}
          {p?.editUrl && (
            <Button asChild variant="outline">
              <a href={p.editUrl}>{t('WordPress editor')}</a>
            </Button>
          )}
          {existing !== null && p?.canEdit && (
            <Button
              type="button"
              variant="destructive"
              disabled={trash.isPending}
              onClick={() => onConfirm({ text: t('Move this page to the trash?'), action: t('Move to trash'), run: () => trash.mutate({ input: { id: String(existing) } }) })}
            >
              {t('Trash')}
            </Button>
          )}
        </SaveBar>
      </Section>
    </form>
  );
}
