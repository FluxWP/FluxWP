// FluxWP Panel › Packages. Same screen in wp-admin (wp-embed) and the FluxWP app; every read and write goes
// through the FluxWP Panel GraphQL operations (plugins/flx-setup/graphql/operations). Connection card, tabs with counts, search, "only updates", the package table (select,
// install / update, change version, automatic updates, details), bulk actions, "update all", the step log,
// the backup strip and the update history.
import {
  Badge, Button, Card, Dialog, DialogContent, DialogHeader, DialogTitle, Input, SelectField, SelectOption,
  Sheet, SheetContent, SheetHeader, SheetTitle, Tabs, TabsContent, TabsList, TabsTrigger, Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@fluxwp/ui/reui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { flxStoreGet, flxStoreKey, flxStoreSet } from '@fluxwp/graphql';
import { flxQueryKey, useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { useFlxStoreNote } from '@fluxwp/graphql/screen';
import {
  FlxSetupAutoUpdateSet,
  FlxSetupCheck,
  FlxSetupGoogleCardDismiss,
  FlxSetupGoogleCards,
  FlxSetupManage,
  FlxSetupOverview,
  FlxSetupPackages,
  FlxSetupPlan,
  FlxSetupSettingsScreen,
  FlxSetupStepRun,
} from '@fluxwp/graphql/operations';
import type { FlxSetupOverviewQuery, FlxSetupPackagesQuery, FlxSetupPackageTab, FlxSetupPlanQuery, FlxSetupStepKind } from '@fluxwp/graphql/types';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import { Check, DataTable, Loading, Modal, Screen, TableFilters, emptyGroup, listPerPage, ruleCount, tablePredicate,
  tableText, type DataTableColumn, type TableField } from '@fluxwp/ui';
import { ConnectionForm } from './ConnectionForm';
import { useHost } from '../host';
import { History } from './History';
import { errorText, NoticeBar, SetupProvider, Switch, useSetup, type Notice } from './shared';

type PlanStep = FlxSetupPlanQuery['flxSetupPlan'][number];
type Row = FlxSetupPackagesQuery['flxSetupPackages']['nodes'][number];
type Overview = FlxSetupOverviewQuery['flxSetupOverview'];
type StepState = 'wait' | 'run' | 'ok' | 'err';
interface RunStep {
  kind: FlxSetupStepKind;
  name: string;
  state: StepState;
  lines: { ok: boolean; text: string }[];
}
interface Run {
  title: string;
  steps: RunStep[];
  finished: boolean;
  hidden: boolean;
  failed: number;
}
type Confirm = { text: string; action: string; danger?: boolean; run: () => void };

// Match the package service's accent-insensitive search, including Turkish i.
const normalizeSearch = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ı/g, 'i');

const TABS: FlxSetupPackageTab[] = ['ALL', 'FLUX', 'PLUGINS', 'THEMES', 'CORE'];

/** Rows per table request (the server's page limit). wp-admin prints the first pages with the same variables (flxk_packages_preload). */
const PAGE = 50;
type RowsFilter = { tab: FlxSetupPackageTab; query: string; onlyUpdates: boolean };
const pageVars = (f: RowsFilter, after: string | null) => ({ tab: f.tab, search: f.query || null, onlyUpdates: f.onlyUpdates || null, first: PAGE, after });

/**
 * The table pages already in the page-wide store (printed by wp-admin, or prefetched by the navigator). Only the
 * first pages may be there (the navigator preloads one): they still show at once, marked stale (at 0) so the
 * whole table is fetched in the background instead of a skeleton.
 */
function storedRows(f: RowsFilter): { rows: Row[]; at: number } | undefined {
  const rows: Row[] = [];
  let at = Infinity;
  let after: string | null = null;
  for (let i = 0; i < 40; i++) {
    const e = flxStoreGet(flxStoreKey(FlxSetupPackages.id, pageVars(f, after)));
    if (!e || !e.at) return rows.length ? { rows, at: 0 } : undefined;
    const r = (e.data as FlxSetupPackagesQuery).flxSetupPackages;
    rows.push(...r.nodes);
    at = Math.min(at, e.at);
    if (!r.pageInfo.hasNextPage) return { rows, at };
    after = r.pageInfo.endCursor ?? null;
  }
  return undefined;
}

export function PackagesScreen() {
  return (
    <SetupProvider>
      <Packages />
    </SetupProvider>
  );
}

const catalogId = 'setup-catalog';
type Translate = ReturnType<typeof useSetup>['t'];

function catalogFields(t: Translate, locale: string): TableField<Row>[] {
  return [
    { id: 'name', label: t('Package'), type: 'text', read: r => r.name },
    { id: 'installed', label: t('Installed'), type: 'text', read: r => r.installed },
    { id: 'latest', label: t('Latest version'), type: 'text', read: r => r.latest },
    { id: 'auto', label: t('Auto-update'), type: 'option',
      read: r => r.autoUpdate.mode === 'UNAVAILABLE' || (!r.installed && r.autoUpdate.mode !== 'LOCKED') ? ''
        : r.autoUpdate.mode === 'OFF' ? 'off' : 'on',
      options: [{ value: 'on', label: t('On') }, { value: 'off', label: t('Off') }] },
    { id: 'status', label: t('Status'), type: 'option', read: r => r.state, options: [
      { value: 'CURRENT', label: t('Up to date') }, { value: 'MISSING', label: t('Not installed') },
      { value: 'UPDATE', label: t('Update available') },
    ] },
    { id: 'dependencies', label: tableText(locale).dependencies, type: 'number', read: r => r.requires.length },
  ];
}

function Packages() {
  const { t, tn, client, scope, locale, refresh } = useSetup();
  const host = useHost();
  const [tab, setTab] = useState<FlxSetupPackageTab>('ALL');
  const [search, setSearch] = useState('');
  const query = search.trim();
  const labels = tableText(locale);
  const fields = useMemo(() => catalogFields(t, locale), [t, locale]);
  const [rules, setRules] = useState(emptyGroup);
  const [quick, setQuick] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(() => listPerPage(catalogId));
  const [sort, setSort] = useState<{ key: string; direction: 'ASC' | 'DESC' }>({ key: 'name', direction: 'ASC' });
  const [onlyUpdates, setOnlyUpdates] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activate, setActivate] = useState(true);
  const [bulkOp, setBulkOp] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false);
  const autoChecked = useRef(false);
  const autoRun = useRef(false);

  // The screen already retrieves the complete catalog. Keep one cache entry for
  // all tabs and search terms instead of downloading the same rows on each change.
  const overview = useFlxQuery(FlxSetupOverview, { search: null });
  const filter: RowsFilter = { tab: 'ALL', query: '', onlyUpdates: false };
  const [seed] = useState(() => scope === 'wp' ? storedRows(filter) : undefined);
  useFlxStoreNote(scope === 'wp' ? flxStoreKey(FlxSetupPackages.id, pageVars(filter, null)) : undefined);
  const rowsQ = useQuery({
    queryKey: flxQueryKey(scope, FlxSetupPackages, filter),
    // Printed by wp-admin: the table shows at once; the screen's own update check refreshes it.
    ...(seed ? { initialData: seed.rows, initialDataUpdatedAt: seed.at } : {}),
    staleTime: 30_000,
    // The server pages the table (50 at most); the screen shows it whole.
    queryFn: async ({ signal }): Promise<Row[]> => {
      const out: Row[] = [];
      let after: string | null = null;
      for (let i = 0; i < 40; i++) {
        const vars = pageVars(filter, after);
        const r: FlxSetupPackagesQuery = await client.request(FlxSetupPackages, vars, { signal });
        if (scope === 'wp') flxStoreSet(flxStoreKey(FlxSetupPackages.id, vars), r);
        out.push(...r.flxSetupPackages.nodes);
        if (!r.flxSetupPackages.pageInfo.hasNextPage) break;
        after = r.flxSetupPackages.pageInfo.endCursor;
      }
      return out;
    },
  });

  const fail = (e: unknown) => setNotice({ kind: 'error', text: errorText(e, t('The action could not be completed.')) });
  const afterChange = (restart = false) => {
    host.refreshCounts?.();
    return refresh(restart);
  };

  const check = useFlxMutation(FlxSetupCheck, {
    // The result is shown under the button (classic "Last check: … · result" line), not as a notice.
    onSuccess: () => {
      autoRun.current = false;
      void afterChange();
    },
    onError: fail,
  });

  // The page checks for updates once by itself when the last check is not recent. It waits for the table: the check
  // asks the update server and keeps a PHP worker busy for a while, and the table request must not queue behind it.
  const tableReady = rowsQ.isSuccess && !rowsQ.isFetching;
  useEffect(() => {
    if (!autoChecked.current && tableReady && overview.data?.flxSetupOverview?.autoCheck) {
      autoChecked.current = true;
      autoRun.current = true;
      check.mutate({});
    }
  }, [overview.data, check, tableReady]);

  const matches = useMemo(() => {
    const needle = normalizeSearch(query);
    const all = rowsQ.data ?? [];
    if (!needle) return all;
    return all.filter((r) => normalizeSearch([
      r.name, r.subtitle, r.author, ...(r.group === 'FLUX' ? ['fluxwp', r.category] : []),
    ].join(' ')).includes(needle));
  }, [query, rowsQ.data]);
  const baseRows = useMemo(() => matches.filter(r => tab === 'ALL' || tab === r.group), [matches, tab]);
  const activeQuick = Object.entries(quick).filter(([, value]) => value.trim()).length;
  const rows = useMemo(() => {
    const include = tablePredicate(fields, { join: 'and', items: [rules, ...fields.map(f => ({
      field: f.id, op: f.type === 'text' ? 'contains' as const : 'is' as const, values: [quick[f.id] ?? ''],
    }))] }, locale);
    const list = baseRows.filter(r => (!onlyUpdates || r.state === 'UPDATE') && include(r));
    const field = fields.find(f => f.id === sort.key);
    if (!field) return list;
    const collator = new Intl.Collator(locale.replace('_', '-'), { numeric: true, sensitivity: 'base' });
    const display = (r: Row) => {
      const v = String(field.read(r) ?? '');
      return field.options?.find(x => x.value === v)?.label ?? v;
    };
    return list.sort((a, b) => (sort.direction === 'ASC' ? 1 : -1) * collator.compare(display(a), display(b)));
  }, [baseRows, fields, rules, locale, onlyUpdates, quick, sort]);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(rows.length / per)));
  const pageRows = rows.slice((currentPage - 1) * per, currentPage * per);
  const byKey = useMemo(() => new Map(rows.map((r) => [r.key, r])), [rows]);
  const o = overview.data?.flxSetupOverview;
  // Classic: with no connection and no FluxWP package listed, the connection form is shown on the page.
  const showForm = !!o && o.connection.state !== 'CONNECTED' && !!o.settingsUrl && !(o.tabs.find((x) => x.tab === 'FLUX')?.count ?? 0);
  const settingsQ = useFlxQuery(FlxSetupSettingsScreen, {}, { enabled: showForm });

  // Keep only the selection that is still in the table.
  useEffect(() => {
    setSelected((old) => {
      const next = new Set([...old].filter((k) => byKey.has(k)));
      return next.size === old.size ? old : next;
    });
  }, [byKey]);

  const split = (keys: Iterable<string>) => {
    const slugs: string[] = [];
    const wpKeys: string[] = [];
    for (const k of keys) {
      const r = byKey.get(k);
      if (!r) continue;
      if (r.group === 'FLUX') slugs.push(r.key);
      else wpKeys.push(r.key);
    }
    return { slugs, wpKeys };
  };
  const todo = [...selected].filter((k) => {
    const r = byKey.get(k);
    return r && (r.canUpdate || r.canInstall);
  });

  /** Steps that failed in the last run, for "Retry failed ones". */
  const [retry, setRetry] = useState<{ title: string; steps: PlanStep[] } | null>(null);

  /** Runs planned steps one request per step, with a live log. */
  const runSteps = async (title: string, plan: PlanStep[]) => {
    const label = (s: PlanStep) => ({ kind: s.kind, name: s.why ? t('%1$s (needed by %2$s)', s.name, s.why) : s.name });
    const steps: RunStep[] = plan.map((s) => ({ ...label(s), state: 'wait', lines: [] }));
    const failedSteps: PlanStep[] = [];
    const show = (finished: boolean) => setRun({ title, steps: steps.map((s) => ({ ...s, lines: [...s.lines] })), finished, hidden: false, failed: failedSteps.length });
    setRetry(null);
    show(false);
    for (let i = 0; i < plan.length; i++) {
      const s = plan[i]!;
      steps[i]!.state = 'run';
      show(false);
      try {
        const r = (await client.request(FlxSetupStepRun, { input: { kind: s.kind, slug: s.slug, id: s.id || null, version: s.version || null } })).flxSetupStepRun;
        const ok = !!r && r.ok && !r.errors.length;
        steps[i]!.state = ok ? 'ok' : 'err';
        steps[i]!.lines = r?.lines ?? r?.errors.map((e) => ({ ok: false, text: e.message })) ?? [];
        if (!ok) failedSteps.push(s);
      } catch (e) {
        steps[i]!.state = 'err';
        steps[i]!.lines = [{ ok: false, text: t('The server did not respond (%s). Check the history and system checks.', errorText(e, '')) }];
        failedSteps.push(s);
      }
      show(false);
    }
    show(true);
    setRetry(failedSteps.length ? { title, steps: failedSteps } : null);
    setNotice({ kind: failedSteps.length ? 'warning' : 'success', text: t('Done: %1$d succeeded, %2$d failed.', plan.length - failedSteps.length, failedSteps.length) });
  };

  /** Runs the steps the server plans for a selection. */
  const runPlan = async (title: string, vars: { slugs?: string[]; wpKeys?: string[]; all?: boolean; activate?: boolean }) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const plan = (await client.request(FlxSetupPlan, vars)).flxSetupPlan;
      if (!plan.length) {
        setNotice({ kind: 'success', text: t('Nothing to do.') });
        return;
      }
      await runSteps(title, plan);
      setSelected(new Set());
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
      void afterChange();
    }
  };

  /** Runs only the steps that failed last time, in the same order. */
  const retryFailed = async () => {
    if (busy || !retry) return;
    setBusy(true);
    setNotice(null);
    try {
      await runSteps(retry.title, retry.steps);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
      void afterChange();
    }
  };

  const manage = useFlxMutation(FlxSetupManage, {
    onSuccess: (r) => {
      const p = r.flxSetupManage;
      if (!p) return fail(null);
      if (p.errors.length) return fail(new Error(p.errors[0]?.message));
      setSelected(new Set());
      setBulkOp('');
      setNotice({ kind: p.failed?.length ? 'warning' : 'success', text: p.summary ?? '' });
      void afterChange(true);
    },
    onError: fail,
  });
  const auto = useFlxMutation(FlxSetupAutoUpdateSet, {
    onSuccess: (r) => (r.flxSetupAutoUpdateSet?.errors.length ? fail(new Error(r.flxSetupAutoUpdateSet.errors[0]?.message)) : void afterChange(true)),
    onError: fail,
  });

  const applyBulk = () => {
    const op = bulkOp.toUpperCase() as 'ACTIVATE' | 'DEACTIVATE' | 'DELETE' | 'AUTO_ON' | 'AUTO_OFF';
    // Automatic updates exist only for installed packages: rows still to be installed are left out, not reported as skipped.
    const isAuto = op === 'AUTO_ON' || op === 'AUTO_OFF';
    const { slugs, wpKeys } = split([...selected].filter((k) => byKey.get(k)?.canManage && (!isAuto || byKey.get(k)?.installed)));
    if (!slugs.length && !wpKeys.length) return setNotice({ kind: 'warning', text: t('Nothing to do.') });
    const go = () => manage.mutate({ input: { op, slugs, wpKeys } });
    if (op === 'DELETE') {
      setConfirm({ text: t('Delete these packages from the site? Their files will be removed. %s', ''), action: t('Delete'), danger: true, run: go });
    } else go();
  };

  const updateAll = () => runPlan(t('Update all'), { all: true, activate });
  const installSelected = () => {
    const { slugs, wpKeys } = split(todo);
    void runPlan(t('Install / update selected'), { slugs, wpKeys, activate });
  };
  const installOne = (r: Row) => runPlan(r.canUpdate ? t('Updating %s…', r.name) : t('Installing %s…', r.name), r.group === 'FLUX' ? { slugs: [r.key], activate: true } : { wpKeys: [r.key] });
  const changeVersion = (r: Row, version: string) =>
    setConfirm({
      text: t('Install version %2$s of %1$s?', r.name, version),
      action: t('Install this version'),
      run: () => {
        setBusy(true);
        setRun({ title: t('Changing the version of %s (backup first)…', r.name), steps: [{ kind: 'VERSION', name: `${r.name} ${version}`, state: 'run', lines: [] }], finished: false, hidden: false, failed: 0 });
        client
          .request(FlxSetupStepRun, { input: { kind: 'VERSION', slug: r.key, id: null, version } })
          .then((res) => {
            const p = res.flxSetupStepRun;
            const ok = !!p && p.ok && !p.errors.length;
            setRun({
              title: t('Changing the version of %s (backup first)…', r.name),
              steps: [{ kind: 'VERSION', name: `${r.name} ${version}`, state: ok ? 'ok' : 'err', lines: p?.lines ?? [] }],
              finished: true,
              hidden: false,
              failed: ok ? 0 : 1,
            });
            setNotice({ kind: ok ? 'success' : 'warning', text: t('Done: %1$d succeeded, %2$d failed.', ok ? 1 : 0, ok ? 0 : 1) });
          })
          .catch(fail)
          .finally(() => {
            setBusy(false);
            void afterChange();
          });
      },
    });

  const previewRow = preview ? byKey.get(preview) : undefined;
  const count = (n: number) => n.toLocaleString(locale);

  if (overview.isLoading && !o) return <Loading />;
  if (overview.isError && !o) {
    return (
      <div className="flxk-app flx-reui">
        <div className="flxk-notice is-error">{overview.error.message || t('The action could not be completed.')}</div>
      </div>
    );
  }

  const columns: DataTableColumn<Row>[] = fields.filter(f => f.id !== 'dependencies').map(field => {
    const change = (v: string) => { setQuick({ ...quick, [field.id]: v }); setPage(1); };
    const value = quick[field.id] ?? '';
    const filter = field.options ? (
      <SelectField aria-label={field.label} value={value} onValueChange={change}>
        <SelectOption value="">{labels.allValues}</SelectOption>
        {field.options.map(x => <SelectOption key={x.value} value={x.value}>{x.label}</SelectOption>)}
      </SelectField>
    ) : <Input type="search" aria-label={field.label} placeholder={field.label} value={value} onChange={e => change(e.target.value)} />;
    return { id: field.id, label: field.label, sortKey: field.id, filter,
      group: ['installed', 'latest'].includes(field.id) ? labels.versions : labels.details,
      locked: field.id === 'status', minPreset: field.id === 'auto' ? 'standard' : 'simple',
      className: 'flxk-col-' + field.id,
      render: r => {
        switch (field.id) {
          case 'name': return <PackageName r={r} t={t} onPreview={() => setPreview(r.key)} />;
          case 'installed': return <span>
              {r.installed || '—'}
              {r.installed && !r.active && r.kind !== 'FLUX_THEME' && r.kind !== 'WP_THEME' && r.kind !== 'WP_TRANSLATIONS' && r.kind !== 'WP_CORE' && (
                <>
                  <br />
                  <small className="flxk-bad">{t('Inactive')}</small>
                </>
              )}
            </span>;
          case 'latest': return <span>
              {r.latest}
              {r.released && (
                <>
                  <br />
                  <small className="flxk-muted">{r.released.label}</small>
                </>
              )}
            </span>;
          case 'auto': return <PackageAuto r={r} t={t} onAuto={on => r.autoUpdate.type && r.autoUpdate.id && auto.mutate({ input: { type: r.autoUpdate.type, id: r.autoUpdate.id, on } })} />;
          default: return <PackageActions r={r} t={t} busy={busy} backupReady={!!o?.backup.ready} onInstall={() => void installOne(r)} onVersion={v => changeVersion(r, v)} />;
        }
      },
    };
  });
  const updateTotal = o?.updateCount ?? 0;
  const checked = check.isPending ? null : check.data?.flxSetupCheck;
  // Classic: the FluxWP list could not be fetched → a note row on top of the table (WordPress rows still listed).
  const fluxMissing = !!o && o.connection.state !== 'CONNECTED' && !query && !onlyUpdates && !activeQuick && !ruleCount(rules) && (tab === 'ALL' || tab === 'FLUX') && !(o.tabs.find((x) => x.tab === 'FLUX')?.count ?? 0);
  const canManage = [...selected].some((k) => byKey.get(k)?.canManage);
  const sections = TABS.map((id) => {
    const info = o?.tabs.find(item => item.tab === id);
    const items = id === 'ALL' ? matches : matches.filter(r => r.group === id);
    const total = query || !info ? items.length : info.count;
    const updates = query || !info ? items.filter(r => r.state === 'UPDATE').length : info.updates;
    return { id, label: (info?.label ?? id) + ' ' + count(total), badge: updates ? count(updates) : null };
  });

  return (
    <Screen
      className="flxk-app flx-reui"
      width="wide"
      sections={{ current: tab, onChange: id => { setTab(id); setPage(1); }, label: t('Filter packages'), items: sections }}
      icon={host.appIcon}
      title={t('Packages')}
      subtitle={t('Setup wizard, presets and FluxWP package updates')}
      actions={
        <div className="flxk-head">
          <Button variant="outline" type="button" className="flxk-btn flxk-head__check" disabled={check.isPending || busy} onClick={() => check.mutate({})}>
            {check.isPending && <span className="flxk-spin" aria-hidden="true" />}
            {check.isPending ? t('Checking…') : t('Check for updates')}
          </Button>
          <span className={'flxk-checked' + (checked ? (checked.ok ? ' is-ok' : ' is-err') : '')}>
            {checked?.checkedLabel || o?.connection.checkedLabel}
            {checked?.summary ? ' · ' + checked.summary : ''}
          </span>
        </div>
      }
    >
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      {rowsQ.isError && <div className="flxk-notice is-error" role="alert">{rowsQ.error.message}</div>}
      <GoogleCards t={t} />

      {run && (
        <RunLog
          run={run}
          t={t}
          onToggle={() => setRun({ ...run, hidden: !run.hidden })}
          onClose={() => {
            setRun(null);
            setRetry(null);
          }}
          onRetry={run.finished && retry && !busy ? () => void retryFailed() : undefined}
        />
      )}

      {o && o.connection.state !== 'CONNECTED' && <StatusCard o={o} t={t} checking={check.isPending || busy} onCheck={() => check.mutate({})} />}
      {o?.failingSources.map((f) => (
        <div key={f.name} className="flxk-strip is-err">
          <span className="dashicons dashicons-warning" aria-hidden="true" />
          <span>{t('Could not reach %1$s: %2$s Its packages are shown from the last known data.', f.name, f.error.replace(/\.$/, '') + '.')}</span>
          {o.settingsUrl && <a href={o.settingsUrl + '#flxu-sources'}>{t('Sources')}</a>}
        </div>
      ))}

      {showForm && settingsQ.data && <ConnectionForm s={settingsQ.data.flxSetupSettings} onNotice={setNotice} />}

      {fluxMissing && <p className="flxk-empty-msg">
        {t('The package list could not be fetched. Check the server address and key (if any) in Settings and press "Test connection".')}
      </p>}
      <DataTable<Row> id={catalogId} label={t('Packages')} locale={locale} columns={columns}
        rows={pageRows} rowId={r => r.key} rowClassName={r => 'flxk-row is-' + r.state.toLowerCase() + (selected.has(r.key) ? ' is-sel' : '')}
        busy={busy} tableClassName="flxk-catalog"
        status={!rows.length ? rowsQ.isLoading ? <Loading /> : <p role="status">{t('Nothing matches this filter.')}</p> : null}
        header={<><strong>{t('Packages')} · {count(rows.length)} / {count(baseRows.length)}</strong>
          <Button type="button" size="sm" disabled={busy || !updateTotal} onClick={() => void updateAll()}>
            {t('Update all (%s)', count(updateTotal))}
          </Button></>}
        summary={[
          { label: labels.allValues, value: count(baseRows.length) },
          { label: t('Up to date'), value: count(baseRows.filter(r => r.state === 'CURRENT').length) },
          { label: t('Not installed'), value: count(baseRows.filter(r => r.state === 'MISSING').length) },
          { label: t('Update available'), value: count(baseRows.filter(r => r.state === 'UPDATE').length),
            active: onlyUpdates, onClick: () => { setOnlyUpdates(!onlyUpdates); setPage(1); } },
        ]}
        columnFilters={{ count: activeQuick, clear: () => { setQuick({}); setPage(1); } }}
        expand={{ label: r => r.name, available: r => !!r.requires.length, render: r => <Dependencies r={r} t={t} /> }}
        sort={{ ...sort, onChange: key => { setSort({ key, direction: sort.key === key && sort.direction === 'ASC' ? 'DESC' : 'ASC' }); setPage(1); } }}
        pagination={{ total: rows.length, per, page: currentPage, onPage: setPage, onPer: n => { setPer(n); setPage(1); } }}
        searchActive={!!search} filtersActive={!!rules.items.length || onlyUpdates}
        toolbar={tools => <div className="flxk-filter">
          {tools.search && <label className="flxk-search">
            <Search aria-hidden />
            <Input type="search" value={search} placeholder={t('Search plugins and themes…')} aria-label={t('Search plugins and themes')}
              onChange={e => { setSearch(e.target.value); setPage(1); }} onKeyDown={e => { if (e.key === 'Escape') setSearch(''); }} />
          </label>}
          {tools.filters && <TableFilters fields={fields} locale={locale} value={rules} onChange={next => { setRules(next); setPage(1); }} />}
          <Check className="flxk-check-label" checked={onlyUpdates} onChange={on => { setOnlyUpdates(on); setPage(1); }}>{t('Only updates')}</Check>
        </div>}
        selection={{ selected, onChange: setSelected, label: r => r.name, allowed: r => r.canUpdate || r.canInstall || r.canManage,
          actions: (
            <div className="flxk-toolbar" role="group" aria-label={t('Bulk actions')}>
              <Badge variant="secondary" radius="full">{tn('%s package', '%s packages', selected.size, count(selected.size))}</Badge>
              <span className="flxk-spacer" />
              <Check className="flxk-act" checked={activate} onChange={setActivate}>{t('Activate installed')}</Check>
              <Button variant="outline" type="button" className="flxk-btn" disabled={busy || !todo.length} onClick={installSelected}>
                {t('Install / update selected')}
              </Button>
              <span className="flxk-bulk">
                <SelectField value={bulkOp} aria-label={t('Bulk action')} onValueChange={setBulkOp}>
                  <SelectOption value="">{t('Bulk actions')}</SelectOption>
                  <SelectOption value="activate">{t('Activate')}</SelectOption>
                  <SelectOption value="deactivate">{t('Deactivate')}</SelectOption>
                  <SelectOption value="delete">{t('Delete')}</SelectOption>
                  <SelectOption value="auto_on">{t('Turn on automatic updates')}</SelectOption>
                  <SelectOption value="auto_off">{t('Turn off automatic updates')}</SelectOption>
                </SelectField>
                <Button variant="outline" type="button" className="flxk-btn" disabled={!bulkOp || !canManage || manage.isPending} onClick={applyBulk}>
                  {t('Apply')}
                </Button>
              </span>
            </div>
          ),
        }}
      />

      {o && <BackupStrip o={o} t={t} onInstall={() => runPlan(t('Install Flux Backup'), { slugs: ['flx-backup'], activate: true })} onActivate={() => runPlan(t('Activate'), { slugs: ['flx-backup'], activate: true })} />}

      <History t={t} tn={tn} locale={locale} notify={setNotice} />

      {previewRow && <Preview row={previewRow} rows={rows} t={t} locale={locale} change={setPreview} onClose={() => setPreview(null)} />}
      {confirm && (
        <Modal title={confirm.action} onClose={() => setConfirm(null)}>
          <p className="flxk-confirm">{confirm.text}</p>
          <div className="flxk-modal-actions">
            <Button variant="outline" type="button" className="flxk-btn" onClick={() => setConfirm(null)}>
              {t('Cancel')}
            </Button>
            <Button variant="default"
              type="button"
              className={'flxk-btn ' + (confirm.danger ? 'is-danger' : 'is-primary')}
              onClick={() => {
                confirm.run();
                setConfirm(null);
              }}
            >
              {confirm.action}
            </Button>
          </div>
        </Modal>
      )}
      <span className="flxk-sr" aria-live="polite">
        {tn('%s package', '%s packages', rows.length, count(rows.length))}
      </span>
    </Screen>
  );
}

