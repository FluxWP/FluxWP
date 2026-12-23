// Flux Block Editor › dashboard. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and
// write goes through the Flux Block Editor GraphQL operations (plugins/flx-blocks/graphql/operations).
// Blocks, editor widths, admin bar and the design
// library around the editor: linked libraries, sharing and a pattern browser with live previews.
// The block editor itself is not here; it stays in WordPress.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Blocks as BlocksIcon, LibraryBig, Settings2 } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxBlocksBlockTypeSetActive,
  FlxBlocksDashboard,
  FlxBlocksLibraryPatterns,
  FlxBlocksLibraryShare,
  FlxBlocksLibraryShareUpdate,
  FlxBlocksLibrarySourceAdd,
  FlxBlocksLibrarySourceRemove,
  FlxBlocksPatternPreview,
  FlxBlocksSettingsUpdate,
} from '@fluxwp/graphql/operations';
import type {
  FlxBlocksBlockTypeRowFragment,
  FlxBlocksDashboardQuery,
  FlxBlocksEditorWidthMode,
  FlxBlocksPatternRowFragment,
  FlxBlocksSettingsFieldsFragment,
  FlxBlocksSourceRowFragment,
} from '@fluxwp/graphql/types';
import { Check, Loading, Screen } from '@fluxwp/ui';
import { Badge, Button, Card, CardContent, CardFooter, CardHeader, CardTitle, DialogFooter, Field, Input, SaveBar, Segmented, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Callout, ConfirmDialog, NoticeBar, PanelDialog, Section, useLeaveGuard, type PanelConfirm, type PanelNotice } from '../panelParts';
import { translator, type Translate } from './i18n';
import './blocks.css';

type Notice = PanelNotice;
type Confirm = PanelConfirm;
type Tab = 'blocks' | 'library' | 'settings';
const MODES: FlxBlocksEditorWidthMode[] = ['SMALL', 'LARGE', 'FULL_WIDTH'];

const errText = (e: unknown, t: Translate) => (e instanceof Error && e.message ? e.message : t('The action could not be completed.'));

export function BlocksScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Dashboard />
    </FlxGraphQLProvider>
  );
}

