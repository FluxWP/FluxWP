// What applying a preset, an update or a proposed change would do, row by row, before anything is written. Rows come
// grouped in plain words; the technical key of a row is what goes back to the server.
import { useMemo, useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSetupPresetApply, FlxSetupPresetPreview, FlxSetupPresetRevert } from '@fluxwp/graphql/operations';
import type { FlxSetupPresetPreviewQuery, FlxSetupPresetStatus } from '@fluxwp/graphql/types';
import { Check, Empty } from '@fluxwp/ui';
import { Alert, AlertAction, AlertDescription, AlertTitle, Badge, Button, Card, Segmented, Skeleton, Stat, StatGroup, type BadgeProps } from '@fluxwp/ui/reui';
import { ArrowLeft, ArrowRight, ChevronDown, CircleCheck, CircleX, ListChecks, TriangleAlert, Undo2 } from 'lucide-react';
import { errorText } from '../shared';
import type { Translate } from '../i18n';
import { previewHash, tabHash, type PreviewOf } from './route';
import { Refused, usePresets, useSend } from './shared';
import { Swatch, Value, type PreviewRow } from './Value';

type Group = FlxSetupPresetPreviewQuery['flxSetupPresetPreview']['groups'][number];
type Result = { kind: 'success' | 'error'; text: string; run: string | null; problems: readonly string[]; missing: readonly PreviewRow[] };

/** A group longer than this starts with only its first rows. */
const FIRST_ROWS = 10;

/** Kept values: written only when someone asks for each of them. */
const isProtected = (r: PreviewRow) => r.status === 'MANUAL' || r.status === 'KEEP';

const BADGE: Record<FlxSetupPresetStatus, NonNullable<BadgeProps['variant']>> = { ADD: 'success-light', CHANGE: 'primary-light', MANUAL: 'warning-light', KEEP: 'outline', SAME: 'outline' };
const statusLabel = (s: FlxSetupPresetStatus, t: Translate): string =>
  s === 'ADD' ? t('Will be added') : s === 'CHANGE' ? t('Will change') : s === 'MANUAL' ? t('Changed manually, skipped') : s === 'KEEP' ? t('Filled, kept') : t('Same');