function StatusCard({ o, t, checking, onCheck }: { o: Overview; t: ReturnType<typeof useSetup>['t']; checking: boolean; onCheck: () => void }) {
  const c = o.connection;
  return (
    <div className={'flxk-status is-' + c.state.toLowerCase()}>
      <span className="flxk-dot" aria-hidden="true" />
      <div className="flxk-status__body">
        <strong className="flxk-status__title">{c.title}</strong>
        <span>{c.message}</span>
        {c.checked && <small className="flxk-muted">{t('Last check: %s', c.checked.relative)}</small>}
      </div>
      <Button variant="outline" type="button" className="flxk-btn flxk-head__check" disabled={checking} onClick={onCheck}>
        {t('Test connection')}
      </Button>
    </div>
  );
}

/** Optional Google setup cards (Google Site Kit, Google for WooCommerce): install, or "Not needed" to close site-wide. */
function GoogleCards({ t }: { t: ReturnType<typeof useSetup>['t'] }) {
  const q = useFlxQuery(FlxSetupGoogleCards, {});
  const [closed, setClosed] = useState<string[]>([]);
  const dismiss = useFlxMutation(FlxSetupGoogleCardDismiss, {});
  const cards = (q.data?.flxSetupGoogleCards ?? []).filter((c) => !closed.includes(c.id));
  if (!cards.length) return null;
  return (
    <>
      {cards.map((c) => (
        <div key={c.id} className="flx-raw">
          <div className="notice flxk-gcard">
            <div className="flxk-gcard__body">
              <h2>{c.title}</h2>
              <p>{c.text}</p>
            </div>
            <div className="flxk-gcard__act">
              <Button variant="ghost" size={null}
                type="button"
                className="button flxk-gcard__skip"
                onClick={() => {
                  setClosed((x) => [...x, c.id]);
                  dismiss.mutate({ input: { id: c.id } });
                }}
              >
                {t('Not needed')}
              </Button>
              <a className="flxk-btn is-primary" href={c.installUrl}>
                {c.button}
              </a>
            </div>
          </div>
        </div>
      ))}
    </>
  );
}