function Dashboard() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  const q = useFlxQuery(FlxBlocksDashboard, {});
  const [tab, setTab] = useState<Tab>(host.startPage === 'library' ? 'library' : 'blocks');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <div className="flxbk-app flxpp-app flx-reui"><Callout kind="error">{q.error?.message || t('The action could not be completed.')}</Callout></div>;
  const d = q.data;
  const showSettings = d.flxBlocksSettings.showAdminBarSetting || d.flxBlocksSettings.editorWidth !== null;
  const icon = { blocks: BlocksIcon, library: LibraryBig, settings: Settings2 };
  const section = (id: Tab, label: string) => {
    const I = icon[id];
    return { id, label, icon: <I aria-hidden="true" /> };
  };

  return (
    <Screen
      className="flxbk-app flxpp-app flx-reui"
      icon={host.appIcon}
      title={t('Flux Block Editor')}
      actions={
        <Button asChild variant="outline">
          <a href={d.flxBlocksSettings.styleLibraryUrl} onClick={(e) => { e.preventDefault(); host.openUrl(d.flxBlocksSettings.styleLibraryUrl); }}>
            {t('Style Library')}
          </a>
        </Button>
      }
      sections={{
        label: t('Flux Block Editor'),
        items: [section('blocks', t('Blocks')), section('library', t('Design library')), ...(showSettings ? [section('settings', t('Settings'))] : [])],
        current: tab,
        onChange: setTab,
      }}
      notice={<NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />}
    >
      {tab === 'blocks' && <Blocks types={d.flxBlocksBlockTypes} t={t} onNotice={setNotice} />}
      {tab === 'library' && <Library data={d} t={t} onNotice={setNotice} onConfirm={setConfirm} />}
      {tab === 'settings' && <Settings settings={d.flxBlocksSettings} t={t} onNotice={setNotice} />}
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

function Blocks({ types, t, onNotice }: { types: FlxBlocksBlockTypeRowFragment[]; t: Translate; onNotice: (n: Notice) => void }) {
  const host = useHost();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const set = useFlxMutation(FlxBlocksBlockTypeSetActive, {
    onSuccess: (r) => {
      const p = r.flxBlocksBlockTypeSetActive;
      if (!p || p.errors.length || !p.blockType) return onNotice({ kind: 'error', text: p?.errors[0]?.message ?? t('The action could not be completed.') });
      const bt = p.blockType;
      qc.setQueryData<FlxBlocksDashboardQuery>(flxQueryKey(scope, FlxBlocksDashboard, {}), (old) =>
        old && { ...old, flxBlocksBlockTypes: old.flxBlocksBlockTypes.map((o) => (o.slug === bt.slug ? bt : o)) },
      );
      onNotice({ kind: 'success', text: bt.active ? t('Activated') : t('Deactivated') });
    },
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t) }),
  });
  return (
    <div className="flxbk-grid">
      {types.map((b) => (
        <Card key={b.slug} size="sm" className="flxbk-item">
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              {b.name}
            </CardTitle>
          </CardHeader>
          <CardContent className="flxbk-item__text">{b.description}</CardContent>
          <CardFooter className="flxpp-row">
            {b.active ? (
              <Badge variant="success-light">{t('Active')}</Badge>
            ) : (
              <Button type="button" size="sm" disabled={set.isPending} onClick={() => set.mutate({ input: { slug: b.slug, active: true } })}>
                {set.isPending && set.variables?.input.slug === b.slug ? t('Activating…') : t('Activate')}
              </Button>
            )}
            {b.link && b.linkText && (
              <Button asChild variant="outline" size="sm">
                <a href={b.link} onClick={(e) => { e.preventDefault(); host.openUrl(b.link ?? ''); }}>
                  {b.linkText}
                </a>
              </Button>
            )}
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

function Settings({ settings, t, onNotice }: { settings: FlxBlocksSettingsFieldsFragment; t: Translate; onNotice: (n: Notice) => void }) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const w = settings.editorWidth;
  const [bar, setBar] = useState(settings.showHeadersInAdminBar);
  const widthOf = () => ({ enabled: w?.enabled ?? true, small: String(w?.small ?? 750), large: String(w?.large ?? 1140), postDefault: w?.postDefault ?? 'SMALL', pageDefault: w?.pageDefault ?? 'SMALL' });
  const [width, setWidth] = useState(widthOf);
  const widthDirty = JSON.stringify(width) !== JSON.stringify(widthOf());
  const barDirty = bar !== settings.showHeadersInAdminBar;
  useLeaveGuard(widthDirty || barDirty);
  const save = useFlxMutation(FlxBlocksSettingsUpdate, {
    onSuccess: (r) => {
      const p = r.flxBlocksSettingsUpdate;
      if (!p || p.errors.length || !p.settings) return onNotice({ kind: 'error', text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      const s = p.settings;
      qc.setQueryData<FlxBlocksDashboardQuery>(flxQueryKey(scope, FlxBlocksDashboard, {}), (old) => old && { ...old, flxBlocksSettings: s });
      onNotice({ kind: 'success', text: t('Settings saved.') });
    },
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t) }),
  });
  const modeLabel = (m: FlxBlocksEditorWidthMode) => (m === 'SMALL' ? t('Small') : m === 'LARGE' ? t('Large') : t('Fullwidth'));
  const submitWidth = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ input: { editorWidth: { enabled: width.enabled, small: Number.parseInt(width.small, 10) || 0, large: Number.parseInt(width.large, 10) || 0, postDefault: width.postDefault, pageDefault: width.pageDefault } } });
  };
  return (
    <>
      {w && (
        <form onSubmit={submitWidth}>
          <Section title={t('Editor Max Widths')}>
            <p className="flxpp-note">{t('Match the editor width to your sites width.')}</p>
            {w.contentWidth > 0 && <Callout kind="info">{t('Note: The current active themes "content_width" is set to:') + ' ' + String(w.contentWidth) + 'px'}</Callout>}
            {(['small', 'large'] as const).map((k) => (
              <Field key={k} layout="row" id={'flxbk-' + k} label={k === 'small' ? t('Small Template') : t('Large Template')} group>
                <span className="flxpp-row">
                  <Input className="flxpp-short" type="number" min={200} max={4000} aria-label={k === 'small' ? t('Small Template') : t('Large Template')} value={width[k]} onChange={(e) => setWidth({ ...width, [k]: e.target.value })} />
                  <span className="flxpp-note">{t('px')}</span>
                </span>
              </Field>
            ))}
            {(['postDefault', 'pageDefault'] as const).map((k) => {
              const label = k === 'postDefault' ? t('Post default') : t('Page Default');
              return (
                <Field key={k} layout="row" label={label} group>
                  <Segmented aria-label={label} value={width[k]} onValueChange={(v) => setWidth({ ...width, [k]: v })} options={MODES.map((m) => ({ value: m, label: modeLabel(m) }))} />
                </Field>
              );
            })}
            <Field layout="row" label={t('Enable Editor Width')} group help={t('Allows for changes to the editor width on per page/post basis with preset defaults.')}>
              <Check switch aria-label={t('Enable Editor Width')} checked={width.enabled} onChange={(v) => setWidth({ ...width, enabled: v })} />
            </Field>
            <SaveBar label={t('Save Changes')} busy={save.isPending} dirty={widthDirty} />
          </Section>
        </form>
      )}
      {settings.showAdminBarSetting && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate({ input: { showHeadersInAdminBar: bar } });
          }}
        >
          <Section title={t('Admin Bar')}>
            <Check switch checked={bar} onChange={setBar}>
              {t('Show Block Headers in Admin Bar')}
            </Check>
            <SaveBar label={t('Save Changes')} busy={save.isPending} dirty={barDirty} />
          </Section>
        </form>
      )}
    </>
  );
}