export function PresetPreview({ of }: { of: PreviewOf }) {
  const { t, go, toast, refresh } = usePresets();
  const send = useSend();
  const [same, setSame] = useState(!!of.same);
  const [filter, setFilter] = useState<FlxSetupPresetStatus | null>(null);
  // Every change is selected until it is taken out; a kept value is not until it is put in.
  const [out, setOut] = useState<ReadonlySet<string>>(new Set());
  const [forced, setForced] = useState<ReadonlySet<string>>(new Set());
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState<'' | 'apply' | 'undo'>('');
  const vars = { kind: of.kind, id: of.id, update: of.update || null, mode: of.mode, same: same || null };
  const q = useFlxQuery(FlxSetupPresetPreview, vars, { placeholderData: keepPreviousData, staleTime: 0 });
  const p = q.data?.flxSetupPresetPreview;
  const rows = useMemo(() => (p?.groups ?? []).flatMap((g) => g.rows), [p]);

  const isOn = (r: PreviewRow) => (isProtected(r) ? forced.has(r.target) : r.status !== 'SAME' && !out.has(r.target));
  const setRows = (list: readonly PreviewRow[], on: boolean) => {
    const nextOut = new Set(out);
    const nextForced = new Set(forced);
    for (const r of list) {
      if (isProtected(r)) nextForced[on ? 'add' : 'delete'](r.target);
      else nextOut[on ? 'delete' : 'add'](r.target);
    }
    setOut(nextOut);
    setForced(nextForced);
  };
  const chosen = rows.filter(isOn);

  const apply = async () => {
    setBusy('apply');
    setResult(null);
    try {
      const force = chosen.filter(isProtected).map((r) => r.target);
      const r = await send(
        FlxSetupPresetApply,
        { input: { kind: of.kind, id: of.id, update: of.update || null, mode: of.mode, selected: chosen.filter((x) => !isProtected(x)).map((x) => x.target), force } },
        (x) => x.flxSetupPresetApply,
      );
      setResult({ kind: 'success', text: r.message ?? t('Done.'), run: r.run ?? null, problems: r.problems ?? [], missing: [] });
      setForced(new Set());
      setFilter(null);
    } catch (e) {
      const text = errorText(e, t('The action could not be completed.'));
      // The server names what the selection needs by its key: say it in words and offer to add it.
      const missing = e instanceof Refused && e.field === 'selected' ? rows.filter((r) => !isOn(r) && r.status !== 'SAME' && text.split(/[\s,]+/).includes(r.target)) : [];
      setResult({ kind: 'error', text: missing.length ? t('Some of the selected changes need these items too. Select them as well.') : text, run: null, problems: [], missing });
    } finally {
      setBusy('');
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
      void refresh(true);
    }
  };
  const undo = async (run: string) => {
    setBusy('undo');
    try {
      const r = await send(FlxSetupPresetRevert, { input: { run } }, (x) => x.flxSetupPresetRevert);
      setResult(null);
      toast(r.message ?? t('Done.'));
    } catch (e) {
      toast(errorText(e, t('The action could not be completed.')), 'error');
    } finally {
      setBusy('');
      void refresh(true);
    }
  };

  const head = (
    <div className="flxkp-head">
      <Button type="button" variant="outline" size="icon" aria-label={t('Presets')} title={t('Presets')} onClick={() => go(tabHash('presets'))}>
        <ArrowLeft />
      </Button>
      <h2>{p?.title ?? t('Preview')}</h2>
      {of.kind === 'PRESET' && (
        <Segmented
          aria-label={t('How to treat existing values')}
          value={of.mode}
          disabled={!!busy}
          onValueChange={(mode) => {
            setForced(new Set());
            setResult(null);
            go(previewHash({ ...of, mode, same }));
          }}
          options={[
            { value: 'APPLY', label: t('Change existing values') },
            { value: 'FILL', label: t('Fill empty values only') },
          ]}
        />
      )}
    </div>
  );

  if (!p) {
    return (
      <div className="flxkp-stack">
        {head}
        {q.error ? (
          <Alert variant="destructive">
            <CircleX />
            <AlertDescription>{errorText(q.error, t('The preview could not be loaded.'))}</AlertDescription>
            <AlertAction>
              <Button type="button" size="sm" variant="outline" onClick={() => void q.refetch()}>
                {t('Try again')}
              </Button>
            </AlertAction>
          </Alert>
        ) : (
          <div className="flxkp-stack" aria-busy="true" aria-label={t('Loading…')}>
            <Skeleton style={{ height: 84 }} />
            <Skeleton style={{ height: 320 }} />
          </div>
        )}
      </div>
    );
  }

  const c = p.counts;
  const counts: [FlxSetupPresetStatus, number][] = [
    ['ADD', c.add],
    ['CHANGE', c.change],
    ['MANUAL', c.manual],
    ['KEEP', c.keep],
    ['SAME', c.same],
  ];
  const pick = (s: FlxSetupPresetStatus) => {
    if (filter === s) return setFilter(null);
    if (s === 'SAME') setSame(true);
    setFilter(s);
  };
  const groups = p.groups.map((g) => ({ ...g, rows: filter ? g.rows.filter((r) => r.status === filter) : g.rows })).filter((g) => g.rows.length);
  const changes = rows.filter((r) => r.status === 'ADD' || r.status === 'CHANGE');
  const kept = rows.filter(isProtected);

  return (
    <div className="flxkp-stack" aria-busy={q.isFetching}>
      {head}
      {result && (
        <Alert variant={result.kind === 'success' ? 'success' : 'destructive'} role={result.kind === 'success' ? 'status' : 'alert'}>
          {result.kind === 'success' ? <CircleCheck /> : <CircleX />}
          <AlertTitle className="flxkp-wrap">{result.text}</AlertTitle>
          {(result.problems.length > 0 || result.missing.length > 0) && (
            <AlertDescription>
              <ul className="flxkp-bullets">
                {result.problems.map((x) => (
                  <li key={x}>{x}</li>
                ))}
                {result.missing.map((r) => (
                  <li key={r.target}>{r.what}</li>
                ))}
              </ul>
            </AlertDescription>
          )}
          {(result.run || result.missing.length > 0) && (
            <AlertAction>
              {result.run ? (
                <Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={() => void undo(result.run ?? '')}>
                  <Undo2 />
                  {t('Undo')}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRows(result.missing, true);
                    setResult(null);
                  }}
                >
                  {t('Select them too')}
                </Button>
              )}
            </AlertAction>
          )}
        </Alert>
      )}
      <StatGroup>
        {counts.map(([s, n]) =>
          n || s === 'ADD' || s === 'CHANGE' ? (
            <Stat key={s} label={statusLabel(s, t)} value={n} active={filter === s} tone={s === 'MANUAL' && n ? 'warning' : 'default'} onClick={() => pick(s)} />
          ) : null,
        )}
      </StatGroup>
      {p.warnings.length > 0 && (
        <Alert variant="warning" role="status">
          <TriangleAlert />
          <AlertTitle>{t('Notes')}</AlertTitle>
          <AlertDescription>
            <ul className="flxkp-bullets">
              {p.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      <div className="flxkp-tools">
        {changes.length > 0 && (
          <Check checked={changes.every(isOn)} indeterminate={changes.some(isOn)} disabled={!!busy} onChange={(on) => setRows(changes, on)}>
            {t('Select all changes')}
          </Check>
        )}
        {kept.length > 0 && (
          <Check checked={kept.every(isOn)} indeterminate={kept.some(isOn)} disabled={!!busy} onChange={(on) => setRows(kept, on)}>
            {t('Select all protected values (overwrite)')}
          </Check>
        )}
        <Check
          switch
          checked={same}
          onChange={(on) => {
            setSame(on);
            if (!on && filter === 'SAME') setFilter(null);
          }}
        >
          {t('Show unchanged rows too')}
        </Check>
      </div>
      {groups.map((g) => (
        <PreviewGroup key={g.key + (filter ?? '')} group={g} isOn={isOn} setRows={setRows} busy={!!busy} t={t} />
      ))}
      {!groups.length && !q.isFetching && (
        <Card>
          <Empty
            icon={<ListChecks size={28} aria-hidden="true" />}
            title={filter ? t('No rows with this status') : t('Nothing to change')}
            body={filter ? '' : t('The site already has every value.')}
          />
        </Card>
      )}
      {(changes.length > 0 || kept.length > 0) && (
        <div className="flxkp-bar">
          <Button type="button" disabled={!!busy || !chosen.length || q.isPlaceholderData} onClick={() => void apply()}>
            {busy === 'apply' ? t('Applying…') : t('Apply selected changes (%d)', chosen.length)}
          </Button>
          <span role="status">
            {busy === 'apply'
              ? t('Do not close this page.')
              : chosen.some(isProtected)
                ? t('%d protected values will be overwritten.', chosen.filter(isProtected).length)
                : t('You can undo it afterwards.')}
          </span>
        </div>
      )}
    </div>
  );
}

interface RowProps {
  isOn: (r: PreviewRow) => boolean;
  setRows: (list: readonly PreviewRow[], on: boolean) => void;
  busy: boolean;
  t: Translate;
}

function PreviewGroup({ group: g, ...row }: RowProps & { group: Group }) {
  const { isOn, setRows, busy, t } = row;
  const [open, setOpen] = useState(true);
  const [all, setAll] = useState(g.rows.length <= FIRST_ROWS + 3);
  const colors = g.rows.filter((r) => r.new.kind === 'COLOR' && !r.note);
  // A part of a page follows its page, whatever order the preset file has them in.
  const rest = g.rows.filter((r) => !colors.includes(r));
  const list = rest.filter((r) => !r.parent || !rest.some((x) => x.target === r.parent)).flatMap((r) => [r, ...rest.filter((x) => x.parent === r.target)]);
  const changes = g.rows.filter((r) => r.status === 'ADD' || r.status === 'CHANGE');
  const on = g.rows.filter(isOn).length;
  const shown = all ? list : list.slice(0, FIRST_ROWS);
  return (
    <Card className="flxkp-group" role="group" aria-label={g.label}>
      <div className="flxkp-group__head">
        {changes.length > 0 ? (
          <Check checked={changes.every(isOn)} indeterminate={changes.some(isOn)} disabled={busy} aria-label={t('Select %s', g.label)} onChange={(v) => setRows(changes, v)} />
        ) : (
          <span />
        )}
        <h3>{g.label}</h3>
        <span className="flxkp-muted">{t('%1$d of %2$d selected', on, g.rows.length)}</span>
        <Button type="button" variant="ghost" size="icon-sm" aria-expanded={open} aria-label={open ? t('Hide %s', g.label) : t('Show %s', g.label)} onClick={() => setOpen(!open)}>
          <ChevronDown className={open ? 'flxkp-up' : ''} />
        </Button>
      </div>
      {open && (
        <>
          {colors.length > 0 && (
            <div className="flxkp-colors">
              {colors.map((r) => (
                <ColorRow key={r.target} row={r} {...row} />
              ))}
            </div>
          )}
          {shown.map((r) => (
            <Row key={r.target} row={r} {...row} />
          ))}
          {!all && (
            <Button type="button" variant="ghost" className="flxkp-more" onClick={() => setAll(true)}>
              {t('Show %d more', list.length - FIRST_ROWS)}
            </Button>
          )}
        </>
      )}
    </Card>
  );
}

function Row({ row: r, isOn, setRows, busy, t }: RowProps & { row: PreviewRow }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flxkp-item" data-status={r.status} data-part={r.parent ? '' : undefined} data-off={r.status !== 'SAME' && !isOn(r) ? '' : undefined}>
      <div className="flxkp-item__pick">
        {!isProtected(r) && r.status !== 'SAME' && <Check checked={isOn(r)} disabled={busy} aria-label={t('Select %s', r.what)} onChange={(v) => setRows([r], v)} />}
      </div>
      <div className="flxkp-item__what">
        <Button type="button" variant="ghost" size={null} aria-expanded={open} onClick={() => setOpen(!open)}>
          <strong>{r.what}</strong>
          <ChevronDown className={open ? 'flxkp-up' : ''} aria-hidden="true" />
        </Button>
        {r.detail && <span className="flxkp-muted">{r.detail}</span>}
        {r.note && (
          <span className="flxkp-note">
            <TriangleAlert size={14} aria-hidden="true" />
            {r.note}
          </span>
        )}
        {open && <code className="flxkp-target">{r.target}</code>}
      </div>
      <div className="flxkp-item__values">
        <div>
          <span className="flxkp-label">{t('Now')}</span>
          <Value value={r.old} t={t} />
        </div>
        <ArrowRight size={16} aria-hidden="true" />
        <div>
          <span className="flxkp-label">{t('New')}</span>
          <Value value={r.new} t={t} />
        </div>
      </div>
      <div className="flxkp-item__status">
        <Badge variant={BADGE[r.status]}>{statusLabel(r.status, t)}</Badge>
        {isProtected(r) && (
          <Check checked={isOn(r)} disabled={busy} onChange={(v) => setRows([r], v)}>
            {t('Apply anyway')}
          </Check>
        )}
      </div>
    </div>
  );
}

/** Dozens of colours fit on one screen this way; the label says what the swatches show. */
function ColorRow({ row: r, isOn, setRows, busy, t }: RowProps & { row: PreviewRow }) {
  const text = (
    <span className="flxkp-tile" title={r.target + ' · ' + statusLabel(r.status, t)}>
      <span className="flxkp-tile__colors">
        {r.old.kind === 'COLOR' && r.status !== 'SAME' && <Swatch color={r.old.text} name={t('Now')} />}
        <Swatch color={r.new.text} name={t('New')} />
      </span>
      <span>
        {r.what}
        <small>{r.new.text}</small>
        {isProtected(r) && <small className="flxkp-warn">{t('Apply anyway')}</small>}
      </span>
    </span>
  );
  if (r.status === 'SAME') return <div className="flxkp-same">{text}</div>;
  return (
    <Check checked={isOn(r)} disabled={busy} onChange={(v) => setRows([r], v)}>
      {text}
    </Check>
  );
}