function BackupStrip({ o, t, onInstall, onActivate }: { o: Overview; t: ReturnType<typeof useSetup>['t']; onInstall: () => void; onActivate: () => void }) {
  return (
    <>
      <p className="flxk-wplink">
        <a href={o.wordpressUpdatesUrl}>{t('WordPress updates')}</a>
      </p>
      {o.backup.ready ? (
        <div className="flxk-strip is-ok">
          <span className="dashicons dashicons-shield" aria-hidden="true" />
          <span>{t('A backup is taken before every update (Flux Backup).')}</span>
          <a href={o.backupUrl}>{t('Backups')}</a>
        </div>
      ) : (
        <div className="flxk-strip is-warn">
          <span className="dashicons dashicons-warning" aria-hidden="true" />
          <span>{t('No backup before updates: the Flux Backup plugin is not installed or active.')}</span>
          {o.backup.activatable && (
            <Button variant="ghost" size={null} type="button" className="flxk-linkbtn" onClick={onActivate}>
              {t('Activate')}
            </Button>
          )}
          {!o.backup.activatable && o.backup.installable && (
            <Button variant="ghost" size={null} type="button" className="flxk-linkbtn" onClick={onInstall}>
              {t('Install Flux Backup')}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function RunLog({ run, t, onToggle, onClose, onRetry }: { run: Run; t: ReturnType<typeof useSetup>['t']; onToggle: () => void; onClose: () => void; onRetry?: () => void }) {
  const done = run.steps.filter((s) => s.state === 'ok' || s.state === 'err').length;
  const current = run.steps.find((s) => s.state === 'run');
  const stepText = (s: RunStep) => {
    switch (s.kind) {
      case 'INSTALL':
        return t('Installing %s…', s.name);
      case 'WPORG':
        return t('Installing %s from wordpress.org…', s.name);
      case 'ACTIVATE':
        return t('Activating %s…', s.name);
      case 'UPDATE':
        return t('Updating %s (backup first)…', s.name);
      case 'VERSION':
        return t('Changing the version of %s (backup first)…', s.name);
      default:
        return t('Updating %s…', s.name);
    }
  };
  return (
    <div className="flxk-log" role="status">
      <div className="flxk-log__head">
        {!run.finished && <span className="flxk-spin" aria-hidden="true" />}
        <strong>{run.finished ? t('Done: %1$d succeeded, %2$d failed.', run.steps.length - run.failed, run.failed) : current ? stepText(current) : t('Working, please stay on this page…')}</strong>
        <span className="flxk-muted">{t('%1$d of %2$d', Math.min(done + (run.finished ? 0 : 1), run.steps.length), run.steps.length)}</span>
        <span className="flxk-spacer" />
        {onRetry && (
          <Button variant="outline" size="sm" type="button" className="flxk-btn is-small" onClick={onRetry}>
            {t('Retry failed ones')}
          </Button>
        )}
        <Button variant="ghost" size={null} type="button" className="flxk-linkbtn" onClick={onToggle}>
          {run.hidden ? t('Show log') : t('Hide log')}
        </Button>
        {run.finished && (
          <Button variant="ghost" size={null} type="button" className="flxk-linkbtn" onClick={onClose}>
            {t('Dismiss')}
          </Button>
        )}
      </div>
      <div className="flxk-log__bar">
        <span style={{ width: `${run.steps.length ? Math.round((done / run.steps.length) * 100) : 0}%` }} />
      </div>
      {!run.finished && <p className="flxk-muted flxk-log__stay">{t('Stay on this page until it finishes')}</p>}
      {!run.hidden && (
        <ol className="flxk-log__lines">
          {run.steps.map((s, i) => (
            <li key={i} className={'is-' + s.state}>
              <span className="flxk-log__mark" aria-hidden="true">
                {s.state === 'ok' ? '✓' : s.state === 'err' ? '✕' : s.state === 'run' ? '…' : '·'}
              </span>
              <span>
                {s.state === 'wait' ? t('Queued') + ': ' : ''}
                {stepText(s)}
                {s.lines.map((l, j) => (
                  <small key={j} className={l.ok ? 'flxk-muted' : 'flxk-bad'}>
                    {l.text}
                  </small>
                ))}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function PackageName({ r, t, onPreview }: { r: Row; t: Translate; onPreview: () => void }) {
  const [iconBad, setIconBad] = useState(false);
  const hue = useMemo(() => [...r.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7), [r.name]);
  return (
        <div className="flxk-pkg">
          {r.iconUrl && !iconBad ? <img loading="lazy" decoding="async" src={r.iconUrl} width={40} height={40} alt="" onError={() => setIconBad(true)} /> : <PkgPlaceholder row={r} hue={hue} />}
          <div className="flxk-pkg__main">
            <strong>
              <Button variant="ghost" size={null} type="button" className="flxk-name" onClick={onPreview} aria-haspopup="dialog">
                {r.name}
              </Button>
            </strong>
            {r.tags.length > 0 && (
              <span className="flxk-tags">
                {r.tags.map((tag) => (
                  <Badge variant="outline" key={tag.label + tag.kind} className={'flxk-tag is-' + tag.kind}>
                    {tag.label}
                  </Badge>
                ))}
              </span>
            )}
            {r.subtitle && r.kind === 'WP_TRANSLATIONS' && r.state === 'UPDATE' && <small className="flxk-muted">{r.subtitle}</small>}
            {r.showSource && (
              <small className="flxk-muted">
                {t('Source: %s', r.sourceName)}
                {r.sourceCount > 1 && ' · ' + t('available from %d sources', r.sourceCount)}
              </small>
            )}
            {r.sourceNote && <small className="flxk-muted">{r.sourceNote}</small>}
            {r.requires.length > 0 && (
              <small className="flxk-muted">
                {t('Requires:')}{' '}
                {r.requires.map((d, i) => (
                  <span
                    key={d.slug}
                    className={'flxk-req ' + (d.state === 'ACTIVE' ? 'is-ok' : 'is-missing')}
                    title={d.state === 'ACTIVE' ? t('Active') : d.state === 'INACTIVE' ? t('Installed, inactive') : t('Not installed')}
                  >
                    {i > 0 && ', '}
                    {d.name}
                    {d.state === 'ACTIVE' && ' ✓'}
                  </span>
                ))}
              </small>
            )}
          </div>
        </div>
      );
}

function PackageAuto({ r, t, onAuto }: { r: Row; t: Translate; onAuto: (on: boolean) => void }) {
  const a = r.autoUpdate;
  return (<>
        {a.mode === 'UNAVAILABLE' || (!r.installed && a.mode !== 'LOCKED') ? (
          <span className="flxk-muted" title={r.installed ? t('Automatic updates are turned off for this site.') : undefined}>
            —
          </span>
        ) : a.mode === 'LOCKED' ? (
          <span className="flxk-auto is-locked" title={t('On for all FluxWP packages (FluxWP Panel › Settings).')}>
            <Switch checked disabled label={t('On')} onChange={() => undefined} />
            {t('On')}
          </span>
        ) : (
          <span className="flxk-auto">
            <Switch checked={a.mode === 'ON'} disabled={!a.canChange} label={r.name} onChange={onAuto} />
            {a.mode === 'ON' ? t('On') : t('Off')}
          </span>
        )}
      </>);
}

function PackageActions({ r, t, busy, backupReady, onInstall, onVersion }: {
  r: Row; t: Translate; busy: boolean; backupReady: boolean; onInstall: () => void; onVersion: (v: string) => void;
}) {
  const [ver, setVer] = useState(r.versions[0]?.version ?? '');
  const [open, setOpen] = useState(false);
  const date = (x: { label: string } | null) => (x ? x.label : '');
  return (<div className="flxk-action-list">
        {r.state === 'UPDATE' ? (
          <>
            <Badge variant="warning-light" radius="full" className="flxk-badge is-update">{t('Update available')}</Badge>
            {r.canUpdate && (
              <Button variant="outline" size="sm" type="button" className="flxk-btn is-small" disabled={busy} onClick={onInstall}>
                {t('Update')}
              </Button>
            )}
          </>
        ) : r.state === 'CURRENT' ? (
          <Badge variant="success-light" radius="full" className="flxk-badge is-ok">{t('Up to date')}</Badge>
        ) : (
          <>
            <Badge variant="secondary" radius="full" className="flxk-badge">{t('Not installed')}</Badge>
            {r.canInstall && (
              <Button variant="outline" size="sm" type="button" className="flxk-btn is-small" disabled={busy} onClick={onInstall}>
                {t('Install')}
              </Button>
            )}
          </>
        )}
        {r.installed && r.canChangeVersion && r.versions.length > 0 && (
          <div className="flxk-ver">
            <Button variant="ghost" size={null} type="button" className="flxk-linkbtn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
              {t('Change version')}
            </Button>
            {open && (
              <Dialog open onOpenChange={setOpen}>
                <DialogContent className="flxk-version" aria-describedby={undefined}>
                  <DialogHeader><DialogTitle>{r.name} · {t('Change version')}</DialogTitle></DialogHeader>
                  <SelectField value={ver} aria-label={t('Version')} onValueChange={setVer}>
                    {r.versions.map((v) => (
                      <SelectOption key={v.version} value={v.version}>
                        {v.version}
                        {v.released ? ' · ' + date(v.released) : ''}
                        {v.older ? ' · ' + t('older') : ''}
                      </SelectOption>
                    ))}
                  </SelectField>
                  <Button variant="outline" size="sm"
                    type="button"
                    className="flxk-btn is-small"
                    disabled={busy || !ver}
                    onClick={() => {
                      setOpen(false);
                      onVersion(ver);
                    }}
                  >
                    {t('Install this version')}
                  </Button>
                  <p className="flxk-muted">{backupReady ? t('A backup is taken first.') : t('Flux Backup is not installed: no backup will be taken.')}</p>
                </DialogContent>
              </Dialog>
            )}
          </div>
        )}
      </div>);
}

function Dependencies({ r, t }: { r: Row; t: Translate }) {
  return <Table className="flxk-dependencies">
    <TableHeader><TableRow><TableHead>{t('Package')}</TableHead><TableHead>{t('Status')}</TableHead></TableRow></TableHeader>
    <TableBody>{r.requires.map(dep => <TableRow key={dep.slug}>
      <TableCell>{dep.name}</TableCell>
      <TableCell>{dep.state === 'ACTIVE' ? t('Active') : dep.state === 'INACTIVE' ? t('Installed, inactive') : t('Not installed')}</TableCell>
    </TableRow>)}</TableBody>
  </Table>;
}

function Preview({ row: r, rows, locale, change, t, onClose }: {
  row: Row; rows: Row[]; locale: string; change: (key: string) => void; t: Translate; onClose: () => void;
}) {
  const s = tableText(locale);
  const index = rows.indexOf(r);
  const move = (i: number) => { setShot(0); change(rows[i]!.key); };
  const [shot, setShot] = useState(0);
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent panelSize="md" className="flxk-detail" aria-describedby={undefined}>
        <SheetHeader>
          <div className="flxk-detail-nav">
            <small>{r.key}</small>
            <Button variant="outline" size="icon-sm" aria-label={s.prevRecord} disabled={index <= 0} onClick={() => move(index - 1)}><ChevronUp /></Button>
            <span>{(index + 1).toLocaleString(locale)} / {rows.length.toLocaleString(locale)}</span>
            <Button variant="outline" size="icon-sm" aria-label={s.nextRecord} disabled={index >= rows.length - 1} onClick={() => move(index + 1)}><ChevronDown /></Button>
          </div>
          <SheetTitle>{r.name}</SheetTitle>
        </SheetHeader>
        <Tabs defaultValue="overview" key={r.key}>
          <TabsList variant="line" aria-label={s.details}>
            <TabsTrigger value="overview">{s.overview}</TabsTrigger>
            {r.versions.length > 0 && <TabsTrigger value="versions">{s.versions}</TabsTrigger>}
            {r.requires.length > 0 && <TabsTrigger value="deps">{s.dependencies}</TabsTrigger>}
          </TabsList>
          <TabsContent value="deps"><Dependencies r={r} t={t} /></TabsContent>
          <TabsContent value="versions">
            <Table>
              <TableHeader><TableRow><TableHead>{t('Version')}</TableHead><TableHead>{t('Status')}</TableHead></TableRow></TableHeader>
              <TableBody>{r.versions.map(v => <TableRow key={v.version}>
                <TableCell>{v.version}<br /><small>{v.released?.label}</small></TableCell>
                <TableCell>{v.version === r.installed ? t('Installed') : v.older ? t('older') : '—'}</TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </TabsContent>
          <TabsContent value="overview" className="flxk-preview">
          <p>{r.description || t('A short overview is not available yet.')}</p>
          {r.images.length > 0 ? (
            <div className="flxk-preview__shots">
              <img src={r.images[shot]} alt={t('Preview image %d', shot + 1)} />
              {r.images.length > 1 && (
                <div className="flxk-preview__thumbs" aria-label={t('Example screenshots')}>
                  {r.images.map((src, i) => (
                    <Button variant="ghost" size={null} key={src} type="button" className={i === shot ? 'is-active' : ''} onClick={() => setShot(i)} aria-label={t('Preview image %d', i + 1)}>
                      <img src={src} alt="" />
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="flxk-muted">{t('No preview images are available yet.')}</p>
          )}
          <dl className="flxk-preview__meta">
            {r.info.map((i) => (
              <div key={i.label}>
                <dt>{i.label}</dt>
                <dd>{i.value}</dd>
              </div>
            ))}
          </dl>
          {r.website && (
            <p>
              <a href={r.website} target="_blank" rel="noopener noreferrer">
                {t('Open on website')}
              </a>{' '}
              <span className="flxk-muted">{t('For full details and more examples, visit the website.')}</span>
            </p>
          )}
          </TabsContent>
        </Tabs>
        <div className="flxk-modal-actions">
          <Button variant="outline" type="button" className="flxk-btn" onClick={onClose}>{t('Close preview')}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Classic placeholders: WordPress logo, translation icon, plugin / theme icon for FluxWP packages, a letter for the rest. */
function PkgPlaceholder({ row: r, hue }: { row: Row; hue: number }) {
  const dash = r.kind === 'WP_CORE' ? 'wordpress' : r.kind === 'WP_TRANSLATIONS' ? 'translation' : r.group === 'FLUX' ? (r.kind === 'FLUX_THEME' ? 'admin-appearance' : 'admin-plugins') : '';
  if (dash) return <span className={'flxk-pkg__ph is-icon dashicons dashicons-' + dash} aria-hidden="true" />;
  return (
    <span className="flxk-pkg__ph" style={{ ['--flxk-h' as string]: hue }} aria-hidden="true">
      {r.name.charAt(0)}
    </span>
  );
}