function Library({ data, t, onNotice, onConfirm }: { data: FlxBlocksDashboardQuery; t: Translate; onNotice: (n: Notice) => void; onConfirm: (c: Confirm) => void }) {
  const admin = data.flxViewer.canManageOptions;
  return (
    <>
      <Patterns sources={data.flxBlocksLibrarySources} t={t} onNotice={onNotice} />
      <Sources sources={data.flxBlocksLibrarySources} admin={admin} t={t} onNotice={onNotice} onConfirm={onConfirm} />
      {admin && <Share t={t} onNotice={onNotice} onConfirm={onConfirm} />}
    </>
  );
}

function Patterns({ sources, t, onNotice }: { sources: FlxBlocksSourceRowFragment[]; t: Translate; onNotice: (n: Notice) => void }) {
  const [source, setSource] = useState('');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [typed, setTyped] = useState('');
  const [refresh, setRefresh] = useState(false);
  const [more, setMore] = useState<{ nodes: FlxBlocksPatternRowFragment[]; after: string | null; next: boolean } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const { client } = useGraphQL();
  const [open, setOpen] = useState<FlxBlocksPatternRowFragment | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setSearch(typed.trim()), 300);
    return () => clearTimeout(id);
  }, [typed]);
  useEffect(() => setMore(null), [source, category, search]);
  const vars = { source: source || null, category: category || null, search: search || null, first: 24, refresh: refresh || null };
  const q = useFlxQuery(FlxBlocksLibraryPatterns, vars);
  useEffect(() => {
    if (q.isFetched) setRefresh(false);
  }, [q.isFetched]);
  const lib = q.data?.flxBlocksLibrary;
  const nodes = [...(lib?.patterns.nodes ?? []), ...(more?.nodes ?? [])];
  const hasNext = more ? more.next : (lib?.patterns.pageInfo.hasNextPage ?? false);
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const r = await client.request(FlxBlocksLibraryPatterns, { ...vars, refresh: null, after: more ? more.after : (lib?.patterns.pageInfo.endCursor ?? null) });
      const page = r.flxBlocksLibrary.patterns;
      setMore({ nodes: [...(more?.nodes ?? []), ...page.nodes], after: page.pageInfo.endCursor, next: page.pageInfo.hasNextPage });
    } catch (e) {
      onNotice({ kind: 'error', text: errText(e, t) });
    } finally {
      setLoadingMore(false);
    }
  };
  return (
    <Section title={t('Design library')}>
      <p className="flxpp-note">{t('Patterns of this site (theme, presets, My patterns) and of linked libraries. Insert them from the Design library button in the editor.')}</p>
      <div className="flxbk-filters">
        <SelectField
          aria-label={t('Library')}
          value={source}
          onValueChange={(v) => {
            setSource(v);
            setCategory('');
          }}
        >
          <SelectOption value="">{t('This site')}</SelectOption>
          {sources.map((s) => (
            <SelectOption key={s.id} value={s.id}>
              {s.name}
            </SelectOption>
          ))}
        </SelectField>
        <SelectField aria-label={t('Category')} value={category} onValueChange={setCategory}>
          <SelectOption value="">{t('All categories')}</SelectOption>
          {(lib?.categories ?? []).map((c) => (
            <SelectOption key={c.slug} value={c.slug}>
              {c.label + ' (' + String(c.count) + ')'}
            </SelectOption>
          ))}
        </SelectField>
        <Input type="search" aria-label={t('Search patterns')} placeholder={t('Search patterns')} value={typed} onChange={(e) => setTyped(e.target.value)} />
        {source && (
          <Button type="button" variant="outline" disabled={q.isFetching} onClick={() => setRefresh(true)}>
            {t('Refresh')}
          </Button>
        )}
      </div>
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <Callout kind="error">{errText(q.error, t)}</Callout>
      ) : nodes.length === 0 ? (
        <p className="flxpp-note">{t('No patterns found.')}</p>
      ) : (
        <>
          <p className="flxpp-note">{t('%s patterns', String(lib?.patterns.totalCount ?? nodes.length))}</p>
          <ul className="flxbk-patterns">
            {nodes.map((p) => (
              <li key={p.id}>
                <Button type="button" variant="outline" size={null} className="flxbk-pattern" onClick={() => setOpen(p)}>
                  <strong>{p.title}</strong>
                  {p.description && <span className="flxpp-note">{p.description}</span>}
                  <span className="flxpp-note flxpp-mono">{p.id}</span>
                </Button>
              </li>
            ))}
          </ul>
          {hasNext && (
            <div className="flxpp-row">
              <Button type="button" variant="outline" disabled={loadingMore} onClick={() => void loadMore()}>
                {t('Show more')}
              </Button>
            </div>
          )}
        </>
      )}
      {open && <Preview pattern={open} t={t} onNotice={onNotice} onClose={() => setOpen(null)} />}
    </Section>
  );
}

