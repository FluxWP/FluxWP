// Flux AI › Tools: every tool the chat and MCP can call; switch on/off (bulk), settle name clashes.
import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FlxAiToolPick, FlxAiTools, FlxAiToolsUpdate } from '@fluxwp/graphql/operations';
import type { FlxAiToolRowFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Check, DataTable, ListFilters, Loading, listPerPage, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, Label, Segmented, Stat, StatGroup } from '@fluxwp/ui/reui';
import { Failed, Lead, NoticeBar, errText, useAi, type Notice } from './common';

type Tool = FlxAiToolRowFragment;

const TABLE_ID = 'flxai-tools';
const PER_PAGE = [50, 100, 250, 1000];
/** Two plugins may offer the same tool name: the name alone is not a key. */
const idOf = (r: Tool) => r.name + '|' + r.source;

export function Tools() {
  const { t, tn, num, ms, lang } = useAi();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAiTools, {});
  const [text, setText] = useState('');
  const [src, setSrc] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('src') ?? ''); // "Manage tools" of a system
  const [kind, setKind] = useState('');
  const [state, setState] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(() => listPerPage(TABLE_ID, 100));
  const [notice, setNotice] = useState<Notice | null>(null);
  const rows: Tool[] = useMemo(() => q.data?.flxAiTools ?? [], [q.data]);
  const done = (r: { tools?: ReadonlyArray<Tool> | null; errors: ReadonlyArray<{ message: string }> } | null | undefined, ok: string) => {
    if (!r || r.errors.length) return setNotice({ kind: 'error', text: r?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
    if (r.tools) qc.setQueryData(flxQueryKey(scope, FlxAiTools, {}), { flxAiTools: r.tools });
    setNotice({ kind: 'success', text: ok });
  };
  const fail = (e: unknown) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) });
  const update = useFlxMutation(FlxAiToolsUpdate, { onSuccess: (r) => done(r.flxAiToolsUpdate, t('Saved.')), onError: fail });
  const pick = useFlxMutation(FlxAiToolPick, { onSuccess: (r) => done(r.flxAiToolPick, t('The plugin used for this tool was changed.')), onError: fail });

  const active = rows.filter((r) => !r.duplicate);
  const bySrc = useMemo(() => {
    const m = new Map<string, { label: string; n: number; on: number }>();
    for (const r of rows.filter((x) => !x.duplicate)) {
      const e = m.get(r.source) ?? { label: r.sourceLabel, n: 0, on: 0 };
      e.n++;
      if (!r.off) e.on++;
      m.set(r.source, e);
    }
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n || a[1].label.localeCompare(b[1].label));
  }, [rows]);
  if (q.isLoading) return <Loading />;
  if (q.isError) return <Failed error={q.error} />;

  const nOn = active.filter((r) => !r.off).length;
  const nDupe = new Set(rows.filter((r) => r.duplicate).map((r) => r.name)).size;
  const nNoPrefix = active.filter((r) => !r.prefixed).length;
  const needle = text.trim().toLowerCase();
  const visible = rows.filter((r) => {
    if (src && r.source !== src) return false;
    if (kind === 'read' && !r.readonly) return false;
    if (kind === 'write' && r.readonly) return false;
    if (state === 'on' && (r.off || r.duplicate)) return false;
    if (state === 'off' && !r.off) return false;
    if (state === 'conflict' && !r.duplicate && r.rivals.length === 0) return false;
    if (state === 'noprefix' && r.prefixed) return false;
    return !needle || [r.name, r.title, r.description, r.sourceLabel, r.source, ...r.aliases].join(' ').toLowerCase().includes(needle);
  });
  const pages = Math.max(1, Math.ceil(visible.length / per));
  const current = Math.min(page, pages);
  const setMany = (names: string[], on: boolean) => update.mutate({ input: { tools: names.map((name) => ({ name, on })) } });
  const bulk = (on: boolean) => {
    setMany(rows.filter((r) => sel.has(idOf(r))).map((r) => r.name), on);
    setSel(new Set());
  };
  const label = (id: string) => bySrc.find(([k]) => k === id)?.[1].label ?? id;
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
    setSel(new Set());
  };

  const columns: DataTableColumn<Tool>[] = [
    {
      id: 'tool',
      label: t('Tool'),
      minPreset: 'simple',
      className: 'flxai-col-wide',
      render: (r) => (
        <div className="flxai-cell">
          <strong>{r.title}</strong>
          <code>{r.name}</code>
          <small className="flxai-clamp2">{trimWords(r.description, 30)}</small>
          {r.duplicate && <Badge variant="destructive-light">{t('Conflict: off, %s is used', label(r.rivals[0] ?? ''))}</Badge>}
          {!r.duplicate && r.rivals.length > 0 && <Badge variant="warning-light">{t('Conflict: this one is on, %s is off', r.rivals.map(label).join(', '))}</Badge>}
          {!r.prefixed && <Badge variant="secondary">{t('unprefixed')}</Badge>}
          {r.aliases.length > 0 && <small>{t('Old name: %s', r.aliases.join(', '))}</small>}
        </div>
      ),
    },
    {
      id: 'on',
      label: t('On'),
      minPreset: 'simple',
      locked: true,
      render: (r) =>
        r.duplicate ? (
          <Button type="button" variant="outline" size="xs" disabled={pick.isPending} onClick={() => pick.mutate({ input: { name: r.name, source: r.source } })}>
            {t('Use this one')}
          </Button>
        ) : (
          <Check switch checked={!r.off} aria-label={t('%s on', r.title)} disabled={update.isPending} onChange={(on) => setMany([r.name], on)} />
        ),
    },
    {
      id: 'source',
      label: t('Source'),
      render: (r) => (
        <div className="flxai-cell">
          <span>{r.sourceLabel}</span>
          <code>{r.source}</code>
        </div>
      ),
    },
    { id: 'type', label: t('Type'), render: (r) => (r.readonly ? <Badge variant="secondary">{t('reads')}</Badge> : r.approval ? <Badge variant="warning-light">{t('writes · needs approval')}</Badge> : <Badge variant="secondary">{t('writes')}</Badge>) },
    { id: 'where', label: t('Where'), render: (r) => [r.mcp ? 'MCP' : '', r.chat ? t('Chat') : ''].filter(Boolean).join(', ') || '—' },
    { id: 'capability', label: t('Capability'), render: (r) => (r.capability ? <code>{r.capability}</code> : '—') },
    {
      id: 'calls',
      label: t('30 days'),
      className: 'flxai-num',
      render: (r) => (
        <>
          {r.calls > 0 ? num(r.calls) : '—'} {r.errors > 0 && <Badge variant="destructive-light">{t('%s errors', num(r.errors))}</Badge>}
        </>
      ),
    },
    { id: 'avg', label: t('Avg. time'), className: 'flxai-num', render: (r) => (r.calls > 0 ? ms(r.avgMs) : '—') },
  ];
  const chip = (id: string, text: string, count: string) => (
    <Button key={id} type="button" variant={src === id ? 'secondary' : 'ghost'} size="xs" aria-pressed={src === id} title={id || undefined} onClick={() => filter(setSrc)(id)}>
      {text} <span className="flxai-count">{count}</span>
    </Button>
  );

  return (
    <>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <Lead text={t('Tools that plugins offer to AI: the shared chat and the MCP server. A tool turned off is unavailable in both; tools that change data ask for approval every time.')} />
      <StatGroup className="flxai-stats">
        <Stat label={t('Tool')} value={num(active.length)} note={tn('%s plugin', '%s plugins', bySrc.length, num(bySrc.length))} />
        <Stat label={t('On')} value={num(nOn)} note={t('%s off', num(active.length - nOn))} />
        <Stat label={t('Name conflicts')} value={num(nDupe)} note={nDupe ? t('Only one is on per name') : t('None')} tone={nDupe ? 'warning' : 'default'} />
        <Stat label={t('Unprefixed names')} value={num(nNoPrefix)} note={t('Tools without a plugin prefix')} />
      </StatGroup>
      <DataTable<Tool>
        id={TABLE_ID}
        label={t('Tools')}
        locale={lang}
        rows={visible.slice((current - 1) * per, current * per)}
        rowId={idOf}
        columns={columns}
        searchActive={!!text}
        filtersActive={!!(src || kind || state)}
        busy={update.isPending || pick.isPending}
        status={!visible.length ? <p className="flxai-empty">{t('No results.')}</p> : undefined}
        pagination={{
          total: visible.length,
          page: current,
          per,
          options: PER_PAGE,
          onPage: setPage,
          onPer: (n) => {
            setPer(n);
            setPage(1);
          },
        }}
        selection={{
          selected: sel,
          onChange: setSel,
          label: (r) => t('Select %s', r.title),
          allowed: (r) => !r.duplicate,
          actions: (
            <div className="flxai-row flxai-gap">
              <strong>{t('%s selected', num(sel.size))}</strong>
              <Button type="button" variant="outline" size="sm" onClick={() => bulk(true)}>
                {t('Turn on')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => bulk(false)}>
                {t('Turn off')}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setSel(new Set())}>
                {t('Clear selection')}
              </Button>
            </div>
          ),
        }}
        toolbar={({ search, filters }) => (
          <ListFilters
            id={TABLE_ID}
            locale={lang}
            active={[kind, state].filter(Boolean).length}
            onClear={
              kind || state
                ? () => {
                    filter(setKind)('');
                    setState('');
                  }
                : undefined
            }
            chips={
              filters && (
                <div className="flxai-chips" role="group" aria-label={t('By plugin')}>
                  {chip('', t('All'), num(active.length))}
                  {bySrc.map(([id, s]) => chip(id, s.label, s.on === s.n ? num(s.n) : `${num(s.on)}/${num(s.n)}`))}
                </div>
              )
            }
            search={
              search && {
                label: t('Search tools'),
                placeholder: t('Search name, description or plugin'),
                value: text,
                onChange: filter(setText),
                onSubmit: () => {},
                onClear: text ? () => filter(setText)('') : undefined,
              }
            }
          >
            {filters && (
              <>
                <Label>
                  {t('Type')}
                  <Segmented value={kind} onValueChange={filter(setKind)} options={[{ value: '', label: t('All') }, { value: 'read', label: t('Reads') }, { value: 'write', label: t('Changes') }]} aria-label={t('Type')} />
                </Label>
                <Label>
                  {t('Status')}
                  <Segmented value={state} onValueChange={filter(setState)} options={[{ value: '', label: t('All') }, { value: 'on', label: t('On') }, { value: 'off', label: t('Off') }, { value: 'conflict', label: t('Conflict') }, { value: 'noprefix', label: t('Unprefixed') }]} aria-label={t('Status')} />
                </Label>
              </>
            )}
          </ListFilters>
        )}
      />
    </>
  );
}

function trimWords(text: string, n: number): string {
  const w = text.split(/\s+/);
  return w.length > n ? w.slice(0, n).join(' ') + '…' : text;
}