function Preview({ pattern, t, onNotice, onClose }: { pattern: FlxBlocksPatternRowFragment; t: Translate; onNotice: (n: Notice) => void; onClose: () => void }) {
  const q = useFlxQuery(FlxBlocksPatternPreview, { id: pattern.id, source: pattern.source });
  const [copied, setCopied] = useState(false);
  const p = q.data?.flxBlocksPattern;
  // The preview runs in a sandboxed frame with no scripts: the pattern's own CSS and HTML only.
  const doc = p ? '<!doctype html><html><head><meta charset="utf-8"><base target="_blank">' + p.rendered.headHtml + '</head><body>' + p.rendered.html + '</body></html>' : '';
  const copy = () => {
    if (!p) return;
    void navigator.clipboard?.writeText(p.content).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => onNotice({ kind: 'error', text: t('The action could not be completed.') }),
    );
  };
  return (
    <PanelDialog title={pattern.title} className="flxbk-preview" onClose={onClose}>
      {q.isLoading ? (
        <Loading />
      ) : !p ? (
        <Callout kind="error">{q.error ? errText(q.error, t) : t('Pattern not found.')}</Callout>
      ) : (
        <>
          <iframe className="flxbk-frame" title={pattern.title} sandbox="" srcDoc={doc} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={copy}>
              {copied ? t('Copied') : t('Copy block markup')}
            </Button>
            <Button type="button" onClick={onClose}>
              {t('Close')}
            </Button>
          </DialogFooter>
        </>
      )}
    </PanelDialog>
  );
}

function Sources({ sources, admin, t, onNotice, onConfirm }: { sources: FlxBlocksSourceRowFragment[]; admin: boolean; t: Translate; onNotice: (n: Notice) => void; onConfirm: (c: Confirm) => void }) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const [form, setForm] = useState({ url: '', name: '', key: '' });
  const [fieldError, setFieldError] = useState('');
  const put = (list: FlxBlocksSourceRowFragment[]) =>
    qc.setQueryData<FlxBlocksDashboardQuery>(flxQueryKey(scope, FlxBlocksDashboard, {}), (old) => old && { ...old, flxBlocksLibrarySources: list });
  const add = useFlxMutation(FlxBlocksLibrarySourceAdd, {
    onSuccess: (r) => {
      const p = r.flxBlocksLibrarySourceAdd;
      if (!p) return onNotice({ kind: 'error', text: t('The action could not be completed.') });
      if (p.errors.length) return setFieldError(p.errors.map((e) => e.message).join(' '));
      put(p.sources);
      setForm({ url: '', name: '', key: '' });
      setFieldError('');
      onNotice({ kind: 'success', text: t('Library added.') });
    },
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t) }),
  });
  const remove = useFlxMutation(FlxBlocksLibrarySourceRemove, {
    onSuccess: (r) => {
      const p = r.flxBlocksLibrarySourceRemove;
      if (!p || p.errors.length) return onNotice({ kind: 'error', text: t('The action could not be completed.') });
      put(p.sources);
      onNotice({ kind: 'success', text: t('Library removed.') });
    },
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t) }),
  });
  return (
    <Section title={t('Linked libraries')}>
      <p className="flxpp-note">{t('Add other Flux sites by address (and key) to use their patterns here.')}</p>
      {sources.length ? (
        <ul className="flxpp-list">
          {sources.map((s) => (
            <li key={s.id}>
              <div className="is-main">
                <span className="flxpp-row">
                  <strong>{s.name}</strong>
                  {s.hasKey && <Badge variant="secondary">{t('Key saved')}</Badge>}
                </span>
                <span className="flxpp-note">{s.url}</span>
              </div>
              {admin && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={t('Remove') + ': ' + s.name}
                  onClick={() => onConfirm({ text: t('Remove this library?'), action: t('Remove'), run: () => remove.mutate({ input: { id: s.id } }) })}
                >
                  {t('Remove')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="flxpp-note">{t('No linked libraries yet.')}</p>
      )}
      {admin && (
        <form
          className="flxpp-stack"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate({ input: { url: form.url.trim(), name: form.name.trim() || null, key: form.key.trim() || null } });
          }}
        >
          <Field layout="row" label={t('Site address')} error={fieldError}>
            <Input className="flxpp-medium" type="url" required placeholder="https://" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          </Field>
          <Field layout="row" label={t('Name (optional)')}>
            <Input className="flxpp-medium" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field layout="row" label={t('Library key (optional)')}>
            <Input className="flxpp-medium" type="password" autoComplete="off" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} />
          </Field>
          <div className="flxpp-row">
            <Button type="submit" disabled={add.isPending}>
              {add.isPending ? t('Checking…') : t('Add library')}
            </Button>
          </div>
        </form>
      )}
    </Section>
  );
}

function Share({ t, onNotice, onConfirm }: { t: Translate; onNotice: (n: Notice) => void; onConfirm: (c: Confirm) => void }) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const q = useFlxQuery(FlxBlocksLibraryShare, {});
  const [copied, setCopied] = useState('');
  const update = useFlxMutation(FlxBlocksLibraryShareUpdate, {
    onSuccess: (r) => {
      const s = r.flxBlocksLibraryShareUpdate?.share;
      if (!s) return onNotice({ kind: 'error', text: t('The action could not be completed.') });
      qc.setQueryData(flxQueryKey(scope, FlxBlocksLibraryShare, {}), { flxBlocksLibraryShare: s });
      onNotice({ kind: 'success', text: t('Settings saved.') });
    },
    onError: (e) => onNotice({ kind: 'error', text: errText(e, t) }),
  });
  const s = q.data?.flxBlocksLibraryShare;
  const copy = (v: string, what: string) =>
    void navigator.clipboard?.writeText(v).then(() => {
      setCopied(what);
      setTimeout(() => setCopied(''), 1500);
    });
  return (
    <Section title={t('Share this library')}>
      <p className="flxpp-note">{t('Other Flux sites can add this site\'s patterns with the address and key below.')}</p>
      {!s ? (
        <Loading />
      ) : (
        <>
          <Field layout="row" label={t('Sharing')} group>
            <Check switch aria-label={t('Share this library')} checked={s.enabled} disabled={update.isPending} onChange={(v) => update.mutate({ input: { enabled: v } })} />
          </Field>
          {s.enabled && (
            <>
              <Field layout="row" label={t('Site address')} group>
                <div className="flxpp-row">
                  <Input className="flxpp-medium" readOnly aria-label={t('Site address')} value={s.url} onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" variant="outline" onClick={() => copy(s.url, 'url')}>
                    {copied === 'url' ? t('Copied') : t('Copy')}
                  </Button>
                </div>
              </Field>
              <Field layout="row" label={t('Library key')} group>
                <div className="flxpp-row">
                  <Input className="flxpp-medium flxpp-mono" readOnly aria-label={t('Library key')} value={s.key} onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" variant="outline" onClick={() => copy(s.key, 'key')}>
                    {copied === 'key' ? t('Copied') : t('Copy')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={update.isPending}
                    onClick={() => onConfirm({ text: t('Make a new key? Sites using the old key lose access.'), action: t('New key'), run: () => update.mutate({ input: { regenerateKey: true } }) })}
                  >
                    {t('New key')}
                  </Button>
                </div>
              </Field>
            </>
          )}
        </>
      )}
    </Section>
  );
}
